# Shiksha Sahayak

Shiksha Sahayak is a prototype for daily attendance and Mid-Day Meal (MDM) reporting in Indian government schools. A teacher can upload a handwritten register photo, record a voice note, or type a short update in Hinglish. The app extracts the figures, checks them against the configured enrolment, and presents an editable draft. The teacher confirms it once and can reuse the same figures in a portal form, an SMS draft, and a WhatsApp summary.

The app also has a separate photo-based attendance workflow. It proposes matches against an enrolled student roster and lets the teacher correct attendance before saving the session.

## From classroom update to daily report

```mermaid
flowchart TD
    PHOTO["Register photo"] --> EXTRACT["Extract a structured report"]
    VOICE["Voice note"] --> EXTRACT
    TEXT["Typed update"] --> EXTRACT
    EXTRACT --> CHECK["Check counts against profile and recent reports"]
    CHECK --> REVIEW["Teacher reviews figures and edits the draft"]
    REVIEW --> CONFIRM["Teacher confirms the report"]
    CONFIRM --> RECHECK["Server rechecks the edited figures"]
    RECHECK --> SAVE["Save the confirmed report"]
    SAVE --> PORTAL["Portal simulator or browser auto-fill"]
    SAVE --> SMS["Mid-Day Meal SMS draft"]
    SAVE --> WHATSAPP["WhatsApp summary"]
```

1. **Capture.** Add a register photo, a voice note, a typed update, or a combination of these. FastAPI sends the input and teacher profile context to Gemini in one extraction call. Gemini returns structured fields through the `record_daily_report` function, including the report date, attendance and meal totals, any class breakdown, and named absences when available.
2. **Check.** Python rules compare the extracted numbers with the teacher's configured roll strength and flag discrepancies. The extraction endpoint returns the draft and flags to the review screen.
3. **Review and confirm.** The teacher compares the draft with the source, edits the fields, and confirms. The backend runs the rules again on the edited values, stores the report with its final flags, and builds the three reporting formats. Report history shows saved reports and their outputs.

### What the checks look for

| Check | What the teacher sees |
| --- | --- |
| Nonnegative counts | An error if present, absent, or meal counts are below zero. |
| Meal count | An error if meals served exceed students present. |
| Roll strength | A warning if present plus absent differs from the configured enrolment. An editable note can explain a discrepancy, such as a pending transfer. |
| Gender and class totals | A warning when a supplied boys/girls split or multigrade breakdown differs from the overall totals. |
| Repeated absence | A welfare prompt when the same student is named absent in the current report and the two most recent distinct report dates checked. |

Flags help the teacher review the report. Confirmation records the final flags alongside the saved figures, so the teacher should resolve errors before confirming.

### What the teacher can do with a confirmed report

| Output | How it works |
| --- | --- |
| Portal form | Try auto-fill in the built-in simulator. The browser bookmarklet can also fill fields whose IDs, names, or placeholders match its rules. The teacher checks the filled fields and submits manually. |
| Mid-Day Meal SMS | Copy a message containing the UDISE school code, date, present count, absent count, and meal count, or open it in the device's SMS composer. |
| WhatsApp summary | Copy or open a formatted school and class summary with attendance, meal totals, and any remarks. The teacher chooses the recipient and sends it. |

The portal simulator demonstrates the workflow. Compatibility with a live government portal depends on its form fields and browser behavior.

## How photo-based attendance works

```mermaid
flowchart TD
    ENROL["Add students and enrol reference photos"] --> EMBED["Store ArcFace reference embeddings"]
    PHOTO["Upload a classroom photo"] --> DETECT["Gemini locates faces in the image"]
    DETECT --> CROP["Crop faces and compute ArcFace embeddings"]
    EMBED --> MATCH["Compare against the enrolled class roster"]
    CROP --> MATCH
    MATCH --> REVIEW["Teacher checks suggested matches and unrecognised faces"]
    REVIEW --> SAVE["Confirm and save the attendance session"]
```

Gemini provides face coordinates. ArcFace converts each crop into a numerical embedding, and the backend compares it with the enrolled reference embeddings using cosine similarity. Each face can match at most one student, and each student can match at most one face. The scan leaves faces below the configured threshold and unmatched faces unrecognised for teacher review. Confirmed photo sessions have their own history in the Face Attendance area. The backend loads the ArcFace weights on first use and may need to download them.

## System architecture

```mermaid
flowchart LR
    UI["React and Vite frontend"] --> API["FastAPI API"]
    API --> EXTRACT["Daily report extraction"]
    API --> FACE["Photo-based attendance"]
    EXTRACT --> GEMINI["Gemini API"]
    FACE --> GEMINI
    FACE --> ARCFACE["ArcFace via ONNX Runtime"]
    EXTRACT --> RULES["Validation and reporting formats"]
    RULES --> REPO["Repository layer"]
    FACE --> REPO
    REPO --> LOCAL["Local files"]
    REPO --> DB["Supabase PostgreSQL and Storage"]
```

| Layer | What it handles |
| --- | --- |
| React, Vite, and Tailwind CSS | Capture, review, dispatch tools, teacher setup, report history, and face attendance. |
| FastAPI and Pydantic | Upload handling, request schemas, validation, and confirmation endpoints. Open `/docs` for the interactive API reference. |
| Gemini and ArcFace | Gemini extracts report fields and detects face coordinates in separate workflows. ArcFace generates face embeddings for matching. |
| Local files or Supabase | Stores teacher profiles, reports, and face-attendance records. The daily report workflow can link saved reports to uploaded photo or audio evidence. |
| Docker and Cloud Run | The multi-stage image builds the frontend and serves it with the API in one container. The default container port is `8080`. |

Use the included demo records and other synthetic inputs when exploring the prototype. Report extraction sends the supplied text, photos, or audio to Gemini. Face detection sends photos to Gemini, and the attendance workflow stores reference embeddings.

## Get started on Windows

Install Git, Python 3.12, and Node.js 20 with npm. You also need a Gemini API key and access to a Gemini model that supports the input types and function calling used here.

### 1. Clone the repository and install backend dependencies

```powershell
git clone https://github.com/YashwanthDhadi/Shiksha-Sahayak.git
cd Shiksha-Sahayak
py -3.12 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `.env` and set `GEMINI_API_KEY` and `GEMINI_MODEL` for your Gemini project. When trying face attendance, set `GEMINI_VISION_MODEL` to an image-capable model available to your project, or leave it blank to inherit `GEMINI_MODEL`. Keep the Supabase values blank for local demo mode. The app stores local data under `app/.local_data/`.

### 2. Start the backend and frontend

From the repository root, start FastAPI in the first terminal.

```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

From the repository root in a second terminal, start Vite.

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` and choose **Continue as Teacher Priya (Demo)**. Vite forwards API requests to port `8000`. Check `http://localhost:8000/api/health` for the configured model and storage mode. The health endpoint reports configuration presence. Try a sample extraction to verify your model and API key work together.

### 3. Try a sample report

| Sample | What to look for |
| --- | --- |
| [Clean register photo](samples/register_clean.png) | The register shows 40 enrolled, 38 present, 2 absent, and 38 meals. Review the extracted figures and open the dispatch options. |
| [Register photo with mismatches](samples/register_mismatch.png) | 36 present plus 3 absent falls short of the roll strength of 40. A meal count of 37 also exceeds the present count of 36. |
| [Structured demo scenarios](samples/demo_scenarios.json) | Includes a Hinglish report covering two classes and a repeated-absence case with report history. |

See the [sample guide](samples/README.md) for the inputs and expected flags.

### Optional Supabase setup

1. Run [`supabase_schema.sql`](supabase_schema.sql) in the Supabase SQL Editor for teacher profiles and daily reports. Follow the instructions in that file to create the private `uploads` bucket and configure its policies.
2. Run [`supabase_v2_face_schema.sql`](supabase_v2_face_schema.sql) if you want to store face-attendance data in Supabase. It adds the student roster, embeddings, attendance sessions, and attendance records.
3. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the backend `.env` and restart FastAPI. Keep the service role key on the server. The browser gets the public URL and anon key through `/api/client-config`.

## Tests and container preview

Run the Python tests from the repository root.

```powershell
.\venv\Scripts\python.exe -m pytest -v
```

With Docker running, build and start the same single-container layout used for Cloud Run. It serves the compiled frontend and API at `http://localhost:8080`.

```powershell
docker build -t shiksha-sahayak .
docker run --rm --env-file .env -p 8080:8080 shiksha-sahayak
```

Local-mode data written inside this preview container is removed when the container exits.

## Repository map

| Path | Purpose |
| --- | --- |
| [`app/main.py`](app/main.py) | API entry point, report extraction, confirmation, and history. |
| [`app/gemini_client.py`](app/gemini_client.py) | Multimodal prompt, function schema, and extraction response parsing. |
| [`app/validator.py`](app/validator.py) | Attendance, meal, breakdown, and repeated-absence checks. |
| [`app/dispatcher.py`](app/dispatcher.py) | Portal form data, SMS and WhatsApp drafts, and bookmarklet generation. |
| [`app/face_routes.py`](app/face_routes.py) | Student roster, face enrolment, scanning, confirmation, and session history. |
| [`frontend/`](frontend/) | React screens, API calls, and browser workflows. |
| [`tests/`](tests/) | Python checks for project behavior and sample fixtures. |
| [`Dockerfile`](Dockerfile) | Frontend build and FastAPI container. |
| [`docs/SHIKSHA_SAHAYAK_V1_SPEC.md`](docs/SHIKSHA_SAHAYAK_V1_SPEC.md) | Original design and technical specification for the daily reporting workflow. |
