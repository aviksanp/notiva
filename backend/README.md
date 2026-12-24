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

## Run Tests

```powershell
pytest
```
