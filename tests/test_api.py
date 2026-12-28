from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app, get_repo
from app.repository import ReportRepository
from app.schemas import ExtractedReport


def _make_client(tmp_path: Path) -> TestClient:
    test_repo = ReportRepository(local_data_dir=tmp_path)
    app.dependency_overrides[get_repo] = lambda: test_repo
    return TestClient(app)


def test_health_and_profile_lifecycle(tmp_path: Path):
    client = _make_client(tmp_path)
    try:
        health_res = client.get("/api/health")
        assert health_res.status_code == 200
        health_data = health_res.json()
        assert health_data["status"] == "ok"
        assert health_data["storage_mode"] == "local"

        prof_res = client.get("/api/profile", params={"teacher_id": "demo-priya"})
        assert prof_res.status_code == 200
        assert prof_res.json()["roll_strength"] == 40

        updated = prof_res.json()
        updated["roll_strength"] = 42
        updated["school_name"] = "GPS Rampur Block A"
        save_res = client.post("/api/profile", json=updated)
        assert save_res.status_code == 200
        assert save_res.json()["roll_strength"] == 42

        refetch = client.get("/api/profile", params={"teacher_id": "demo-priya"})
        assert refetch.json()["school_name"] == "GPS Rampur Block A"
    finally:
        app.dependency_overrides.clear()


def test_extract_rejects_empty_input(tmp_path: Path):
    client = _make_client(tmp_path)
    try:
        res = client.post("/api/extract", data={"teacher_id": "demo-priya", "text_input": "   "})
        assert res.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_extract_confirm_history_and_teacher_isolation(tmp_path: Path, monkeypatch):
    client = _make_client(tmp_path)
    try:
        def fake_extract(media_parts, text_input="", teacher_context=None):
            return ExtractedReport(
                report_date="2026-12-28",
                class_name="Class 5",
                total_present=36,
                total_absent=3,
                mid_day_meal_count=36,
                notes="1 student pending transfer",
            )

        monkeypatch.setattr("app.main.extract_report", fake_extract)

        # 1. Extract returns draft + ROLL_MISMATCH flag without writing to reports history
        extract_res = client.post(
            "/api/extract",
            data={"teacher_id": "demo-priya", "text_input": "36 present, 3 absent, 36 meals"},
        )
        assert extract_res.status_code == 200
        extract_data = extract_res.json()
        assert extract_data["input_type"] == "text"
        assert any(f["code"] == "ROLL_MISMATCH" for f in extract_data["flags"])

        # Human approval gate: history must still be empty before confirm
        empty_hist = client.get("/api/reports", params={"teacher_id": "demo-priya"})
        assert empty_hist.status_code == 200
        assert empty_hist.json() == []

        # 2. Teacher edits total_absent to 4 and confirms
        edited = extract_data["extracted"]
        edited["total_absent"] = 4

        confirm_res = client.post(
            "/api/confirm",
            json={
                "teacher_id": "demo-priya",
                "input_type": extract_data["input_type"],
                "extracted": edited,
                "flags": extract_data["flags"],
            },
        )
        assert confirm_res.status_code == 200
        confirm_data = confirm_res.json()
        assert confirm_data["status"] == "confirmed"
        assert confirm_data["report"]["flags"] == []
        assert confirm_data["dispatch"]["sms_body"] == "MDM 09240105402 2026-12-28 P36 A4 M36"

        # 3. Confirm a second report to verify newest-first order
        edited_second = dict(edited)
        edited_second["report_date"] = "2026-12-29"
        edited_second["total_present"] = 38
        edited_second["total_absent"] = 2
        edited_second["mid_day_meal_count"] = 38
        client.post(
            "/api/confirm",
            json={
                "teacher_id": "demo-priya",
                "input_type": "photo",
                "extracted": edited_second,
                "flags": [],
            },
        )

        hist_res = client.get("/api/reports", params={"teacher_id": "demo-priya"})
        assert hist_res.status_code == 200
        hist = hist_res.json()
        assert len(hist) == 2
        assert hist[0]["report_date"] == "2026-12-29"
        assert "dispatch" in hist[0]

        # 4. Strict teacher isolation
        other_hist = client.get("/api/reports", params={"teacher_id": "other-teacher"})
        assert other_hist.status_code == 200
        assert other_hist.json() == []
    finally:
        app.dependency_overrides.clear()


def test_supported_language_preferences_and_normalization(tmp_path: Path):
    client = _make_client(tmp_path)
    try:
        base = client.get("/api/profile", params={"teacher_id": "demo-priya"}).json()
        cases = [
            ("en", "en"),
            ("hi", "hi"),
            ("te", "te"),
            ("hinglish", "hinglish"),
            ("tenglish", "tenglish"),
            ("teluguenglish", "tenglish"),
            ("Telugu-English", "tenglish"),
            ("Hindi", "hi"),
            ("Telugu", "te"),
        ]
        for raw_lang, expected in cases:
            payload = dict(base, language_preference=raw_lang)
            res = client.post("/api/profile", json=payload)
            assert res.status_code == 200
            assert res.json()["language_preference"] == expected
    finally:
        app.dependency_overrides.clear()


def test_uuid_helper_routes_demo_ids_safely():
    from app.repository import _is_uuid

    assert _is_uuid("demo-priya") is False
    assert _is_uuid("teacher-local") is False
    assert _is_uuid("550e8400-e29b-41d4-a716-446655440000") is True


def test_client_config_exposes_only_public_supabase_fields(tmp_path: Path):
    client = _make_client(tmp_path)
    try:
        res = client.get("/api/client-config")
        assert res.status_code == 200
        body = res.json()
        assert set(body.keys()) == {"supabase_url", "supabase_anon_key"}
        assert "GEMINI_API_KEY" not in body
        assert "service_role" not in str(body).lower()
    finally:
        app.dependency_overrides.clear()
