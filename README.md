# AccessAble

AccessAble is a voice-first accessibility discovery demo for public places in India. Phases 1–8 are implemented for a local hackathon demonstration: React/Vite, FastAPI authentication, accessibility preferences and scoring, a multilingual assistant, place discovery and maps, issue reporting, administrator review, and local deployment preparation.

See [the full project documentation](docs/PROJECT_DOCUMENTATION.md) for the architecture, workflows, technology stack, API, data model, configuration, and limitations.

> **Demo data warning:** The five seeded places are fictional sample records. Their facilities and scores are unverified, and map markers are approximate city-center points. Do not use them for real-world trip planning.

## What works today

- Register and sign in; authenticated profiles and preferences are stored in SQLite.
- Choose Telugu (`te-IN`), Hindi (`hi-IN`), or Indian English (`en-IN`) and save accessibility needs.
- Browse and filter sample places in Hyderabad, Visakhapatnam, Vijayawada, and Kakinada.
- Search by name, address, or city; sort approximate nearby sample points; compare up to three places.
- Preview a simulated outdoor route and a fictional indoor floor plan. These are demonstrations, not turn-by-turn or verified accessible directions.
- See a transparent score out of 100, its per-facility breakdown, and listed/missing facilities.
- Ask the assistant by text or browser speech recognition. Transcripts are editable, and responses are also displayed as text and can be read aloud.
- Receive up to three recommendations based on the request and saved preferences. Follow-up facility questions can use the recent conversation context.
- Use Gemini for structured request interpretation when configured. Without a key, or if Gemini is unavailable, the assistant uses a clearly labelled sample-data fallback.
- Submit an accessibility issue with an optional voice-transcribed description, location, and JPEG/PNG/WebP photo (up to 5 MB); view its Pending, Verified, or Rejected status.
- Configure administrator accounts by email allowlist. Admins can review reports, add comments, verify/reject issues, optionally update a linked facility from a verified report, and create/edit places.

SQLite migrations add new fields and tables without deleting existing user records. Report photos are stored outside the database in the configured upload directory and are served only to the report owner or an authorized administrator.

## Requirements

- Node.js and npm
- Python 3.10 or later
- A modern browser; speech recognition availability depends on the browser and its microphone permissions
- Optional: a Google Gemini API key for AI intent interpretation

## Run locally (Windows PowerShell)

### 1. Configure and run the backend

In the first terminal:

```powershell
cd C:\path\to\AccessAble\backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend\.env` and set `ACCESSABLE_SECRET_KEY` to a random value of at least 32 characters. For example, generate one locally with:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Optionally set `GEMINI_API_KEY` to enable Gemini request interpretation. Keep `.env` private; it is ignored by Git. Leave the key empty to use the sample fallback.

To grant administrator access, set `ACCESSABLE_ADMIN_EMAILS` to one or more comma-separated account email addresses, then restart the backend. Existing accounts on the allowlist are promoted at startup; new registrations on the allowlist receive the administrator role. Admin API access requires both that role and the configured allowlist.

`ACCESSABLE_UPLOAD_DIR` defaults to `backend\uploads`; uploaded photos are ignored by Git. `ACCESSABLE_CORS_ORIGINS` accepts a comma-separated list and defaults to the local Vite origins.

Start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`; interactive API documentation is at `http://127.0.0.1:8000/docs`. SQLite data is stored in `backend\accessable.db` by default.

### 2. Run the frontend

In a second terminal:

```powershell
cd C:\path\to\AccessAble
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Vite proxies `/api` requests to the backend on port 8000.

For a separately hosted frontend, set `VITE_API_BASE_URL` to the API origin before building. Configure the API's `ACCESSABLE_CORS_ORIGINS` to the frontend origin.

## Run with Docker Compose

Install Docker Desktop, then from the project root run:

```powershell
docker compose up --build
```

Open `http://localhost:3000`. The frontend container serves the Vite app on port 5173, published as host port 3000; `/api` requests are proxied to the backend container. The API is also available on port 8000. Compose waits for the backend health check before starting the frontend. SQLite data and report photos persist in the `accessable-data` Docker volume.

No `.env` file or Gemini key is required. Without `GEMINI_API_KEY`, the assistant uses its labelled sample-data fallback. The Compose default signing key is **for local demonstration only**; configure a unique `ACCESSABLE_SECRET_KEY` for any shared or deployed environment. Optional Compose variables can be provided in a root `.env` file; [.env.example](./.env.example) contains demo-only values for local Compose use.

Stop the containers with `Ctrl+C`, then remove the containers while preserving the database volume with:

```powershell
docker compose down
```

To delete the persisted demo database and uploaded photos as well, use `docker compose down --volumes`.

## Accessibility score

The score is the sum of the weights for facilities listed as available; missing facilities contribute zero. It is deterministic, not randomized.

| Facility | Points |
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

Sample records are explicitly marked as samples and unverified in both the interface and assistant responses.

## Local deployment preparation

The project is prepared for local demonstration, but has not been deployed to a hosting provider. Before a production deployment:

- Configure a unique, random `ACCESSABLE_SECRET_KEY`; never deploy the example placeholder.
- Use HTTPS and set `ACCESSABLE_CORS_ORIGINS` to only the deployed frontend origin(s).
- Put `ACCESSABLE_DATABASE_URL` on persistent storage and arrange encrypted backups. The default SQLite file is local to the backend.
- Mount `ACCESSABLE_UPLOAD_DIR` on persistent storage with appropriate access controls and backups; photos may contain personal information.
- Configure `ACCESSABLE_ADMIN_EMAILS` deliberately and keep the Gemini key, if used, on the backend only.
- Set `VITE_API_BASE_URL` to the HTTPS API origin when building a separately hosted frontend.
- Treat all seeded sample places, markers, and simulated routes as demonstrations until independently verified.

## Tests and checks

Run backend tests from `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest tests -q
```

Run frontend checks from the project root:

```powershell
npm run lint
npm run build
```
