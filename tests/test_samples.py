import json
from pathlib import Path
import struct

from app.schemas import ExtractedReport, TeacherProfile
from app.validator import validate_report

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "supabase_schema.sql"
SAMPLES_DIR = ROOT_DIR / "samples"
SCENARIOS_PATH = SAMPLES_DIR / "demo_scenarios.json"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def _read_png_dimensions(path: Path) -> tuple[int, int]:
    raw = path.read_bytes()
    assert raw[:8] == PNG_SIGNATURE, f"{path.name} is missing the valid PNG signature"
    # IHDR chunk always begins immediately after the 8-byte PNG signature:
    # 4 bytes length, 4 bytes chunk type ('IHDR'), 4 bytes width, 4 bytes height
    chunk_type = raw[12:16]
    assert chunk_type == b"IHDR", f"{path.name} is missing the IHDR chunk"
    width, height = struct.unpack(">II", raw[16:24])
    return width, height


def test_supabase_schema_tables_and_rls() -> None:
    assert SCHEMA_PATH.is_file(), "supabase_schema.sql must exist at repository root"
    sql = SCHEMA_PATH.read_text(encoding="utf-8")
    sql_lower = sql.lower()

    # Core tables and required columns
    assert "create table if not exists public.teachers" in sql_lower
    assert "create table if not exists public.reports" in sql_lower
    assert "school_udise_code" in sql_lower
    assert "mdm_toll_free_number" in sql_lower

    # Row-Level Security enabled and policies defined for both tables
    assert "alter table public.teachers enable row level security" in sql_lower
    assert "alter table public.reports enable row level security" in sql_lower
    assert 'create policy "teachers manage own profile"' in sql_lower
    assert 'create policy "teachers manage own reports"' in sql_lower

    # Private uploads storage bucket policy documentation
    assert "uploads" in sql_lower
    assert "storage.objects" in sql_lower


def test_sample_register_pngs_valid_and_nontrivial() -> None:
    for filename in ("register_clean.png", "register_mismatch.png"):
        png_path = SAMPLES_DIR / filename
        assert png_path.is_file(), f"Missing sample register image: {png_path}"
        assert png_path.stat().st_size > 5_000, f"{filename} appears unexpectedly small"
        width, height = _read_png_dimensions(png_path)
        assert width >= 600, f"{filename} width too small for OCR: {width}"
        assert height >= 400, f"{filename} height too small for OCR: {height}"


def test_demo_scenarios_catalog_valid_and_schema_compatible() -> None:
    assert SCENARIOS_PATH.is_file(), "samples/demo_scenarios.json must exist"
    data = json.loads(SCENARIOS_PATH.read_text(encoding="utf-8"))

    assert "scenarios" in data and isinstance(data["scenarios"], list)
    assert len(data["scenarios"]) == 4

    scenario_ids = {item["id"] for item in data["scenarios"]}
    assert scenario_ids == {
        "clean_register",
        "register_mismatch",
        "hinglish_multigrade",
        "rte_consecutive_absence",
    }

    for item in data["scenarios"]:
        teacher = TeacherProfile(**item["teacher_profile"])
        extracted = ExtractedReport(**item["extracted"])
        recent_reports = item.get("recent_reports") or []

        flags = validate_report(extracted, teacher, recent_reports)
        actual_codes = {flag.code for flag in flags}
        expected_codes = set(item["expected_flag_codes"])
        assert actual_codes == expected_codes, (
            f"Scenario '{item['id']}' expected flags {expected_codes}, got {actual_codes}"
        )


def test_mismatch_scenario_triggers_roll_and_meal_flags() -> None:
    data = json.loads(SCENARIOS_PATH.read_text(encoding="utf-8"))
    mismatch = next(s for s in data["scenarios"] if s["id"] == "register_mismatch")

    teacher = TeacherProfile(**mismatch["teacher_profile"])
    extracted = ExtractedReport(**mismatch["extracted"])
    flags = validate_report(extracted, teacher, mismatch.get("recent_reports") or [])
    flag_map = {f.code: f for f in flags}

    assert "ROLL_MISMATCH" in flag_map
    assert flag_map["ROLL_MISMATCH"].severity == "warning"
    assert flag_map["ROLL_MISMATCH"].suggested_note

    assert "MEAL_EXCEEDS_PRESENT" in flag_map
    assert flag_map["MEAL_EXCEEDS_PRESENT"].severity == "error"
