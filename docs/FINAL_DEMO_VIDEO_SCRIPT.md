# Shiksha Sahayak (V1 + V2) — Final Demo Video Script (Under 2:30)

- **Voiceover Audio File:** [`docs/final_demo_voiceover_v1_v2.mp3`](final_demo_voiceover_v1_v2.mp3) (`en-IN-NeerjaExpressiveNeural`, **exact runtime: 2:16 / 135.88s**)
- **Target Total Runtime:** **2:16** *(strictly under 2:30)*
- **Speaking Pace:** Natural, crisp Indian English presentation pace (~145 words/min)
- **Features Covered:**
  - Cloud Auth (Supabase) & School/UDISE Setup + 5 Languages (`English`, `Hindi`, `Telugu`, `Hinglish`, `Tenglish`)
  - **V1 Paperwork OCR** with **False/Mismatch Test Image** (Roll Mismatch + Mid-Day Meal Overflow + 1-Tap Suggested Note)
  - Human-in-the-Loop Editable Review Gate
  - **Zero-Re-entry Omnichannel Dispatch:** 1-Click Government Portal Auto-Filler (14 UDISE+/PM-POSHAN fields), MDM Toll-Free SMS (`15544`), CRC WhatsApp Bulletin
  - Multilingual Telugu-English Register OCR + History & RTE 3-Day Absence Guardrail
  - **V2 Privacy-First Face Attendance:** Roster & 4-Photo Enrollment (`Gemini Vision` + `ArcFace 512-d` in `pgvector`, **zero photos retained**)
  - **V2 Classroom Scans with 3 Test Cases:** All Present (`3/3`), Missing Student (`2/3` Present + `1` Auto-Absent), and **False/Unenrolled Person Test Image** (`Unrecognized` flag — never force-matched!) + Manual Override + Past Sessions History

---

## Pre-Recording Setup (Do Once Before Pressing `Win + Shift + R`)

1. Start the server:
   ```powershell
   .\venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8080
   ```
2. Open **http://127.0.0.1:8080** in a clean browser window (100% zoom, bookmarks bar hidden).
3. Have these **5 test files** ready in File Explorer so picking them takes 1 second each:
   - **False/Mismatch Paperwork:** `samples/candid_2_rough_notebook_mismatch.png`
   - **Telugu-English Paperwork:** `samples/candid_4_telugu_mpps_register.png`
   - **V2 All-Present Group Photo:** `samples/test/classroom_group.png`
   - **V2 Partial-Absent Group Photo:** `samples/test/classroom_ananya_rohan.png`
   - **V2 False/Unenrolled Person Photo:** `samples/test/classroom_unrecognized_student.png` *(person NOT enrolled in the class)*
4. Pre-enroll **Aarav**, **Ananya**, and **Rohan** (`4/4` photos each from `samples/students_enrol/`) in **Class 5** before recording so your roster is ready to scan live.

---

## Scene-by-Scene Visual & Speaking Script (`2:16` Exact MP3 Timing)

### Scene 1 — Problem Hook & Login (`0:00 – 0:17` | 16.5s)
- **On Screen:** Show **Login** screen → click **Teacher Sign In** (or **"Continue as Teacher Priya (Demo)"**) → land on **Capture** screen showing `GPS Rampur • UDISE 09240105402 • Roll Strength: 40` and `English • हिन्दी • తెలుగు • Hinglish • Tenglish`.
- **Spoken in MP3 (`0.10s – 16.53s`):**
  > *"Indian government school teachers lose up to thirty percent of their workday retyping paper registers into government portals, meal SMS gateways, and WhatsApp groups. Meet Shiksha Sahayak — an AI compliance copilot powered by Gemini 4 Helium."*

---

### Scene 2 — V1 Paperwork OCR + False/Mismatch Test Image (`0:17 – 0:42` | 25.1s)
- **On Screen:**
  1. Under **Attendance Register Photo**, upload **`samples/candid_2_rough_notebook_mismatch.png`** (rough handwritten notebook with `36 Present`, `3 Absent`, crossed-out `MDM = 37`, and `1 student transferred`).
  2. Click **"Extract & Check Report"**.
  3. On **Review**, pause 3 seconds on the **red Meal Cap Error** (`37 > 36`) and **amber Roll Strength Warning** (`36 + 3 = 39 != 40`).
  4. Click **"Use Suggested Note"**, edit **Mid-Day Meals Served** from `37` to `36`, and click **"Confirm & Prepare Official Dispatch"**.
- **Spoken in MP3 (`16.53s – 41.59s`):**
  > *"First, let us test a flawed handwritten notebook with a crossed-out meal count and a missing student. Gemini 4 Helium extracts the exact numbers via structured function calling. Our rules engine immediately flags both the meal overflow and roll strength mismatch, offering a one-tap compliance note. Nothing auto-submits: the teacher fixes the meal count to thirty-six and confirms."*

---

### Scene 3 — Zero-Re-entry Portal Auto-Fill, SMS, WhatsApp & Telugu (`0:42 – 1:11` | 29.0s)
- **On Screen:**
  1. On **Dispatch Hub**, click **"⚡ Auto-Fill Government Portal"** → watch all 14 UDISE+ & PM-POSHAN portal fields highlight green in 0.4s.
  2. Scroll briefly past **MDM Toll-Free SMS (`15544`)** and **CRC WhatsApp Summary**.
  3. Click **Capture**, briefly show the **Voice Recorder** 5-language prompt chips and upload **`samples/candid_4_telugu_mpps_register.png`** (showing handwritten Telugu `జ్వరం` normalized to English `Fever`), then click **History**.
- **Spoken in MP3 (`41.59s – 70.57s`):**
  > *"Because government portals lack public APIs, Shiksha Sahayak solves the last mile in the browser. One click auto-fills all fourteen UDISE Plus and PM-POSHAN fields without storing portal passwords, alongside ready-to-send 15544 meal SMS and Cluster WhatsApp reports. It also reads live voice and handwritten Telugu, Hindi, Hinglish, and Tenglish registers, archiving everything with three-day Right to Education absence alerts."*

---

### Scene 4 — V2 Face Attendance: Privacy-First Roster Enrollment (`1:11 – 1:32` | 21.1s)
- **On Screen:**
  1. Click the **`Face Attendance`** tab in the top navigation bar → open **Class Roster & Photos**.
  2. Point briefly at the privacy banner (*"zero student photos are ever stored"*) and the 3 enrolled students (`Aarav`, `Ananya`, `Rohan`, each `4/4` enrolled in `Class 5`).
- **Spoken in MP3 (`70.57s – 91.70s`):**
  > *"Version Two adds privacy-first Face Recognition Attendance. Teachers upload three to four photos per student. Gemini Vision locates each face in memory, ArcFace stores a 512-dimensional vector in Supabase pgvector, and the raw photo is deleted immediately — zero student images are retained."*

---

### Scene 5 — V2 Classroom Scan: True Match, Absent Detection & False Test Image (`1:32 – 2:08` | 36.1s)
- **On Screen:**
  1. Open **Scan Class** → show the **Live Camera** option, then upload **`samples/test/classroom_group.png`** (3 students) → click **"Scan Classroom Faces"** → show **3 green bounding boxes** (`Aarav`, `Ananya`, `Rohan` all `Present`).
  2. Click **Scan Different Photo** → upload **`samples/test/classroom_ananya_rohan.png`** (only 2 students) → show **Ananya & Rohan `Present`**, and **Aarav automatically marked `Absent`**.
  3. **False / Unenrolled Person Test:** Click **Scan Different Photo** → upload **`samples/test/classroom_unrecognized_student.png`** (an unenrolled person NOT in the Class 5 roster) → pause clearly on the **amber `"Unrecognized Face"` bounding box & alert banner** (zero false-positive matches!).
  4. Toggle one student status manually (showing the 1-tap override), click **"Confirm & Save Attendance"**, and open **Past Sessions** showing clean Present/Absent counts with **zero stored photos**.
- **Spoken in MP3 (`91.70s – 127.79s`):**
  > *"Let us scan three real test cases. First, all three enrolled students — Gemini detects every face and ArcFace matches Aarav, Ananya, and Rohan accurately. Second, when Aarav is missing, Ananya and Rohan are marked present while Aarav defaults to absent. Third, our false-positive test: uploading an unenrolled stranger. Below threshold, Shiksha Sahayak flags the face as Unrecognized and never force-matches. Teachers can override any row, confirm, and save records only — never the photo."*

---

### Scene 6 — Closing (`2:08 – 2:16` | 8.1s)
- **On Screen:** Show the **Past Sessions** table (or briefly flash the Supabase `student_face_embeddings` SQL output showing `512` dimensions and zero photo columns) → end on the **Shiksha Sahayak** header.
- **Spoken in MP3 (`127.79s – 135.88s`):**
  > *"Shiksha Sahayak: Capture once, verify with AI, dispatch everywhere — giving teachers back time to teach."*

---

## Quick Timing & Quality Checklist Before Uploading to YouTube

| Check | Target |
| :--- | :--- |
| **Total Video Length** | **≤ 2:30** (exact voiceover: **2:16**) |
| **False Paperwork Guardrail Shown?** | Yes — `candid_2_rough_notebook_mismatch.png` triggers `Meal Overflow` + `Roll Mismatch` |
| **False Face Recognition Test Shown?** | Yes — `classroom_unrecognized_student.png` triggers `Unrecognized Face` (no forced match) |
| **Auto-Absent Detection Shown?** | Yes — `classroom_ananya_rohan.png` marks `Aarav` automatically `Absent` |
| **Zero-Photo Privacy Stated & Proven?** | Yes — raw photos discarded in RAM; History & Supabase hold vectors/records only |
| **YouTube Visibility** | **Unlisted** or **Public** *(verify playback in an Incognito browser window)* |

---

## Prompt for Claude (Automated Video Editing & Audio Sync)

Paste the prompt below directly into Claude along with your raw screen-recording `.mp4` path and `docs/final_demo_voiceover_v1_v2.mp3`:

```text
You are an expert video editor automating a crisp 1080p hackathon demo video for my project "Shiksha Sahayak" (Gemini 4 Sprints Hackathon) using FFmpeg / Python.

Inputs:
- Raw screen recording video: "<PATH_TO_YOUR_RAW_SCREEN_RECORDING.mp4>"
- Studio voiceover audio (exact duration 2:16 / 135.88s): "docs/final_demo_voiceover_v1_v2.mp3"

Exact Voiceover Scene Timestamps (do NOT truncate or cut the voiceover):
- Scene 1 (00:00.0 – 00:16.5): Problem hook & Login -> Capture screen
- Scene 2 (00:16.5 – 00:41.6): V1 Paperwork OCR false/mismatch test (candid_2_rough_notebook_mismatch.png -> red Meal Cap Error + amber Roll Mismatch -> Use Suggested Note -> edit 37 to 36 -> Confirm)
- Scene 3 (00:41.6 – 01:10.6): Zero-re-entry Dispatch Hub (1-click Auto-Fill Government Portal 14 fields -> MDM SMS 15544 -> CRC WhatsApp -> Telugu/Voice support -> History & RTE alert)
- Scene 4 (01:10.6 – 01:31.7): V2 Face Attendance Roster & 4-photo enrollment (zero stored photos banner, 512-d pgvector)
- Scene 5 (01:31.7 – 02:07.8): V2 Classroom Scan 3 cases: (a) 3/3 all present match, (b) Aarav absent (2/3), (c) False/unenrolled person test showing "Unrecognized Face" alert + manual override + Past Sessions
- Scene 6 (02:07.8 – 02:15.9): Closing summary on Past Sessions / Shiksha Sahayak header

Your Video Editing Tasks:
1. Inspect the raw screen recording duration, resolution, FPS, and detect any long static loading/waiting segments (e.g., Gemini API spinners or file-picker pauses > 1.5s) using scene/frame-diff analysis.
2. Trim dead file-picker pauses and speed up long AI spinner waits (2.0x–2.5x) while keeping UI interactions at 1.0x so every visual action aligns tightly with the 6 voiceover timestamps above (total final runtime = 136 seconds, strictly under 2:30).
3. Strip any noisy raw screen-recording microphone track, normalize `docs/final_demo_voiceover_v1_v2.mp3` loudness (`loudnorm=-16 LUFS`), and mux cleanly with the edited video.
4. Add clean, unobtrusive bottom-left or top-right lower-third pill captions only for key highlights (e.g. "FALSE TEST 1: Paperwork Mismatch Guardrail", "ZERO RE-ENTRY: 14-Field Auto-Fill", "FALSE TEST 2: Unenrolled Stranger -> Unrecognized", "ZERO PHOTOS RETAINED: 512-d Vectors Only").
5. Export a sharp, YouTube-ready 1080p 30fps MP4 (`libx264`, `-crf 18`, `-pix_fmt yuv420p`, `aac 192k`, `-movflags +faststart`) as `Shiksha_Sahayak_Final_Demo.mp4`, then verify its final duration (< 150s), audio sync, and extract 6 preview frames so I can visually inspect each scene.
```
