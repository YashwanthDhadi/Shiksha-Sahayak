# Shiksha Sahayak

**The Zero-Re-entry Omnichannel Copilot for Indian Government School Teachers**

Shiksha Sahayak converts a teacher's natural classroom records—a **photo of a handwritten attendance register**, a **15-second Hinglish/vernacular voice note**, or a **quick text update**—into verified, audit-ready daily compliance data dispatched across every official reporting channel in one pass.

---

## The Problem & Zero-Re-entry Omnichannel Vision

Government-school teachers in India lose **20–30% of their working hours** to repetitive administrative compliance, with **61.2%** citing portal data entry as their heaviest non-teaching burden and **48%** teaching multigrade classrooms. Every single day, teachers re-enter the exact same attendance and Mid-Day Meal (MDM) numbers across three disconnected channels:

1. **State / National Web Portals** (UDISE+, state attendance & PM-POSHAN / MDM portals)
2. **Daily MDM Toll-Free SMS Gateways** (strict pre-1:00 PM deadline)
3. **Cluster Resource Centre (CRC) / BEO WhatsApp Groups**

Extracting numbers into yet another database does not save time if the teacher still has to manually re-type them everywhere. **Shiksha Sahayak eliminates the re-entry trap end-to-end:**

- **Capture Once (Multimodal & Multigrade):** Single-call Google Gemini multimodal extraction via structured function calling (`record_daily_report`) handles register photos, Hinglish/vernacular voice notes, and multi-class counts in one pass.
- **Verify Before Mistakes Happen:** Deterministic backend rules validate roll strength arithmetic (`present + absent == roll_strength`), enforce meal caps (`mid_day_meal_count <= total_present`), check gender/multigrade sums, surface 1-tap discrepancy note suggestions, and trigger **RTE 3-day consecutive absence welfare alerts**.
- **Mandatory Human-in-the-Loop Gate:** Every extracted field is editable in plain classroom language—no technical jargon, no silent auto-submission.
- **Omnichannel Last-Mile Dispatch:**
  - **1-Click Government Portal Auto-Fill:** Interactive **State UDISE+ & PM-POSHAN (MDM) Portal Simulator** plus a portable **Browser Auto-Fill Bookmarklet** that populates official form fields in under a second.
  - **1-Tap MDM Toll-Free SMS:** Formats the exact daily SMS string (`MDM <UDISE_CODE> ...`) with clipboard copy and `sms:` deep link.
  - **1-Tap CRC / BEO WhatsApp Bulletin:** Generates a ready-to-share cluster compliance summary with copy and WhatsApp share links.
  - **Audit-Ready History:** Stores confirmed reports alongside raw photo/audio evidence per teacher.

> **Security & Privacy Note (Government Portal Auto-Fill):**
> Government portal auto-fill operates **strictly as client-side DOM assistance inside the teacher's own authenticated browser session**. Shiksha Sahayak **never collects, transmits, or stores government portal usernames, passwords, or OTPs**, never scrapes government servers, and **never auto-clicks the final Submit button**—the teacher always visually verifies and submits officially.

---

## Architecture Overview

| Layer | Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend SPA** | React + Vite + Tailwind CSS (`frontend/`) | Mobile-responsive Capture, Review, Omnichannel Dispatch Hub, Portal Simulator, and History UI |
| **Backend API** | Python 3.12 + FastAPI (`app/`) | `/api/extract`, `/api/confirm`, `/api/profile`, `/api/reports`, `/api/health`, plus static SPA serving from `frontend/dist` |
| **AI Engine** | `google-genai` (Gemini Flash Multimodal) | Structured function calling (`record_daily_report`) on register images, audio, and Hinglish text |
| **Persistence** | Supabase (PostgreSQL + RLS + Storage) | Tenant-isolated teacher profiles, confirmed reports, and private `uploads` media bucket (with automatic local fallback) |
| **Deployment** | Multi-stage `Dockerfile` -> Google Cloud Run | Single container serving both `/api/*` and compiled frontend assets on `PORT=8080` |

Full product and technical specification: [`docs/SHIKSHA_SAHAYAK_V1_SPEC.md`](docs/SHIKSHA_SAHAYAK_V1_SPEC.md).

---

## Quick Local Setup

### Prerequisites
- Existing Python 3.12 virtual environment in `venv/` (or Python 3.12+)
- Node.js 20+ and npm
- A Google Gemini API key (`GEMINI_API_KEY`)

### 1. Configure Environment Variables
Copy `.env.example` to `.env` (already git-ignored) and set your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

### 2. Start the FastAPI Backend (Terminal 1)
Using the existing Python 3.12 `venv/` on Windows PowerShell:

```powershell
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Verify health at `http://localhost:8000/api/health`.

### 3. Start the Vite Frontend Dev Server (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```

Open the local Vite URL (typically `http://localhost:5173`). Vite proxies `/api/*` requests automatically to `http://localhost:8000`.

### Single-Process Production Preview (Local)
Build the frontend once and let FastAPI serve both `/api/*` and the compiled SPA on one port (matching Cloud Run):

```powershell
cd frontend
npm run build
cd ..
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8080
```

### Run Automated Tests
```powershell
.\venv\Scripts\python.exe -m pytest -v
```

---

## Supabase Setup & Local Dev Fallback Mode

### Local Dev Fallback Mode (Zero Setup Required)
If `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is left blank in `.env`, the backend (`app/repository.py`) automatically runs in **local fallback mode**:
- Persists demo profiles, confirmed reports, and uploaded evidence under the git-ignored `app/.local_data/` directory.
- Pre-provisions **Teacher Priya Sharma** (`demo-priya`, GPS Rampur, UDISE `09240105402`, Class 4 & 5, Roll Strength `40`) so you can test the entire multimodal capture -> review -> dispatch workflow immediately via the **Continue as Teacher Priya (Demo)** button.

### Production Supabase Setup
1. Create a Supabase project and open the **SQL Editor**.
2. Paste and run [`supabase_schema.sql`](supabase_schema.sql) to create:
   - `public.teachers` (profile, UDISE code, roll strength, MDM toll-free number)
   - `public.reports` (confirmed JSON reports, validation flags, media path)
   - Row-Level Security (RLS) policies enforcing strict per-teacher data isolation (`auth.uid() = id` / `auth.uid() = teacher_id`)
3. In **Supabase Storage**, create a **private** bucket named `uploads` and apply the per-teacher path policy (`{teacher_id}/...`) documented in `supabase_schema.sql`.
4. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env` (and optional `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` for frontend Supabase Auth).

---

## Prepared Demo Scenarios (`samples/`)

Ready-to-use hackathon demo assets live in [`samples/`](samples/README.md) (and are also wired into 1-click Demo Scenario buttons on the Capture screen):

| Asset / Scenario | Description | Expected System Behavior |
| :--- | :--- | :--- |
| **`samples/register_clean.png`** | Handwritten-style register photo for GPS Rampur, Class 4 & 5 (`Enrolled: 40, Present: 38 [Boys 20, Girls 18], Absent: 2 [Ramesh, Sunita - Fever], MDM: 38`) | Clean structured extraction with zero arithmetic flags; ready for instant Portal Auto-Fill, SMS, and WhatsApp dispatch |
| **`samples/register_mismatch.png`** | Deliberate error register (`Enrolled: 40, Present: 36, Absent: 3 [sum 39 != 40], MDM: 37 [meals > present]`, note: *"1 student transferred"*) | Triggers both `ROLL_MISMATCH` (amber warning) and `MEAL_EXCEEDS_PRESENT` (red error) plus a 1-tap suggested compliance note |
| **Hinglish Multigrade Update** (`samples/demo_scenarios.json`) | Colloquial Hindi-English classroom update splitting Class 4 and Class 5 counts and absent student reasons | Extracts unified totals, per-class `class_breakdown[]`, and `absent_students[]` in one Gemini call |
| **RTE 3-Day Consecutive Absence** (`samples/demo_scenarios.json`) | Repeated absentee across 3 consecutive reports | Raises purple `RTE_CONSECUTIVE_ABSENCE` welfare alert recommending home follow-up |

---

## 1-Command Google Cloud Run Deployment

The root [`Dockerfile`](Dockerfile) uses a multi-stage build (`node:20-slim` -> `python:3.12-slim`) so Cloud Run builds the React frontend and serves both `/api/*` and `frontend/dist` from a single FastAPI container on port `8080`.

Deploy directly from source in one command:

```bash
gcloud run deploy shiksha-sahayak \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "GEMINI_API_KEY=YOUR_GEMINI_API_KEY,GEMINI_MODEL=gemini-3.5-flash"
```

To connect Supabase in Cloud Run, include the Supabase environment variables (or bind them via Google Cloud Secret Manager with `--set-secrets`):

```bash
gcloud run deploy shiksha-sahayak \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "GEMINI_API_KEY=YOUR_GEMINI_API_KEY,GEMINI_MODEL=gemini-3.5-flash,SUPABASE_URL=YOUR_SUPABASE_URL,SUPABASE_ANON_KEY=YOUR_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY"
```

After deployment, verify `https://<your-service-url>/api/health` returns `{"status": "ok", ...}` and open `https://<your-service-url>/` to use the live app.
