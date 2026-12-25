# Notiva

Notiva is a community operations mobile application built with **React Native CLI** (`Source-Code/`) and a **FastAPI + PostgreSQL** backend (`backend/`).

## Repository Layout

| Folder | Description | Documentation |
| --- | --- | --- |
| `backend/` | FastAPI API, SQLAlchemy models, Alembic migrations, and pytest suite | [backend/README.md](backend/README.md) |
| `Source-Code/` | React Native CLI (JavaScript) mobile app for Android & iOS | [Source-Code/README.md](Source-Code/README.md) |
| `setup/` | Commit progression & changelog agent tooling | [setup/README.md](setup/README.md) |
| `assets/` | Project assets and screenshots | [assets/README.md](assets/README.md) |
| `apk/` | Release build artifacts directory | [apk/README.md](apk/README.md) |

## Quick Start

1. **Start the Backend**: see [backend/README.md](backend/README.md) to configure `.env`, run `alembic upgrade head`, and start `uvicorn app.main:app --reload`.
2. **Start the Mobile App**: see [Source-Code/README.md](Source-Code/README.md) to configure the API server URL, add Firebase config files, and run `npm run android` or `npm run ios`.
