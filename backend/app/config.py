"""Application configuration loaded from environment variables and .env."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for the Notiva FastAPI service."""

    app_name: str = "Notiva API"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = True
    host: str = "127.0.0.1"
    port: int = 8000
    docs_url: str = "/docs"
    redoc_url: str = "/redoc"
    openapi_url: str = "/openapi.json"

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/notiva"
    db_echo: bool = False
    db_pool_pre_ping: bool = True
    db_pool_size: int = 5
    db_max_overflow: int = 10

    jwt_secret_key: str = "change-me-in-production-use-at-least-32-bytes"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30
    log_level: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


DEFAULT_DEV_JWT_SECRET = "change-me-in-production-use-at-least-32-bytes"


def validate_production_settings(settings: Settings) -> None:
    """Fail fast if production mode is started with unsafe default secrets."""
    if settings.environment.lower() == "production":
        if (
            not settings.jwt_secret_key
            or settings.jwt_secret_key == DEFAULT_DEV_JWT_SECRET
            or len(settings.jwt_secret_key) < 32
        ):
            raise ValueError(
                "Production environment requires a strong JWT_SECRET_KEY (at least 32 characters)"
            )


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
