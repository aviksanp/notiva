"""FastAPI application entrypoint, startup lifespan, and health endpoints."""

from contextlib import asynccontextmanager
import logging
import time
from fastapi import Depends, FastAPI, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import Settings, get_settings, validate_production_settings
from app.db import (
    check_database_connection,
    create_db_engine,
    create_session_factory,
    get_db,
)
from app.routers.announcements import router as announcements_router
from app.routers.auth import router as auth_router
from app.routers.communities import router as communities_router
from app.routers.directory import router as directory_router
from app.routers.events import router as events_router
from app.routers.issues import router as issues_router
from app.routers.notifications import router as notifications_router
from app.routers.tasks import router as tasks_router
from app.routers.users import router as users_router
from app.services.notifications import LoggingPushDispatcher

logger = logging.getLogger("notiva.api")


class HealthResponse(BaseModel):
    """Schema returned by the service health check endpoint."""

    status: str
    app: str
    version: str
    environment: str


class DatabaseHealthResponse(BaseModel):
    """Schema returned by the database health check endpoint."""

    status: str
    database: str


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage database engine and session factory across app startup/shutdown."""
    settings: Settings = app.state.settings
    logger.info(
        "Starting %s v%s (%s)",
        settings.app_name,
        settings.app_version,
        settings.environment,
    )
    engine = create_db_engine(settings)
    app.state.db_engine = engine
    app.state.session_factory = create_session_factory(engine)
    try:
        yield
    finally:
        logger.info("Shutting down %s; disposing database engine", settings.app_name)
        engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    resolved_settings = settings or get_settings()
    validate_production_settings(resolved_settings)
    log_level = getattr(logging, resolved_settings.log_level.upper(), logging.INFO)
    logging.basicConfig(
        level=log_level,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    logger.disabled = False
    logger.setLevel(log_level)

    application = FastAPI(
        title=resolved_settings.app_name,
        version=resolved_settings.app_version,
        description="Backend API foundation for Notiva.",
        debug=resolved_settings.debug,
        docs_url=resolved_settings.docs_url,
        redoc_url=resolved_settings.redoc_url,
        openapi_url=resolved_settings.openapi_url,
        lifespan=lifespan,
    )
    application.state.settings = resolved_settings
    application.state.push_dispatcher = LoggingPushDispatcher()

    @application.middleware("http")
    async def log_requests(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.info(
            "%s %s -> %s (%.2fms)",
            request.method,
            request.url.path,
            response.status_code,
            duration_ms,
        )
        return response
    application.include_router(auth_router)
    application.include_router(communities_router)
    application.include_router(announcements_router)
    application.include_router(events_router)
    application.include_router(directory_router)
    application.include_router(issues_router)
    application.include_router(tasks_router)
    application.include_router(notifications_router)
    application.include_router(users_router)

    @application.get(
        "/health",
        response_model=HealthResponse,
        tags=["System"],
        summary="Service health check",
    )
    async def health_check() -> HealthResponse:
        """Return service health and configuration metadata."""
        return HealthResponse(
            status="ok",
            app=resolved_settings.app_name,
            version=resolved_settings.app_version,
            environment=resolved_settings.environment,
        )

    @application.get(
        "/health/db",
        response_model=DatabaseHealthResponse,
        tags=["System"],
        summary="Database connectivity health check",
    )
    async def database_health_check(
        db: Session = Depends(get_db),
    ) -> DatabaseHealthResponse:
        """Verify PostgreSQL connectivity using a request-scoped session."""
        try:
            connected = check_database_connection(db)
        except SQLAlchemyError as exc:
            logger.warning("Database health check failed: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database connection failed",
            ) from exc

        if not connected:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database health check returned unexpected result",
            )

        return DatabaseHealthResponse(status="ok", database="connected")

    return application


app = create_app()
