# Notiva

A community operations mobile platform built with **React Native CLI** (JavaScript) for Android & iOS and a **FastAPI + SQLAlchemy + PostgreSQL** backend.

---

## 1. Project Metadata

| Field | Details |
| --- | --- |
| **Project Name** | Notiva |
| **API Version** | `0.1.0` (`Notiva API`) |
| **Mobile App Version** | `0.0.1` (APK release artifact: `apk/notiva-1.0.0.apk`) |
| **Repository** | `https://github.com/aviksanp/notiva.git` |
| **Mobile Platforms** | Android & iOS (React Native CLI `0.89.1`, no Expo) |
| **Backend Runtime** | Python `3.11+` / FastAPI `>=0.115.0` / Uvicorn |
| **Database** | PostgreSQL `14+` (production) / SQLite (optional local demo) |
| **License / Status** | Active Development |

---

## 2. Overview

**Notiva** centralizes day-to-day operations for residential communities, campuses, and member organizations. Instead of scattering notices, event RSVPs, maintenance issues, and operational tasks across chat groups and spreadsheets, Notiva provides a single community-scoped mobile app backed by a multi-tenant REST API with role-based access control (RBAC) and push notifications.

### Repository Layout

| Folder / File | Description | Documentation |
| --- | --- | --- |
| `Source-Code/` | React Native CLI (JavaScript) mobile app for Android & iOS | [Source-Code/README.md](Source-Code/README.md) |
| `backend/` | FastAPI API, SQLAlchemy 2 models, Alembic migrations, Docker/Caddy deploy, pytest suite | [backend/README.md](backend/README.md) |
| `backend/DEPLOYMENT.md` | Production HTTPS, secrets, migrations, backups, and logging guide | [backend/DEPLOYMENT.md](backend/DEPLOYMENT.md) |
| `apk/` | Built Android release APK output (`notiva-1.0.0.apk`) | [apk/README.md](apk/README.md) |
| `assets/` | Project assets and screenshots | [assets/README.md](assets/README.md) |
| `setup/` | Commit progression & changelog agent tooling | [setup/README.md](setup/README.md) |

---

## 3. Objectives

- **Unified Community Hub**: Provide one mobile interface for announcements, events, resident directory, issue reporting, tasks, and notifications.
- **Strict Community Isolation**: Ensure users can only view and act on data belonging to communities where they hold an active membership.
- **Role-Based Governance**: Separate resident capabilities from organizer/admin management actions (`owner`, `admin`, `member`).
- **Traceable Operations**: Maintain audit history for issue status transitions (`issue_status_history`) and structured lifecycles for announcements, events, and tasks.
- **Cross-Platform Native Delivery**: Deliver native Android and iOS builds via React Native CLI with secure credential storage (`react-native-keychain`) and Firebase Cloud Messaging (`@react-native-firebase/messaging`).
- **Production Readiness**: Support Alembic migrations, health probes (`/health`, `/health/db`), containerized deployment with Caddy HTTPS, and automated backend & mobile test suites.

---

## 4. End-Users & Capabilities

Notiva enforces three community membership roles defined in `MembershipRole` (`owner`, `admin`, `member`):

| Role | Typical Persona | Core Capabilities |
| --- | --- | --- |
| **Member (`member`)** | Resident / Community Member | Register/sign in, select joined communities, read published notices, browse & register/cancel for events, search privacy-filtered resident directory, report issues & track status history, view assigned/permitted tasks, update own assigned task status, manage profile & notification preferences, read in-app notifications. |
| **Admin (`admin`)** | Community Manager / Organizer / Staff | All Member capabilities, plus: create/edit/publish/archive announcements, create/edit/cancel events & view attendees, assign issues & update issue statuses with audit notes, create/edit/assign tasks. |
| **Owner (`owner`)** | Community Creator / Lead Administrator | All Admin capabilities, plus full community-level administration (`PATCH` / `DELETE` community settings). |

---

## 5. Implemented Features

### Backend (`backend/app/`)
- **Authentication & Users** (`/auth`, `/users`): Registration with `bcrypt` password hashing, JWT login (`HS256`), active-user resolution, profile retrieval & editing, community membership listing, and per-user notification preferences.
- **Communities** (`/communities`): Community-scoped membership verification and management.
- **Announcements** (`/communities/{id}/announcements`): Draft/published/archived lifecycle, pinning, and admin-only publishing workflows.
- **Events & Registrations** (`/communities/{id}/events`): Event creation, editing, cancellation, capacity tracking, attendee listing, and member registration/waitlist/cancellation.
- **Resident Directory** (`/communities/{id}/residents`): Searchable, paginated directory returning privacy-filtered member fields.
- **Issues & Audit Trail** (`/communities/{id}/issues`): Resident issue reporting (category, priority, status), staff assignment, status transitions, and `IssueStatusHistory` audit logs.
- **Tasks** (`/communities/{id}/tasks`): Community task creation, optional issue linkage, assignment, due dates, and assignee/organizer status updates.
- **Notifications & Push** (`/notifications`): In-app notification inbox, mark-read / mark-all-read, FCM device token registration (`android` / `ios`), and server-side push dispatch hooks.
- **System & Ops**: `/health`, `/health/db`, request timing middleware, fail-fast production secret validation, Alembic migrations (`alembic/`), and `pytest` suite (`backend/tests/`).

### Mobile App (`Source-Code/src/`)
- **Design System**: Shared theme tokens (colors, typography, spacing) and reusable UI components (buttons, text fields, loading, empty, and error states).
- **Auth & Session Flow**: `SignInScreen`, `RegisterScreen`, Axios API client with `10000ms` timeout and unified error mapping, Keychain credential persistence, and auth-gated navigation.
- **Community Workspace**: `CommunitySelectScreen`, `CommunityWorkspaceScreen`, `HomeScreen`.
- **Modules**:
  - `NoticeFeedScreen`, `NoticeDetailScreen`
  - `EventListScreen`, `EventDetailScreen`
  - `DirectoryScreen`, `ResidentProfileScreen`
  - `IssueListScreen`, `ReportIssueScreen`, `IssueDetailScreen`
  - `TaskListScreen`, `TaskDetailScreen`
  - `NotificationInboxScreen`, `ProfileSettingsScreen`
- **Testing**: Jest unit/integration test suite in `Source-Code/__tests__/`.

---

## 6. Technical Stack

| Layer | Technology |
| --- | --- |
| **Mobile Framework** | React `19.3.0`, React Native `0.89.1` (CLI `21.1.2`, JavaScript) |
| **Mobile Networking & Storage** | `axios` (`^1.23.0`), `react-native-keychain` (`^11.0.0`), `react-native-safe-area-context` (`^5.5.2`) |
| **Push Notifications** | `@react-native-firebase/app` (`^27.2.0`), `@react-native-firebase/messaging` (`^27.2.0`) |
| **Backend Framework** | FastAPI (`>=0.115.0`), Uvicorn (`>=0.32.0`), Pydantic Settings (`>=2.6.0`) |
| **ORM & Migrations** | SQLAlchemy (`>=2.0.36`), Alembic (`>=1.14.0`), `psycopg[binary]` (`>=3.2.0`) |
| **Auth & Security** | `bcrypt` (`>=4.2.0`), `pyjwt` (`>=2.9.0`), `email-validator` (`>=2.2.0`) |
| **Testing & Linting** | `pytest` (`>=8.3.0`), `httpx` (`>=0.27.0`), `jest` (`^29.6.3`), `eslint` (`^8.19.0`) |
| **Deployment** | Docker, Docker Compose (`deploy/docker-compose.prod.yml`), Caddy (`deploy/Caddyfile`), `pg_dump` backup script |

---

## 7. Architecture & Workflow Diagram

### System Architecture

```mermaid
flowchart LR
    Mobile["React Native CLI App\n(Android / iOS)"] -->|HTTPS + Bearer JWT| Proxy["Caddy / Tunnel\n(TLS Termination)"]
    Proxy --> API["FastAPI Backend\n(Uvicorn + Middleware)"]
    API --> Auth["RBAC & Community\nDependencies"]
    Auth --> ORM["SQLAlchemy 2 ORM"]
    ORM --> DB[("PostgreSQL / SQLite\n(Alembic Migrations)")]
    API --> Push["Push Dispatcher\n(FCM Device Tokens)"]
    Mobile <--> Keychain["Keychain / Keystore\n(JWT Storage)"]
    Push -.-> Mobile
```

### Request & Operations Workflow

```mermaid
flowchart TD
    A["User Opens App"] --> B{"JWT in Keychain?"}
    B -- No --> C["SignIn / Register Screen"]
    C --> D["POST /auth/login or /auth/register"]
    D --> E["Store JWT in Keychain"]
    B -- Yes --> F["GET /users/me & /users/me/memberships"]
    E --> F
    F --> G["Select Community"]
    G --> H["Community Workspace\n(Notices, Events, Directory, Issues, Tasks, Inbox)"]
    H --> I["API Request with Bearer Token\n& community_id"]
    I --> J{"Active User &\nCommunity Member &\nPermitted Role?"}
    J -- No --> K["401 / 403 / 404 Rejected"]
    J -- Yes --> L["Execute Action & Persist to DB"]
    L --> M["Record Audit / Dispatch Notification"]
```

---

## 8. Database & Storage Schemas

### Backend Relational Schema (`backend/app/models.py`)

| Table | Purpose & Key Columns | Constraints / Relationships |
| --- | --- | --- |
| `users` | Account identity (`id`, `email`, `username`, `full_name`, `hashed_password`, `is_active`, `created_at`, `updated_at`) | Unique `email`, unique `username`; 1-to-many `memberships` |
| `communities` | Tenant community (`id`, `name`, `slug`, `description`, `is_private`, `created_by_id`, timestamps) | Unique `slug`; cascades to memberships, announcements, events, issues, tasks |
| `memberships` | User–Community link (`id`, `user_id`, `community_id`, `role`, `joined_at`) | `UNIQUE(user_id, community_id)`; `role IN ('owner', 'admin', 'member')` |
| `announcements` | Community notices (`id`, `community_id`, `author_id`, `title`, `body`, `status`, `is_pinned`, `published_at`, `archived_at`) | `status IN ('draft', 'published', 'archived')` |
| `events` | Community events (`id`, `community_id`, `created_by_id`, `title`, `description`, `location`, `starts_at`, `ends_at`, `capacity`, `is_cancelled`, `cancelled_at`) | Cascading delete on `registrations` |
| `event_registrations` | Event RSVPs (`id`, `event_id`, `user_id`, `status`, `registered_at`) | `UNIQUE(event_id, user_id)`; `status IN ('registered', 'waitlisted', 'cancelled')` |
| `issues` | Resident reports (`id`, `community_id`, `reporter_id`, `assigned_to_id`, `title`, `description`, `category`, `priority`, `status`) | `priority IN ('low', 'medium', 'high')`; `status IN ('open', 'in_progress', 'resolved', 'closed')` |
| `issue_status_history` | Issue audit log (`id`, `issue_id`, `changed_by_id`, `from_status`, `to_status`, `note`, `created_at`) | `to_status IN ('open', 'in_progress', 'resolved', 'closed')` |
| `tasks` | Operational tasks (`id`, `community_id`, `created_by_id`, `assigned_to_id`, `issue_id`, `title`, `description`, `status`, `priority`, `due_at`) | `status IN ('todo', 'in_progress', 'done', 'cancelled')`; `priority IN ('low', 'medium', 'high')` |
| `device_tokens` | Push tokens (`id`, `user_id`, `token`, `platform`, `is_active`, timestamps) | Unique `token`; `platform IN ('android', 'ios')` |
| `notifications` | In-app inbox (`id`, `user_id`, `community_id`, `type`, `title`, `body`, `is_read`, `read_at`, `created_at`) | Indexed by `user_id`, `community_id`, `is_read` |
| `notification_preferences` | Delivery toggles (`id`, `user_id`, `push_enabled`, `announcements_enabled`, `events_enabled`, `issues_enabled`, `tasks_enabled`, `updated_at`) | Unique `user_id` (1-to-1 with `users`) |

### Mobile Local Storage (`Source-Code/src/storage/`)
- **Secure Credential Storage**: `react-native-keychain` stores the authenticated session token/credentials in Android Keystore / iOS Keychain so sessions persist across app restarts without plaintext AsyncStorage tokens.

---

## 9. Collection & Rules Summary

| API Route Group | Core Endpoints | Access & Isolation Rules |
| --- | --- | --- |
| `/health`, `/health/db` | `GET /health`, `GET /health/db` | Public liveness & DB readiness checks |
| `/auth` | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Public register/login; `/auth/me` requires active Bearer JWT |
| `/users` | `GET/PATCH /users/me`, `GET /users/me/memberships`, `GET/PUT /users/me/notification-preferences` | Scoped strictly to the authenticated user (`current_user.id`) |
| `/communities` | `GET /communities/{id}/membership`, `PATCH/DELETE /communities/{id}` | Requires active membership; mutations restricted to `owner`/`admin` |
| `/communities/{id}/announcements` | List, detail, create, edit, publish, archive | Members read published notices; only `owner`/`admin` create, edit, publish, or archive |
| `/communities/{id}/events` | List, detail, create, edit, cancel, attendees, register, cancel registration | Members browse & manage own RSVP; only `owner`/`admin` manage events & view attendee lists |
| `/communities/{id}/residents` | `GET /communities/{id}/residents` | Community members only; paginated & privacy-filtered profile fields |
| `/communities/{id}/issues` | Report, list, detail, assign, status update, status history | Members report & view community issues; assigned staff / `owner`/`admin` update status with history |
| `/communities/{id}/tasks` | List, detail, create, edit, assign, status update | `owner`/`admin` create/edit/assign; assignees & admins update task status |
| `/notifications` | List, mark read, read all, register/delete device tokens | Strictly scoped to `current_user.id` |

---

## 10. Installation & Setup Steps

### Prerequisites
- **Python** `3.11+`
- **PostgreSQL** `14+` (or SQLite for local demo)
- **Node.js** `>=22.11.0` and **npm**
- **Android**: Android Studio / SDK, JDK, `adb`
- **iOS** (macOS only): Xcode and CocoaPods (`pod`)

### Step 1: Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Configure `backend/.env` (`DATABASE_URL`, `JWT_SECRET_KEY`), then run migrations and start the API:
```powershell
alembic upgrade head
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Verify at `http://127.0.0.1:8000/docs` and `http://127.0.0.1:8000/health/db`.

### Step 2: Mobile App Setup
```powershell
cd Source-Code
npm install
```
Configure the API URL in `Source-Code/src/config/env.js` (defaults: `http://10.0.2.2:8000` for Android emulator, `http://127.0.0.1:8000` for iOS simulator, or set `NOTIVA_API_URL` / `global.__NOTIVA_API_URL__`).

For Firebase Cloud Messaging (optional for local dev, required for live push):
- Place `google-services.json` at `Source-Code/android/app/google-services.json`
- Place `GoogleService-Info.plist` at `Source-Code/ios/Notiva/GoogleService-Info.plist`

Run in development:
```powershell
npm start            # Start Metro bundler
npm run android      # Run on Android emulator/device
npm run ios          # Run on iOS simulator (macOS)
```

### Step 3: Run Automated Tests
```powershell
# Backend tests
cd backend
.\.venv\Scripts\pytest.exe -v

# Mobile tests & lint
cd ..\Source-Code
npm test -- --watchAll=false
npm run lint
```

---

## 11. Building & Installing the APK

1. **Ensure the target API URL is set** in [Source-Code/src/config/env.js](Source-Code/src/config/env.js) before bundling (for physical device demos, point to your LAN IP or HTTPS tunnel URL).
2. **Build the Android release APK** using Gradle:
   ```powershell
   cd Source-Code\android
   .\gradlew.bat assembleRelease
   ```
   The generated APK is output to:
   `Source-Code\android\app\build\outputs\apk\release\app-release.apk`
3. **Copy to `apk/`**:
   ```powershell
   Copy-Item ..\Source-Code\android\app\build\outputs\apk\release\app-release.apk .\notiva-1.0.0.apk
   ```
4. **Install on a connected Android device** (with USB debugging enabled):
   ```powershell
   adb devices
   adb install -r apk\notiva-1.0.0.apk
   ```
   *(For store distribution, configure a production release keystore in `Source-Code/android/app/build.gradle` instead of the default debug signing config. See [Source-Code/README.md](Source-Code/README.md).)*

---

## 12. Security Practices Implemented

- **Password Hashing**: `bcrypt` with per-password random salts (`backend/app/security.py`); plaintext passwords are never stored or returned.
- **Stateless JWT Authentication**: `PyJWT` (`HS256`) with configurable expiration (`JWT_ACCESS_TOKEN_EXPIRE_MINUTES`, default `30` minutes) and `Bearer` header validation.
- **Active Account & RBAC Enforcement**: Reusable FastAPI dependencies (`get_current_active_user`, `require_community_membership`, role checks) block inactive users, non-members, and unauthorized roles.
- **Cross-Community Isolation**: All community resources (`announcements`, `events`, `residents`, `issues`, `tasks`) are strictly filtered by `community_id` verified against the caller's membership.
- **Privacy-Filtered Directory**: Resident directory endpoints expose only permitted profile fields and withhold private account data.
- **Secure Mobile Token Storage**: JWTs are stored using `react-native-keychain` rather than unencrypted storage.
- **Production Fail-Fast Guard**: `validate_production_settings()` in `backend/app/config.py` blocks startup in `production` if `JWT_SECRET_KEY` is missing, shorter than 32 characters, or uses the dev default.
- **Transport & Header Hardening**: Production `deploy/Caddyfile` enforces automatic HTTPS/TLS, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`.
- **Safe Operational Logging**: Request middleware logs method, path, status, and duration without logging `Authorization` headers, cookies, or request bodies.

---

## 13. Future Enhancements

- Refresh token rotation and multi-device session revocation.
- Media/photo attachments for resident issue reports and announcement banners (object storage / S3).
- Real-time WebSocket or SSE updates for live issue comments and task boards.
- Full Firebase Admin SDK / HTTP v1 worker integration for production push delivery queues and retry handling.
- In-app community invite links, QR join codes, and multi-community onboarding flows.
- Automated CI/CD pipelines for `pytest`, `jest`, `eslint`, and signed Android AAB / iOS IPA builds.

---

## 14. Contributions

1. Fork or branch from `main` (`git checkout -b feat/your-feature`).
2. Follow existing backend (`backend/app/`) and mobile (`Source-Code/src/`) patterns and keep environment secrets out of Git.
3. Add or update automated tests in `backend/tests/` and `Source-Code/__tests__/`.
4. Verify all checks pass before opening a pull request:
   - `backend\.venv\Scripts\pytest.exe -v`
   - `cd Source-Code && npm test -- --watchAll=false && npm run lint`
5. Commit with clear, descriptive messages (e.g., `feat: ...`, `fix: ...`, `docs: ...`).
