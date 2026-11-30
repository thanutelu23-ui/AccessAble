# AccessAble Project Documentation

## 1. Project overview

AccessAble is a voice-first accessibility discovery web application for people with disabilities, older adults, and people with mobility limitations. It helps users find public places, compare listed accessibility facilities, ask questions in supported Indian languages, and report accessibility issues for administrator review.

The current implementation is a local hackathon demonstration. It is not a deployed public service, and its seeded places, accessibility information, scores, map markers, and routes are demonstrative rather than verified real-world data.

### Project objectives

- Make place discovery and accessibility details easier to use with voice or text.
- Support Telugu (`te-IN`), Hindi (`hi-IN`), and Indian English (`en-IN`).
- Explain how each accessibility score is calculated.
- Let users submit and track reports about access barriers.
- Give authorized administrators tools to review reports and maintain place data.

## 2. Technology stack

| Area | Technologies | Purpose |
| --- | --- | --- |
| Frontend | JavaScript, React 19, Vite 8 | Single-page web interface and development/build tooling |
| Styling | Tailwind CSS 4 integration and project CSS | Responsive styling, theme, focus states, and page layouts; most current page styling uses project CSS classes |
| Routing | React Router 7 | Client-side page navigation and protected routes |
| Icons | Lucide React | Interface icons |
| Maps | Leaflet 1.9, React Leaflet 5, OpenStreetMap tiles | Place map and illustrative navigation displays |
| Backend | Python 3.10+, FastAPI, Uvicorn | REST API and local development server |
| Validation | Pydantic 2 | Request and response validation |
| Persistence | SQLite and SQLAlchemy 2 | Local relational storage and ORM |
| Authentication | PyJWT, `pwdlib` with Argon2 | Signed bearer tokens and one-way password hashing |
| AI | Google Gemini API, called through `httpx` | Optional structured interpretation of a user's latest request |
| Voice | Browser Web Speech APIs | Speech recognition and speech synthesis where supported |
| Uploads | FastAPI multipart support and local filesystem | Optional issue-report photos |
| Backend checks | pytest and HTTPX | API and service regression tests |
| Frontend checks | Oxlint and Vite production build | Linting and production bundle validation |

### AI and voice responsibilities

- The browser's speech-recognition API transcribes microphone input. Users can review and edit the transcript before sending it.
- The backend sends the current request and a limited conversation context to Gemini only when `GEMINI_API_KEY` is configured.
- Gemini is asked for a constrained JSON intent (search, facility question, highest-score question, or clarification). It does not provide authoritative place records or invent facility facts.
- The backend retrieves places and facility data from SQLite, computes scores locally, ranks results, and builds the response.
- When Gemini is not configured or unavailable, deterministic built-in multilingual term matching provides a sample-data fallback.
- The browser displays every assistant response as text. Speech playback uses browser speech synthesis when available.

## 3. Application architecture

```text
Browser
  React pages and components
  React Router + authentication context
  Browser speech recognition/synthesis and optional geolocation
       |
       | /api requests (Vite proxy in local development)
       v
FastAPI REST API
  Authentication and authorization
  Preferences, places, scoring, assistant, reports, admin
       |                         |
       v                         v
SQLAlchemy + SQLite       Optional Gemini API
       |
       +-- Report-photo files in configured upload directory
```

In local development, Vite forwards requests beginning with `/api` to `http://127.0.0.1:8000`. The browser does not need a separate API URL unless the frontend and backend are hosted separately.

### Frontend routes

| Route | Purpose | Access |
| --- | --- | --- |
| `/` | Landing page and assistant preview card | Public |
| `/login` | Sign in | Public |
| `/register` | Create an account | Public |
| `/dashboard` | Dashboard and voice-assistant entry point | Public shell; account-dependent actions |
| `/preferences` | Accessibility requirements and language | Signed-in user |
| `/assistant` | Voice/text assistant | Signed-in user |
| `/explore` | Search, filter, map, and compare places | Public |
| `/places/:placeId` | Place details | Public |
| `/navigation` | Simulated outdoor and indoor navigation demo | Public |
| `/reports/new` | Submit an issue report | Signed-in user |
| `/reports` | View the current user's reports | Signed-in user |
| `/admin` | Review reports and manage places | Authorized administrator |

When a signed-out visitor opens a protected route, the application sends them to sign in and returns them to their original route after successful authentication.

## 4. End-to-end workflows

### 4.1 Registration and sign-in

1. A visitor opens the landing page and chooses **Explore the demo**, or selects the assistant card.
2. Registration collects a name, email, and password. Passwords must contain 8–128 characters.
3. FastAPI validates the request, checks for an existing email, and hashes the password before saving the user in SQLite.
4. The backend returns a signed bearer token and basic user profile. The frontend stores the token in browser `sessionStorage`.
5. Login verifies the supplied password against the stored password hash. Tokens expire after one hour.
6. Protected frontend routes attach the token as an `Authorization: Bearer` header. The API validates the token and loads the user.

### 4.2 Preferences and personalization

1. A signed-in user opens **Preferences**.
2. The user selects a preferred language and any relevant accessibility needs.
3. The frontend saves these choices through the preferences API.
4. Assistant searches combine facilities named in the current request with the user's saved needs when ranking sample places.

Supported language codes are `te-IN`, `hi-IN`, and `en-IN`. Facility keys are `accessible_entrance`, `wheelchair_ramp`, `elevator`, `accessible_washroom`, `obstacle_free_pathway`, `accessible_parking`, `tactile_path`, and `visual_assistance`.

### 4.3 Voice and text assistant

1. A signed-in user opens `/assistant`.
2. The user chooses a language and either types a request or starts browser speech recognition.
3. The transcript remains editable. The frontend sends the query, selected language, and recent conversation turns to `POST /api/v1/assistant/query`.
4. If Gemini is configured, the backend asks it to classify the request using a constrained schema. Up to eight recent turns may be included in that external request; the API accepts at most ten context turns.
5. If Gemini is disabled or fails, built-in multilingual phrase matching infers the intent.
6. The backend searches SQLite places, applies city/category filters, checks facilities, and ranks matches by requested/saved facility matches, then score, then name.
7. Up to three results and a text response are returned. The UI displays the answer and may read it aloud using browser speech synthesis.
8. Follow-up questions can refer to place IDs in recent assistant results. Ambiguous requests produce a clarification prompt rather than silently guessing.

The assistant does not receive device coordinates as part of its request. A request such as “near me” is therefore not a verified nearby-place search and receives a notice.

### 4.4 Place discovery and accessibility scoring

1. A visitor opens Explore and can search by name, address, description, city, or state.
2. Results can be filtered by city/category, viewed on the map, opened for details, and compared (up to three places).
3. Each place shows listed facilities, missing facilities, an individual score breakdown, and a verification label.
4. The score is recalculated from facility values whenever a place response is built; it is not a random or manually entered number.

| Facility | Weight |
| --- | ---: |
| Accessible entrance | 15 |
| Wheelchair ramp | 15 |
| Elevator | 15 |
| Accessible washroom | 15 |
| Obstacle-free pathway | 15 |
| Accessible parking | 10 |
| Tactile path | 8 |
| Visual assistance | 7 |
| **Total** | **100** |

Formula: add the weight of each facility marked available (`true`); a facility marked unavailable contributes zero. Verification status is displayed separately and does not change the arithmetic.

### 4.5 Navigation demonstration

- The Explore and Navigation pages display Leaflet maps using sample coordinates and OpenStreetMap tiles.
- Place coordinates are approximate city-level demo points, not verified venue entrances.
- Outdoor lines are simulated straight-line route demonstrations, not turn-by-turn directions.
- The indoor floor plan is fictional.
- Device location access is optional and handled in the browser. The demo must not be used as real-world accessible navigation.

### 4.6 Issue reporting

1. A signed-in user opens **Report an issue** and selects an issue type.
2. The user enters a description and may add a place, city/location details, coordinates, a voice-transcribed description, and a photo.
3. The API validates the report and optional image, stores report metadata in SQLite, and stores the photo separately in the configured upload directory.
4. New reports begin with `pending` status. The reporter can view status and administrator comments on **My reports**.
5. A report photo can only be fetched by its owner or an authorized administrator.

Supported issue types include damaged ramp, blocked footpath, broken elevator, inaccessible entrance, missing facility, and other. Photos must be JPEG, PNG, or WebP, match the declared image type, and be no larger than 5 MB.

### 4.7 Administrator review and place maintenance

1. Configure one or more admin email addresses in `ACCESSABLE_ADMIN_EMAILS`, then restart the backend.
2. Existing allowlisted users are promoted during startup; new registrations using an allowlisted email receive the admin role.
3. The admin signs in and opens `/admin`.
4. Admins can filter reports, inspect linked information/photos, add comments, and set reports to `verified` or `rejected`.
5. When verifying a report linked to a place, an admin may update the reported facility's availability. The place's score then reflects the new facility data.
6. Admins can also create places and update place details, coordinates, verification status, and all eight facility values.

Admin authorization checks both the saved `admin` role and membership in the configured email allowlist.

## 5. Data model

The database contains three primary SQLAlchemy models:

### `users`

- `id`, unique `email`, `full_name`, `password_hash`
- `preferred_language`
- `accessibility_needs` (JSON array of facility keys)
- `role` (`user` or `admin`)
- `created_at`

### `places`

- `id`, unique `slug`, `name`, `category`
- `city`, `state`, `address`, `description`
- `facilities` (JSON map from facility key to Boolean availability)
- `verification_status`, `is_sample`
- optional `latitude`, `longitude`

### `issue_reports`

- `id`, `user_id`, optional `place_id`
- `issue_type`, `description`, optional city/location/coordinates
- optional photo filename and content type
- `status` (`pending`, `verified`, or `rejected`)
- optional `admin_comment`
- `created_at`, `updated_at`

Photo bytes are kept in the upload directory, not in SQLite. SQLite migrations are additive and run before SQLAlchemy creates missing tables/indexes, preserving existing records.

## 6. REST API overview

All API routes use the `/api/v1` prefix. Protected endpoints require a bearer token unless otherwise noted.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Health check |
| `POST` | `/api/v1/auth/register` | Register and return a token |
| `POST` | `/api/v1/auth/login` | Authenticate and return a token |
| `GET` | `/api/v1/auth/me` | Return the authenticated profile |
| `GET`, `PUT` | `/api/v1/profile/preferences` | Read/update language and access needs |
| `GET` | `/api/v1/places` | List/search/filter places |
| `GET` | `/api/v1/places/{place_id}` | Get place details |
| `GET` | `/api/v1/scoring/weights` | Return score weights and methodology |
| `POST` | `/api/v1/assistant/query` | Interpret a query and return up to three recommendations |
| `POST` | `/api/v1/reports` | Submit a multipart issue report |
| `GET` | `/api/v1/reports/mine` | List the signed-in user's reports |
| `GET` | `/api/v1/reports/{report_id}/photo` | Fetch a private report photo |
| `GET` | `/api/v1/admin/reports` | Admin list/filter reports |
| `PATCH` | `/api/v1/admin/reports/{report_id}` | Review a report and optionally update a facility |
| `POST` | `/api/v1/admin/places` | Admin create a place |
| `PUT` | `/api/v1/admin/places/{place_id}` | Admin update a place |

Interactive API documentation is available at `http://127.0.0.1:8000/docs` while the backend is running.

## 7. Repository layout

```text
AccessAble/
├── backend/
│   ├── app/
│   │   ├── routers/          # Auth, preferences, places, assistant, reports, admin
│   │   ├── services/         # Intent matching and Gemini integration
│   │   ├── config.py         # Environment configuration
│   │   ├── database.py       # SQLAlchemy session dependency
│   │   ├── migrations.py     # Additive SQLite upgrades
│   │   ├── models.py         # User, Place, IssueReport
│   │   ├── schemas.py        # Pydantic API contracts
│   │   ├── scoring.py        # Accessibility score algorithm
│   │   ├── seed.py           # Clearly labelled sample places
│   │   └── main.py           # FastAPI app, startup, routers, health route
│   ├── tests/                # Backend regression/API tests
│   ├── .env.example          # Safe configuration template
│   └── requirements.txt
├── .env.example              # Optional local Docker Compose values (demo-only key)
├── docker-compose.yml        # Local frontend/backend startup and persistence
├── Dockerfile                # Frontend development container
├── backend/Dockerfile         # FastAPI container
├── src/
│   ├── auth/                 # API helpers and authentication context
│   ├── components/           # Shared navigation, cards, maps, auth guards
│   ├── pages/                # Landing, dashboard, assistant, reports, admin, etc.
│   ├── App.jsx               # Frontend route table
│   ├── App.css               # Main interface styling
│   └── main.jsx              # React entry point and providers
├── docs/
│   └── PROJECT_DOCUMENTATION.md
├── package.json
└── README.md
```

## 8. Local setup and run instructions (Windows PowerShell)

### Requirements

- Windows 10/11
- Python 3.10 or later
- Node.js and npm
- A modern browser
- Optional Gemini API key

### Backend terminal

From the project directory:

```powershell
cd .\backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Only copy `.env.example` on first setup; do not overwrite an existing `.env`. Generate a local secret:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Put the generated value in `backend\.env` as `ACCESSABLE_SECRET_KEY`. Optionally add a Gemini API key and admin email addresses. Then start the API from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Wait for `Application startup complete`. The API health check is `http://127.0.0.1:8000/api/v1/health`; interactive docs are at `http://127.0.0.1:8000/docs`.

### Frontend terminal

From the project root, in a second terminal:

```powershell
npm install
npm run dev
```

Open the URL Vite prints, normally `http://localhost:5173`. Keep both backend and frontend terminals running while using the app.

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `ACCESSABLE_SECRET_KEY` | Yes | Random signing key, at least 32 characters; keep private |
| `ACCESSABLE_DATABASE_URL` | No | SQLAlchemy URL; defaults to `sqlite:///./accessable.db` |
| `ACCESSABLE_ADMIN_EMAILS` | No | Comma-separated admin email allowlist |
| `ACCESSABLE_CORS_ORIGINS` | No | Comma-separated allowed browser origins |
| `ACCESSABLE_UPLOAD_DIR` | No | Report photo directory; defaults to `backend\uploads` |
| `GEMINI_API_KEY` | No | Backend-only Google Gemini key; blank uses fallback |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-2.5-flash` |
| `VITE_API_BASE_URL` | No | API origin for a separately hosted frontend; local Vite proxy is used when unset |

Never put backend secrets in frontend source code or commit `.env`.

### Run the complete app with Docker Compose

With Docker Desktop running, execute this from the repository root:

```powershell
docker compose up --build
```

Open `http://localhost:3000`. The frontend is published on host port 3000, the API on port 8000, and the backend health check gates frontend startup. SQLite and uploaded photos are stored in the named `accessable-data` volume. Gemini is optional; without `GEMINI_API_KEY`, the assistant uses the sample-data fallback. Compose supplies a local-demo signing key when none is provided; replace it before any shared or production deployment. No `.env` file is needed to start the demo. `.env.example` is an optional template for local Compose settings, not a production secret source.

Stop containers with `docker compose down`. This preserves the named data volume. Use `docker compose down --volumes` only when intentionally deleting the persisted demo database and photos.

## 9. Testing and quality checks

Run backend tests from `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Run frontend checks from the project root:

```powershell
npm run lint
npm run build
```

The backend tests cover authentication, preferences, sample place search/scoring, assistant behavior, report/photo handling, admin permissions, and SQLite migrations.

## 10. Accessibility, privacy, and security notes

- Labels, large controls, keyboard focus indicators, responsive layout, and text alternatives are included in the interface.
- Speech input/output depends on browser support, microphone permission, language availability, and network conditions.
- Passwords are hashed; they are not stored as plaintext.
- JWT tokens expire after one hour and are held in browser session storage.
- Admin routes require both an admin role and an allowlisted email.
- Report photos are limited to JPEG, PNG, or WebP, maximum 5 MB, stored under generated filenames, and served only to the report owner or authorized admin.
- Keep Gemini credentials on the backend. If configured, the user's query and recent conversation context are sent to Google's Gemini API for intent interpretation.
- Do not use the sample accessibility details or simulated routes to make real travel or safety decisions.

## 11. Known limitations and deployment status

- The five seeded place listings are fictional. Their facility values are sample data and unverified.
- Map coordinates are approximate city-level markers, not confirmed facility entrances.
- Outdoor routes are straight-line simulations; the indoor floor plan is fictional.
- The assistant does not send device location to Gemini or use it to identify nearby facilities.
- Gemini is optional. The application still works with a deterministic sample assistant when the key is absent or unavailable.
- Real-world listings, facility inspections, moderation operations, and independent accessibility verification are outside this demo.
- No production hosting deployment has been completed.

Before deploying, use HTTPS, a unique secret, restrictive CORS origins, persistent database/photo storage, backups, reviewed admin access, and operational monitoring. Replace sample data with independently verified records and test voice and keyboard workflows on the target devices.
