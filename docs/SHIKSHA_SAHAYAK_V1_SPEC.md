# Shiksha Sahayak — Version 1.0 Complete Specification

**Subtitle:** *The Zero-Re-entry Omnichannel Copilot for Government School Teachers*  
**Version:** 1.0 (Consolidated Product, Architecture & Implementation Specification)  
**Target Track:** Gemini Sprints Hackathon MVP  

---

## 1. Executive Summary & Evolution to Version 1.0

**Shiksha Sahayak** is an AI-powered administrative copilot built for Indian government-school teachers. It converts a teacher's natural classroom records—a **photo of a handwritten attendance register**, a **15-second Hinglish/vernacular voice note**, or **quick text**—into verified, structured compliance data.

### Why Version 1.0 Goes Beyond Basic Extraction (Solving the "Re-entry Trap")
A naive prototype that extracts attendance numbers and saves them only to its own database fails in the real world: **if the teacher still has to open government portals and manually type every field anyway, the app becomes an extra chore rather than a time-saver.**

**Version 1.0 eliminates duplicate manual entry end-to-end** by acting as a **Zero-Re-entry Omnichannel Bridge**:
1. **Capture Once (Multimodal & Multigrade):** Understands messy register photos or colloquial mixed-language voice updates covering one or multiple grades in a single pass via **Google Gemini Structured Function Calling**.
2. **Verify & Reconcile Before Mistakes Happen:** Checks arithmetic against class roll strength and meal rules, flags repeat student absences (RTE dropout risk), and drafts plain-language compliance explanations for legitimate discrepancies.
3. **Human-in-the-Loop Control:** Every field remains editable in plain language; nothing is finalized without explicit teacher confirmation.
4. **Omnichannel Last-Mile Dispatch:**
   - **⚡ 1-Click Government Portal Auto-Filler:** Client-side DOM auto-fill (demonstrated via an interactive **Live Government Portal Simulator** + portable **Browser Bookmarklet**) that populates 15+ official portal fields inside the teacher's own browser session—legally and safely, with zero credentials stored and no non-existent government API required.
   - **📲 1-Tap Toll-Free MDM SMS Dispatcher:** Formats the exact daily Mid-Day Meal SMS syntax (`MDM <UDISE_CODE> ...`) ready to send via `sms:` link before the mandatory 1:00 PM deadline.
   - **💬 1-Tap CRC / BEO WhatsApp Bulletin:** Generates the formatted daily cluster compliance summary required on official Block/Cluster WhatsApp groups.
   - **🗂️ Audit-Ready Digital Ledger:** Stores confirmed reports alongside original photo/audio evidence in **Supabase** (Postgres + Auth + Storage with Row-Level Security).

---

## 2. Problem Statement & Target Persona

### 2.1 Quantitative Context
- **20–30% Time Loss:** Government-school teachers in India lose nearly a third of their working hours to non-teaching administrative compliance.
- **#1 Cited Burden (61.2%):** Digital portal data entry—UDISE+, state attendance portals (e.g., Prerna, Saral, Vidya Samiksha Kendra), and Mid-Day Meal (MDM) tracking—is the single heaviest workload cited by teachers, ahead of scholarship/welfare verification (46.9%).
- **48% Multigrade Reality:** Nearly half of government primary classrooms are multigrade, forcing one teacher to repeat the same compliance reporting across multiple classes daily.
- **Fragmented Reporting Channels:** Teachers must report the *exact same numbers* across 3 separate channels every day:
  1. State/National Web Portals (evening form entry)
  2. Daily MDM Toll-Free SMS / IVRS Gateways (strict afternoon cutoff)
  3. Cluster Resource Centre (CRC) / Block Education Officer (BEO) WhatsApp groups
- **Ed-Tech Gap:** Platforms like DIKSHA and PM eVidya serve student learning content; none automate the teacher's daily compliance reporting.

### 2.2 Primary Persona: Teacher Priya Sharma
- **Role:** Primary Teacher (PRT) at *Government Primary School (GPS) Rampur* (`UDISE: 09240105402`).
- **Classroom:** Teaches a multigrade classroom combining **Class 4 and Class 5** (40 enrolled students total) in one room.
- **Daily Pain Points:**
  1. Marks `P` / `A` on paper registers in the morning while managing 40 children.
  2. Counts Mid-Day Meal beneficiaries at lunch and rushes to format an arcane toll-free SMS code before 1:00 PM.
  3. Types a formatted daily summary message for the CRC coordinator's WhatsApp group.
  4. Re-opens web portals in the evening on a mobile browser or shared laptop to re-type every count—where tired mental math (`36 Present + 3 Absent = 39 != 40 Roll`) causes portal rejections or bad official records.

---

## 3. Scope Definition (Version 1.0)

### 3.1 In Scope
| Tier | Capability | Description |
| :--- | :--- | :--- |
| **Core MVP** | **Teacher Auth & Profile** | Email/password signup & login; one-time setup for School Name, UDISE Code, Assigned Classes, Total Roll Strength, and MDM Toll-Free Number. |
| **Core MVP** | **Multimodal Capture** | Upload/snap register photo (`JPEG`/`PNG`/`WEBP`), record/upload voice note (`WEBM`/`WAV`/`MP3`/`OGG`) directly in browser, or enter plain text. |
| **Core MVP** | **Gemini Multimodal Extraction** | Single-call `google-genai` extraction using structured function calling (`record_daily_report`). |
| **Core MVP** | **Rules & Consistency Engine** | Validates `present + absent == roll_strength`, `mid_day_meal_count <= total_present`, non-negative bounds, and per-class sum consistency. |
| **Core MVP** | **Editable Review Gate** | Plain-language screen where all extracted fields and notes can be edited prior to confirmation; zero auto-submission. |
| **Core MVP** | **History & Traceability** | Reverse-chronological log of confirmed reports linked to original photo/audio files in private storage, isolated per teacher via RLS. |
| **V1 Upgrade** | **Vernacular / Hinglish & Multigrade** | Handles natural Hindi/English/regional mixed speech and extracts optional per-class breakdowns (`Class 4`, `Class 5`) + absent student names/reasons in one shot. |
| **V1 Upgrade** | **Smart Discrepancy Justification** | When counts mismatch roll strength, surfaces a 1-tap editable compliance note suggestion (e.g., pending transfer / medical leave) alongside the warning flag. |
| **V1 Upgrade** | **RTE Consecutive Absence Flag** | Checks recent confirmed history for repeated absent student names (3+ reports) and raises an RTE welfare follow-up alert. |
| **V1 Upgrade** | **Omnichannel Dispatch Hub** | **(1)** Interactive Government Portal Simulator + 1-Click Auto-Fill & Bookmarklet, **(2)** 1-Tap MDM Toll-Free SMS link/copy, **(3)** 1-Tap CRC WhatsApp summary copy/share. |

### 3.2 Explicitly Out of Scope
- **Unauthorized Server-to-Server Government Portal Integration:** No public API exists for UDISE+ or state attendance portals. We never scrape government servers, bypass CAPTCHAs, or collect government portal passwords. Auto-fill operates strictly client-side in the teacher's browser.
- **Multi-School / District Admin Dashboards:** Scoped intentionally to individual teacher workflow.
- **Native Mobile App / Offline Sync:** Delivered as a fast, mobile-responsive web application.

---

## 4. System Architecture & End-to-End Flow

```mermaid
flowchart TD
    subgraph Client ["Browser Client (React + Vite + Tailwind)"]
        A["1. Capture Screen<br/>(Register Photo / Hinglish Voice / Text)"]
        D["4. Review & Edit Gate<br/>(Editable Fields + Plain-Language Flags)"]
        F["6. Omnichannel Dispatch Hub"]
        F1["⚡ Live Gov Portal Simulator<br/>& Browser Auto-Fill Bookmarklet"]
        F2["📲 MDM Toll-Free SMS<br/>(sms:15544?body=...)"]
        F3["💬 CRC WhatsApp Summary<br/>(1-Click Copy / Share)"]
        H["History & Audit View"]
    end

    subgraph Backend ["Single Container Service (Python 3.12 + FastAPI)"]
        B["2. /api/extract<br/>Multipart Handler"]
        C["3. Consistency & Welfare Engine<br/>(Roll Math + Meal Cap + 3-Day Absence Check)"]
        E["5. /api/confirm<br/>Persistence & Payload Formatter"]
    end

    subgraph External ["External Cloud Services"]
        G["Google Gemini API<br/>(Flash Multimodal + Function Calling)"]
        S[("Supabase<br/>Auth + Postgres RLS + Private Storage")]
    end

    A -->|"Multipart POST"| B
    B -->|"Image / Audio + Prompt"| G
    G -->|"record_daily_report() args"| C
    S -.->|"Teacher Roll Strength & Recent Reports"| C
    C -->|"Draft + Flags + Suggested Note"| D
    D -->|"Teacher Edits & Taps Confirm"| E
    E -->|"Store Confirmed Row + Raw Media"| S
    E -->|"Formatted Payloads"| F
    F --> F1
    F --> F2
    F --> F3
    S -->|"Teacher's Confirmed Reports"| H
```

### Why Client-Side Auto-Fill Is Safe, Legal, and Practical
1. The teacher opens the government portal in their browser and logs in using their own official credentials.
2. Once the HTML form is rendered locally in the browser DOM, the Shiksha Sahayak **Auto-Fill Bridge / Bookmarklet** maps verified JSON fields into matching DOM inputs (`input`, `select`, `textarea`) and highlights filled fields in green.
3. **The AI never clicks the government portal's final Submit button**—the teacher visually verifies the populated portal screen in 5 seconds and submits officially.

---

## 5. Functional & Non-Functional Requirements

### 5.1 Functional Requirements
| ID | Requirement |
| :--- | :--- |
| **FR-1** | Teacher sign-up and login via email + password (Supabase Auth, with local dev mode support). |
| **FR-2** | One-time teacher profile setup storing `full_name`, `school_name`, `school_udise_code`, `class_assigned`, `roll_strength`, and `mdm_toll_free_number`. |
| **FR-3** | Upload or camera-capture a register/count-sheet photo (`image/jpeg`, `image/png`, `image/webp`). |
| **FR-4** | Record in-browser voice audio (`MediaRecorder`) or upload an audio clip (`audio/*`) in English, Hindi, Hinglish, or regional vernacular, optionally alongside a photo or text note. |
| **FR-5** | Submit plain typed text as a standalone or supplementary input. |
| **FR-6** | Extract structured fields via Gemini function calling: `report_date`, `class_name`, `total_present`, `total_absent`, `boys_present`, `girls_present`, `mid_day_meal_count`, optional `class_breakdown[]`, `absent_students[]`, and `notes`. |
| **FR-7** | Run deterministic validation comparing counts against `roll_strength` and `total_present`, checking per-class totals, and scanning recent reports for 3+ consecutive student absences. |
| **FR-8** | Generate plain-language warning banners and an optional 1-tap suggested justification note when discrepancies exist. |
| **FR-9** | Present all extracted fields on an editable Review screen; prevent any database write or portal dispatch until explicit teacher confirmation. |
| **FR-10** | Persist confirmed reports to `public.reports` and original photo/audio files to private `uploads` storage for audit traceability. |
| **FR-11** | Provide a **Live Government Portal Auto-Fill Simulator** (modeled on UDISE+ / State MDM forms) demonstrating instant 1-click field population, plus a copyable **Browser Bookmarklet** for external web forms. |
| **FR-12** | Generate a pre-formatted **MDM Toll-Free SMS** string and `sms:` deep link using the school's UDISE code and confirmed meal count. |
| **FR-13** | Generate a pre-formatted **CRC / BEO WhatsApp Compliance Summary** with 1-click clipboard copy and `https://wa.me/?text=...` share trigger. |
| **FR-14** | Display a reverse-chronological **History** list of the teacher's confirmed reports with status, flags, and ability to re-open dispatch actions. |
| **FR-15** | Enforce strict tenant isolation so a teacher can only read, create, or manage their own profile, reports, and uploaded files. |

### 5.2 Non-Functional Requirements
- **NFR-1 (Simplicity First):** Single FastAPI service + single React SPA; no multi-agent frameworks, message queues, or vector DBs (`CLAUDE.md` compliance).
- **NFR-2 (Latency):** Capture-to-Review extraction completes in **< 10 seconds** on typical register photos and 15–20s voice clips.
- **NFR-3 (Security):** `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` reside strictly on the backend environment and are never exposed in client bundles or Git.
- **NFR-4 (Zero-Jargon UX):** Teacher-facing UI uses plain classroom terms (*Roll Strength*, *Meals Served*, *Mismatch Warning*)—never *JSON*, *Payload*, *Function Call*, or *Schema*.
- **NFR-5 (Cost & Portability):** Runs within Google Cloud Run, Google AI Studio, and Supabase free tiers; deployable as one multi-stage Docker container.

---

## 6. Gemini Multimodal & Function Calling Specification

- **SDK:** `google-genai` (official Python SDK)
- **Model Variable:** `GEMINI_MODEL` (defaults to current Flash multimodal model, e.g., `gemini-2.5-flash` / `gemini-3-flash`, configurable in `.env` without code changes).

### Function Declaration: `record_daily_report`
```json
{
  "name": "record_daily_report",
  "description": "Extract structured daily school attendance and mid-day meal report from a teacher's register photo, voice note (English/Hindi/Hinglish/regional), or text.",
  "parameters": {
    "type": "object",
    "properties": {
      "report_date": {
        "type": "string",
        "description": "Report date in YYYY-MM-DD format if stated or visible; otherwise today's date."
      },
      "class_name": {
        "type": "string",
        "description": "Class or multigrade label, e.g. 'Class 5' or 'Class 4 & 5'."
      },
      "total_present": {
        "type": "integer",
        "description": "Total number of students present across the reported class(es)."
      },
      "total_absent": {
        "type": "integer",
        "description": "Total number of students absent across the reported class(es)."
      },
      "boys_present": {
        "type": "integer",
        "description": "Number of boys present if stated/visible, else null."
      },
      "girls_present": {
        "type": "integer",
        "description": "Number of girls present if stated/visible, else null."
      },
      "mid_day_meal_count": {
        "type": "integer",
        "description": "Total students who took the Mid-Day Meal (MDM)."
      },
      "class_breakdown": {
        "type": "array",
        "description": "Per-class breakdown when multigrade counts are mentioned.",
        "items": {
          "type": "object",
          "properties": {
            "class_name": { "type": "string" },
            "present": { "type": "integer" },
            "absent": { "type": "integer" },
            "meal_count": { "type": "integer" }
          },
          "required": ["class_name", "present", "absent"]
        }
      },
      "absent_students": {
        "type": "array",
        "description": "Names and optional reasons for specific absent students mentioned.",
        "items": {
          "type": "object",
          "properties": {
            "name": { "type": "string" },
            "class_name": { "type": "string" },
            "reason": { "type": "string" }
          },
          "required": ["name"]
        }
      },
      "suggested_discrepancy_note": {
        "type": "string",
        "description": "Plain-language compliance note if any transfer, leave, or handwriting ambiguity explains count differences."
      },
      "notes": {
        "type": "string",
        "description": "Concise plain-language remarks, illness notes, or extraction uncertainties."
      }
    },
    "required": ["total_present", "total_absent", "mid_day_meal_count"]
  }
}
```

### Deterministic Consistency Rules (Backend Post-Processing)
After Gemini returns structured arguments, the backend runs deterministic checks:
1. **Roll Strength Check:** If `roll_strength > 0` and `(total_present + total_absent) != roll_strength`:
   - Flag (`warning`): *"Present (X) + Absent (Y) = Z, which does not match your enrolled roll strength of R."*
2. **Meal Cap Check:** If `mid_day_meal_count > total_present`:
   - Flag (`error`): *"Mid-Day Meal count (M) cannot be higher than total students present (X)."*
3. **Gender Split Check:** If both `boys_present` and `girls_present` are provided and `boys_present + girls_present != total_present`:
   - Flag (`warning`): *"Boys present + Girls present does not equal Total Present."*
4. **Multigrade Sum Check:** If `class_breakdown` has 2+ classes and the sum of per-class `present` differs from `total_present`:
   - Flag (`warning`): *"Individual class present counts sum to S, which differs from Total Present (X)."*
5. **RTE Consecutive Absence Check:** If any student in `absent_students` also appears in the teacher's previous 2 confirmed reports (making 3 consecutive reports):
   - Flag (`welfare`): *"RTE Welfare Alert: [Student Name] has been absent across 3 consecutive reports. Consider home follow-up."*

---

## 7. Data Model (Supabase PostgreSQL & Storage)

```sql
-- 1. Teacher profiles extending Supabase Auth users
create table if not exists public.teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  school_name text not null default 'Govt. Primary School',
  school_udise_code text default '09240105402',
  class_assigned text default 'Class 4 & 5',
  roll_strength int not null default 40,
  mdm_toll_free_number text default '15544',
  language_preference text default 'en',
  created_at timestamptz default now()
);

-- 2. Captured & confirmed daily compliance reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  report_date date not null default current_date,
  input_type text not null check (input_type in ('photo', 'voice', 'text', 'multimodal')),
  raw_input_path text,               -- Private Supabase Storage path: uploads/{teacher_id}/{filename}
  extracted_json jsonb not null,     -- Final teacher-confirmed structured report data
  flags jsonb default '[]'::jsonb,   -- List of validation/welfare flags present at confirmation
  status text not null default 'confirmed' check (status in ('draft', 'confirmed')),
  confirmed_at timestamptz default now(),
  created_at timestamptz default now()
);

-- 3. Row-Level Security (RLS)
alter table public.teachers enable row level security;
alter table public.reports enable row level security;

create policy "teachers manage own profile"
  on public.teachers for all
  using (auth.uid() = id);

create policy "teachers manage own reports"
  on public.reports for all
  using (auth.uid() = teacher_id);
```

- **Supabase Storage Bucket:** Private bucket named `uploads`, storing files under `{teacher_id}/{timestamp}_{filename}`.
- **Resilient Local Development Mode:** If `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are not yet set during local development, the repository layer cleanly falls back to a git-ignored local store (`app/.local_data/`) with a demo teacher profile so Gemini extraction, rules validation, and UI testing are never blocked.

---

## 8. Backend API Contract (FastAPI)

| Method & Route | Request | Response | Purpose |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | — | `{ status, gemini_configured, storage_mode }` | Health & readiness check for local dev and Cloud Run. |
| `GET /api/profile` | `?teacher_id=...` ( + Auth header) | Teacher profile object | Fetch teacher's roll strength, school name, and UDISE code. |
| `POST /api/profile` | JSON profile fields | Updated teacher profile | Create or update teacher setup profile. |
| `POST /api/extract` | `multipart/form-data`: optional `file` (image), optional `audio` (voice), optional `text_input`, `teacher_id` | `{ extracted, flags, input_type, raw_temp_id }` | Calls Gemini function calling + runs consistency & RTE checks without saving a confirmed report. |
| `POST /api/confirm` | JSON / Form: `teacher_id`, `input_type`, `extracted` (teacher-edited), `flags` | `{ report, dispatch: { portal_payload, sms_uri, sms_body, whatsapp_text } }` | Persists teacher-approved report and returns ready-to-fire omnichannel outputs. |
| `GET /api/reports` | `?teacher_id=...` | `[ report, ... ]` (newest first) | Retrieves confirmed submission history. |

---

## 9. Omnichannel Output Formats & UI Screens

### 9.1 Five Core Screens + Dispatch View
1. **Login / Sign Up:** Clean, mobile-first email + password authentication (with 1-click *Demo Teacher Priya* quick entry for live judging).
2. **Teacher Profile Setup:** School Name, 11-digit UDISE Code, Class(es) Taught, Total Enrolled Roll Strength, MDM Toll-Free Number.
3. **Capture Home:**
   - **📸 Upload / Snap Register Photo**
   - **🎙️ Tap-to-Speak Voice Recorder** (supports Hinglish/vernacular with helpful example prompts)
   - **✍️ Quick Note Box** (standalone or supplementary context)
   - **🧪 Sample Demo Loader** (pre-loaded clean photo, Hinglish multigrade audio/text, and mismatch-triggering sample for instant reliable demoing)
4. **Review & Confirm (Human Gate):**
   - Color-coded **Flags Banner** (Arithmetic Mismatch, Meal Cap Error, RTE 3-Day Absence Alert) + 1-tap **"Use Suggested Note"** button.
   - Fully editable inputs for Date, Class, Present, Absent, Boys/Girls, Mid-Day Meal Count, Multigrade Breakdown rows, Absent Student tags, and Remarks.
   - Primary CTA: **"✓ Confirm & Prepare Official Dispatch"**
5. **Omnichannel Dispatch Hub (Post-Confirmation):**
   - **Panel A — ⚡ Live Government Portal Auto-Filler:** Side-by-side realistic **State UDISE+ / MDM Daily Compliance Portal** form (UDISE Code, Date, Enrolled Strength, Present, Absent, Attendance %, MDM Beneficiaries, Absentee List, Compliance Remarks, Teacher Declaration). Clicking **"⚡ Auto-Fill Government Portal"** animates and populates every DOM field in real time, alongside a draggable **Browser Bookmarklet** for external forms.
   - **Panel B — 📲 Daily MDM Toll-Free SMS:**
     ```text
     MDM 09240105402 2026-12-28 P38 A2 M38
     ```
     With **Copy SMS** and **Open SMS App (`sms:15544?body=...`)** buttons.
   - **Panel C — 💬 CRC / BEO WhatsApp Summary:**
     ```text
     📊 DAILY COMPLIANCE REPORT — GPS RAMPUR
     🏫 UDISE: 09240105402 | 📅 Date: 28-Dec-2026
     👩‍🏫 Class: Class 4 & 5 | Enrolled: 40
     ✅ Present: 38 | ❌ Absent: 2 (Ramesh, Sunita)
     🍲 Mid-Day Meals Served: 38
     📝 Remarks: Verified via Shiksha Sahayak
     ```
     With **Copy for WhatsApp** and **Share on WhatsApp** buttons.
6. **History Screen:** Reverse-chronological cards showing past confirmed reports, badge status, flags, and 1-click re-access to Portal Auto-Fill / WhatsApp / SMS payloads.

---

## 10. Project Directory Structure

Aligned with the existing Python 3.12 workspace (`venv/`, `app/`, `.env`, `requirements.txt`):

```text
Shiksha-Sahayak/
├── venv/                        # Existing Python 3.12 (64-bit) virtual environment (preserved)
├── app/                         # FastAPI Backend package
│   ├── __init__.py
│   ├── main.py                  # FastAPI app, API routes, static SPA mount for Cloud Run
│   ├── config.py                # Env loading & settings validation
│   ├── gemini_client.py         # google-genai multimodal extraction + function calling
│   ├── validator.py             # Roll math, meal cap & RTE 3-day absence rules engine
│   ├── dispatcher.py            # Portal auto-fill payload, MDM SMS & CRC WhatsApp formatters
│   └── repository.py            # Supabase client (DB + Storage) with clean local dev fallback
├── frontend/                    # React + Vite + Tailwind CSS SPA
│   ├── src/
│   │   ├── components/
│   │   │   ├── GovPortalSimulator.jsx   # Realistic UDISE+/MDM form + live DOM auto-filler
│   │   │   ├── VoiceRecorder.jsx        # In-browser MediaRecorder capture
│   │   │   └── DispatchHub.jsx          # Portal Auto-Fill, SMS & WhatsApp cards
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Setup.jsx
│   │   │   ├── Capture.jsx
│   │   │   ├── Review.jsx
│   │   │   └── History.jsx
│   │   ├── lib/
│   │   │   ├── api.js
│   │   │   └── supabaseClient.js
│   │   └── App.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── samples/                     # Prepared demo assets (clean register, mismatch sample, voice clip)
├── docs/                        # Project documentation & specifications
│   ├── CLAUDE.md
│   ├── SRS doc.docx
│   ├── Implementation-doc.docx
│   └── SHIKSHA_SAHAYAK_V1_SPEC.md
├── supabase_schema.sql          # Ready-to-run SQL script for Supabase SQL Editor
├── Dockerfile                   # Multi-stage build (Node 20 frontend -> Python 3.12 FastAPI)
├── requirements.txt             # Backend Python dependencies
├── .env                         # Local secrets (git-ignored, never exposed)
├── .env.example                 # Safe environment variable template
└── .gitignore                   # Excludes venv/, .env, node_modules/, dist/, caches
```

### Environment Variables (`.env.example`)
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

---

## 11. Implementation Phases & Verification Plan

Following `docs/CLAUDE.md` (**Simplicity First, Surgical Changes, Goal-Driven Verification**):

1. **Phase 1 — Backend Core, Gemini Extraction & Rules Engine**
   - Install lean Python dependencies into existing `venv/` (`fastapi`, `uvicorn[standard]`, `python-multipart`, `google-genai`, `supabase`, `python-dotenv`, `pytest`, `httpx`).
   - Implement `gemini_client.py`, `validator.py`, `dispatcher.py`, `repository.py`, and `main.py`.
   - **Verify:** Automated unit tests for consistency rules, omnichannel formatters, and live Gemini multimodal extraction check.

2. **Phase 2 — Sample Demo Assets & Database Schema**
   - Generate `supabase_schema.sql` and realistic prepared demo samples in `samples/` (clean register image, deliberate mismatch register image, Hinglish multigrade scenario).
   - **Verify:** Run `/api/extract` and `/api/confirm` against the prepared samples and confirm accurate extraction + mismatch flag triggering.

3. **Phase 3 — Frontend SPA & Live Government Portal Auto-Filler**
   - Scaffold `frontend/` (React + Vite + Tailwind CSS).
   - Build Login, Profile Setup, Multimodal Capture (Photo + Mic + Text + Sample Quick-Load), Editable Review with Flags, Omnichannel Dispatch Hub (including `GovPortalSimulator` + Bookmarklet), and History.
   - **Verify:** Production build (`npm run build`) succeeds cleanly and full capture -> review -> confirm -> portal auto-fill flow works end-to-end.

4. **Phase 4 — Containerization & Cloud Run Deployment Readiness**
   - Add multi-stage `Dockerfile` serving FastAPI + compiled static SPA on `PORT=8080`.
   - **Verify:** Confirm FastAPI serves both `/api/*` and static frontend assets cleanly from a single process.

---

## 12. Hackathon Demo Success Checklist

- [ ] Teacher can sign in and configure class roll strength & UDISE code.
- [ ] **Register Photo Capture:** Extracts accurate date, class, present, absent, and MDM meal counts.
- [ ] **Colloquial Hinglish / Multigrade Voice Capture:** Extracts multi-class counts + absent student names & reasons in one pass.
- [ ] **Mismatch & Welfare Guardrails:** Deliberately inconsistent sample triggers a clear plain-language warning flag + 1-tap compliance note suggestion; repeat absentee triggers RTE 3-day alert.
- [ ] **Human Control:** Every field can be edited on the Review screen before confirming.
- [ ] **Aha! Moment — Zero Re-entry:** Clicking **"⚡ Auto-Fill Government Portal"** populates the entire mock UDISE+/MDM portal form instantly, alongside 1-tap **MDM SMS** and **CRC WhatsApp** outputs.
- [ ] **History & Cloud Readiness:** Confirmed report appears in History, and the app is ready for single-command deployment to **Google Cloud Run**.
