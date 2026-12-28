# Shiksha Sahayak — Prepared Demo Samples

This directory contains ready-to-use demo assets for testing and live-judging **Shiksha Sahayak** across photo OCR, Hinglish multigrade capture, arithmetic/meal guardrails, and Right to Education (RTE) welfare alerts.

## Sample Assets

| Asset / Scenario | Input Type | Key Values | Expected Validation Flags |
| :--- | :--- | :--- | :--- |
| **`register_clean.png`** (`clean_register`) | Photo | GPS Rampur, Class 4 & 5, `2026-12-28`, Enrolled: `40`, Present: `38` (Boys: `20`, Girls: `18`), Absent: `2` (Ramesh, Sunita — Fever), Mid-Day Meals: `38` | None (clean report ready for immediate confirmation & omnichannel dispatch) |
| **`register_mismatch.png`** (`register_mismatch`) | Photo | GPS Rampur, Class 5, `2026-12-28`, Enrolled: `40`, Present: `36` (Boys: `19`, Girls: `17`), Absent: `3` (`36 + 3 = 39 != 40`), Mid-Day Meals: `37` (`37 > 36`), Note: `"1 student transferred"` | `ROLL_MISMATCH` (`warning`, with 1-tap suggested justification note) and `MEAL_EXCEEDS_PRESENT` (`error`) |
| **`hinglish_multigrade`** (in `demo_scenarios.json`) | Voice / Text | Colloquial Hinglish update covering Class 4 (`18P / 2A / 18 MDM`) + Class 5 (`19P / 1A / 19 MDM`), Total `37P / 3A / 37 MDM`, absentees Ramesh (Fever), Sunita, Ajay | None (demonstrates single-pass multigrade & vernacular extraction) |
| **`rte_consecutive_absence`** (in `demo_scenarios.json`) | Text + Recent History | GPS Rampur, Class 4 & 5, `2026-12-28`, `38P / 2A / 38 MDM`, with **Ramesh Kumar** also absent in the 2 prior confirmed reports (`2026-12-26`, `2026-12-27`) | `RTE_CONSECUTIVE_ABSENCE` (`welfare` alert recommending guardian / home follow-up) |

## Using the Samples

1. **Photo OCR Demo (`POST /api/extract`):** Upload `samples/register_clean.png` or `samples/register_mismatch.png` in the Capture screen (or via `curl` / FastAPI docs at `/docs`) using teacher profile `demo-priya` (roll strength `40`).
2. **Structured Scenarios (`samples/demo_scenarios.json`):** Contains full `ExtractedReport`, `TeacherProfile`, `recent_reports`, and `expected_flag_codes` payloads matching `app/schemas.py` for automated verification and one-click UI walkthroughs.
3. **Automated Verification:** Run:
   ```powershell
   & ".\venv\Scripts\python.exe" -m pytest tests/test_samples.py -v
   ```
