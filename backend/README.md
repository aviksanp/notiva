# Notiva FastAPI Backend

## Local Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

## Run Locally

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- Health check: `http://127.0.0.1:8000/health`
- Database health check: `http://127.0.0.1:8000/health/db`
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

## PostgreSQL Configuration

Set `DATABASE_URL` in `backend/.env` (see `.env.example`):

```text
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/notiva
```

## Database Creation & Migrations (Alembic)

Create a new PostgreSQL database (first time only):

```powershell
createdb -U postgres notiva
# or using psql:
psql -U postgres -c "CREATE DATABASE notiva;"
```

Apply migrations to the latest revision:

```powershell
cd backend
alembic upgrade head
```

Useful migration commands:

```powershell
alembic current                              # Show current DB revision
alembic history                              # List migration history
alembic revision --autogenerate -m "message" # Generate a new migration
alembic downgrade -1                         # Roll back one revision
```

## Run Tests

```powershell
pytest
```
