# Notiva FastAPI Backend

Backend service built with **FastAPI**, **SQLAlchemy 2**, **PostgreSQL (`psycopg`)**, **Alembic**, and **PyJWT**.

---

## Prerequisites

- **Python** 3.11+
- **PostgreSQL** 14+ (running locally or accessible via `DATABASE_URL`)

---

## Local Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with your local PostgreSQL credentials and a strong `JWT_SECRET_KEY`.

---

## Environment Variables

Defined in [app/config.py](app/config.py) and templated in [.env.example](.env.example):

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `Notiva API` | Service title shown in OpenAPI docs |
| `APP_VERSION` | `0.1.0` | API version string |
| `ENVIRONMENT` | `development` | Runtime environment name (`development`, `staging`, `production`) |
| `DEBUG` | `true` | Enables FastAPI debug mode |
| `HOST` | `127.0.0.1` | Bind host for local server |
| `PORT` | `8000` | Bind port for local server |
| `DOCS_URL` | `/docs` | Swagger UI path |
| `REDOC_URL` | `/redoc` | ReDoc UI path |
| `OPENAPI_URL` | `/openapi.json` | OpenAPI JSON schema path |
| `DATABASE_URL` | `postgresql+psycopg://postgres:postgres@localhost:5432/notiva` | SQLAlchemy database connection URL |
| `DB_ECHO` | `false` | Log SQL statements when `true` |
| `DB_POOL_PRE_PING` | `true` | Verify connections before checkout |
| `DB_POOL_SIZE` | `5` | SQLAlchemy connection pool size |
| `DB_MAX_OVERFLOW` | `10` | Max overflow connections above `DB_POOL_SIZE` |
| `JWT_SECRET_KEY` | `change-me-in-production-use-at-least-32-bytes` | HMAC signing secret (override in production) |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Access token lifetime in minutes |

---

## Database Creation & Migrations (Alembic)

Create a new PostgreSQL database (first time only):

```powershell
createdb -U postgres notiva
# or using psql:
psql -U postgres -c "CREATE DATABASE notiva;"
```

Apply all migrations to the latest revision (`0011_notification_preferences`):

```powershell
cd backend
alembic upgrade head
```

Common migration commands:

```powershell
alembic current                              # Show current DB revision
alembic history                              # List migration history
alembic revision --autogenerate -m "message" # Generate a new migration
alembic downgrade -1                         # Roll back one revision
alembic downgrade base                       # Roll back all revisions
```

---

## Running Locally & API Documentation

Start the development server from `backend/`:

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive API documentation and health endpoints:

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`
- **Service Health**: `http://127.0.0.1:8000/health`
- **Database Health**: `http://127.0.0.1:8000/health/db`

### API Route Groups

- `/auth` — `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `/users` — `GET /users/me`, `PATCH /users/me`, `GET /users/me/memberships`, `GET|PUT /users/me/notification-preferences`
- `/communities` — `GET /communities/{id}/membership`, `PATCH|DELETE /communities/{id}`
- `/communities/{id}/announcements` — list, detail, create, edit, publish, archive
- `/communities/{id}/events` — list, detail, create, edit, cancel, attendees, register, cancel registration
- `/communities/{id}/residents` — search & paginated privacy-filtered resident directory
- `/communities/{id}/issues` — report, list, detail, assign, status update, status history
- `/communities/{id}/tasks` — list, detail, create, edit, assign, status update
- `/notifications` — list, mark read, read all, register/delete device tokens

---

## Running Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## Production Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for HTTPS (Caddy), secrets management, Alembic migrations, health checks, PostgreSQL backups, and operational logging.
