from pathlib import Path

import pytest
from pydantic import ValidationError

from app.config import settings
from app.face_schemas import (
    AttendanceRecordInput,
    AttendanceRecordOut,
    AttendanceSessionOut,
    BoundingBox,
    ConfirmFaceAttendanceRequest,
    EnrollResult,
    MatchedStudentDraft,
    ScanAttendanceResponse,
    StudentCreate,
    StudentOut,
    UnrecognizedFaceDraft,
)

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "supabase_v2_face_schema.sql"


def test_v2_schema_sql_tables_rls_and_privacy():
    sql = SCHEMA_PATH.read_text(encoding="utf-8").lower()

    assert "create extension if not exists vector;" in sql
    assert "vector(512)" in sql

    expected_tables = [
        "public.students",
        "public.student_face_embeddings",
        "public.attendance_sessions",
        "public.attendance_records",
    ]
    for table in expected_tables:
        assert f"create table if not exists {table}" in sql
        assert f"alter table {table} enable row level security;" in sql
        assert f"on {table}" in sql

    assert sql.count("auth.uid() = teacher_id") >= 8

    forbidden_terms = [
        "raw_input_path",
        "photo_path",
        "image_path",
        "photo_url",
        "image_url",
        "storage.buckets",
        "storage.objects",
    ]
    for term in forbidden_terms:
        assert term not in sql


def test_v2_config_defaults():
    assert settings.GEMINI_VISION_MODEL
    assert isinstance(settings.FACE_MATCH_THRESHOLD, float)
    assert 0.0 < settings.FACE_MATCH_THRESHOLD < 1.0
    assert settings.ARCFACE_MODEL_DIR.name == ".arcface_models"


def test_face_schemas_validation_and_roundtrip():
    student_in = StudentCreate(full_name="Aarav Verma", roll_no="12", class_name="Class 5")
    assert student_in.full_name == "Aarav Verma"

    student_out = StudentOut(
        id="stu-1",
        teacher_id="demo-priya",
        roll_no="12",
        full_name="Aarav Verma",
        class_name="Class 5",
        embedding_count=3,
        created_at="2026-12-29T08:00:00Z",
    )
    assert student_out.embedding_count == 3

    enroll = EnrollResult(
        student_id="stu-1",
        photos_processed=3,
        embeddings_saved=3,
        total_embeddings=3,
    )
    assert enroll.total_embeddings == 3

    box = BoundingBox(ymin=100, xmin=200, ymax=300, xmax=400)
    with pytest.raises(ValidationError):
        BoundingBox(ymin=-1, xmin=0, ymax=500, xmax=500)
    with pytest.raises(ValidationError):
        BoundingBox(ymin=0, xmin=0, ymax=1001, xmax=500)

    scan = ScanAttendanceResponse(
        class_name="Class 5",
        session_date="2026-12-29",
        threshold=0.42,
        faces_detected=2,
        total_enrolled=2,
        present_count=1,
        absent_count=1,
        unrecognized_count=1,
        students=[
            MatchedStudentDraft(
                student_id="stu-1",
                roll_no="12",
                full_name="Aarav Verma",
                status="present",
                match_confidence=0.81,
                box_2d=box,
            ),
            MatchedStudentDraft(
                student_id="stu-2",
                roll_no="13",
                full_name="Diya Patel",
                status="absent",
            ),
        ],
        unrecognized_faces=[
            UnrecognizedFaceDraft(
                face_index=1,
                box_2d=BoundingBox(ymin=120, xmin=520, ymax=310, xmax=710),
                best_similarity=0.28,
            )
        ],
    )
    assert scan.present_count == 1
    assert scan.unrecognized_faces[0].face_index == 1

    confirm_req = ConfirmFaceAttendanceRequest(
        class_name="Class 5",
        session_date="2026-12-29",
        unrecognized_count=1,
        notes="Confirmed after roll call",
        records=[
            AttendanceRecordInput(
                student_id="stu-1",
                status="present",
                match_confidence=0.81,
                manually_overridden=False,
            ),
            AttendanceRecordInput(
                student_id="stu-2",
                status="present",
                match_confidence=None,
                manually_overridden=True,
            ),
        ],
    )
    assert confirm_req.teacher_id == "demo-priya"

    session = AttendanceSessionOut(
        id="sess-1",
        teacher_id="demo-priya",
        class_name="Class 5",
        session_date="2026-12-29",
        total_enrolled=2,
        present_count=2,
        absent_count=0,
        unrecognized_count=1,
        notes="Confirmed after roll call",
        confirmed_at="2026-12-29T08:05:00Z",
        created_at="2026-12-29T08:05:00Z",
        records=[
            AttendanceRecordOut(
                id="rec-1",
                session_id="sess-1",
                student_id="stu-1",
                full_name="Aarav Verma",
                roll_no="12",
                status="present",
                match_confidence=0.81,
                manually_overridden=False,
            )
        ],
    )
    assert len(session.records) == 1
