# Notiva Backend — Production Deployment Guide

This guide covers deploying the Notiva FastAPI backend with HTTPS, secret management, Alembic database migrations, health checks, PostgreSQL backups, and operational logging.

---

## 1. Secrets Management

- **Never commit** `.env.production` or secret keys to Git (`.gitignore` excludes `backend/.env*` except `.env.example` / `.env.production.example`).
- Copy [.env.production.example](.env.production.example) to `backend/.env.production` on your server (or inject the same variables via your cloud secret manager):
  - Generate a strong `JWT_SECRET_KEY`:
    ```bash
    python -c "import secrets; print(secrets.token_urlsafe(48))"
    ```
  - Set `ENVIRONMENT=production` and `DEBUG=false`.
  - **Fail-fast guard**: [app/config.py](app/config.py) (`validate_production_settings`) refuses to start the app in `production` if `JWT_SECRET_KEY` is missing, shorter than 32 characters, or still set to the development placeholder.

---

## 2. HTTPS & Reverse Proxy

[deploy/Caddyfile](deploy/Caddyfile) terminates TLS (HTTPS) automatically via Let's Encrypt and forwards traffic to `api:8000` with:
- `Strict-Transport-Security` (HSTS)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`

`uvicorn` runs behind the proxy with `--proxy-headers --forwarded-allow-ips *` in [Dockerfile](Dockerfile).

---

## 3. Database Migrations

[deploy/docker-compose.prod.yml](deploy/docker-compose.prod.yml) runs `alembic upgrade head` in a dedicated `migrate` service after `db` passes `pg_isready` and before `api` starts.

For manual zero-downtime/CI migration runs:
```bash
alembic upgrade head
```

---

## 4. Health Checks

- **Liveness**: `GET /health` — returns `200 OK` when the FastAPI process is serving.
- **Readiness (DB)**: `GET /health/db` — executes `SELECT 1` against PostgreSQL and returns `200 OK` when connected or `503 Service Unavailable` if unreachable.

Both [Dockerfile](Dockerfile) and [deploy/docker-compose.prod.yml](deploy/docker-compose.prod.yml) configure container `HEALTHCHECK` probes.

---

## 5. PostgreSQL Backups & Restore

Use [deploy/backup_postgres.sh](deploy/backup_postgres.sh) (e.g., via daily cron) to create compressed custom-format dumps and prune backups older than `RETENTION_DAYS` (default `14`):

```bash
export PGHOST=localhost PGPORT=5432 PGUSER=notiva PGDATABASE=notiva PGPASSWORD=...
./deploy/backup_postgres.sh
```

Restore from a backup dump:
```bash
pg_restore --clean --if-exists --no-owner --no-acl -d "${PGDATABASE}" /var/backups/notiva/notiva_YYYYMMDDTHHMMSSZ.dump
```

---

## 6. Operational Logging

- Controlled via `LOG_LEVEL` (default `INFO`).
- Logs are emitted to `stdout` in timestamped format (`%(asctime)s %(levelname)s [%(name)s] %(message)s`) for container log collectors.
- The HTTP middleware in [app/main.py](app/main.py) logs `METHOD PATH -> STATUS (duration_ms)` without logging `Authorization` headers, cookies, or request bodies.
