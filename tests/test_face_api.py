from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.face_repository import FaceRepository
from app.face_routes import get_face_repo
from app.face_schemas import BoundingBox
from app.main import app


def _make_client(tmp_path: Path) -> TestClient:
    test_repo = FaceRepository(local_data_dir=tmp_path)
    app.dependency_overrides[get_face_repo] = lambda: test_repo
    return TestClient(app)


def _make_png_bytes(width: int = 200, height: int = 200, color: tuple[int, int, int] = (240, 220, 200)) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color=color).save(buf, format="PNG")
    return buf.getvalue()


def _unit_vec(index: int, dim: int = 512) -> list[float]:
    vec = [0.0] * dim
    vec[index] = 1.0
    return vec


def _assert_zero_photos_persisted(root: Path) -> None:
    image_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif"}
    for path in root.rglob("*"):
        assert path.name != "uploads", f"Forbidden uploads dir created: {path}"
        if path.is_file():
            assert path.suffix.lower() not in image_exts, f"Image file persisted: {path}"
            raw = path.read_bytes()
            assert b"\x89PNG\r\n\x1a\n" not in raw, f"PNG bytes persisted in {path}"
            assert b"\xff\xd8\xff" not in raw, f"JPEG bytes persisted in {path}"


def test_student_crud_and_class_scoping(tmp_path: Path):
    client = _make_client(tmp_path)
    try:
        res1 = client.post(
            "/api/v2/students",
            json={
                "teacher_id": "demo-priya",
                "full_name": "Aarav Kumar",
                "roll_no": "01",
                "class_name": "Class 4",
            },
        )
        assert res1.status_code == 200
        s1 = res1.json()
        assert s1["full_name"] == "Aarav Kumar"
        assert s1["class_name"] == "Class 4"
        assert s1["embedding_count"] == 0

        res2 = client.post(
            "/api/v2/students",
            params={"teacher_id": "demo-priya"},
            json={
                "full_name": "Kabir Verma",
                "roll_no": "02",
                "class_name": "Class 5",
            },
        )
        assert res2.status_code == 200
        s2 = res2.json()

        all_students = client.get("/api/v2/students", params={"teacher_id": "demo-priya"})
        assert all_students.status_code == 200
        assert len(all_students.json()) == 2

        c4_students = client.get(
            "/api/v2/students",
            params={"teacher_id": "demo-priya", "class_name": "Class 4"},
        )
        assert c4_students.status_code == 200
        assert [s["id"] for s in c4_students.json()] == [s1["id"]]

        # Teacher isolation on delete
        wrong_del = client.delete(
            f"/api/v2/students/{s2['id']}",
            params={"teacher_id": "other-teacher"},
        )
        assert wrong_del.status_code == 404

        ok_del = client.delete(
            f"/api/v2/students/{s2['id']}",
            params={"teacher_id": "demo-priya"},
        )
        assert ok_del.status_code == 200
        assert ok_del.json() == {"status": "deleted"}

        after_del = client.get("/api/v2/students", params={"teacher_id": "demo-priya"})
        assert [s["id"] for s in after_del.json()] == [s1["id"]]
    finally:
        app.dependency_overrides.clear()


def test_enroll_rejects_zero_and_multi_face_photos(tmp_path: Path, monkeypatch):
    client = _make_client(tmp_path)
    try:
        student = client.post(
            "/api/v2/students",
            json={
                "teacher_id": "demo-priya",
                "full_name": "Diya Sharma",
                "roll_no": "03",
                "class_name": "Class 4",
            },
        ).json()

        png_bytes = _make_png_bytes()

        # 0 faces detected -> 400
        monkeypatch.setattr(
            "app.face_detector._call_gemini_detect_faces",
            lambda raw, mime: [],
        )
        res_zero = client.post(
            f"/api/v2/students/{student['id']}/enroll",
            data={"teacher_id": "demo-priya"},
            files=[("files", ("solo.png", png_bytes, "image/png"))],
        )
        assert res_zero.status_code == 400
        assert "No clear face" in res_zero.json()["detail"]

        # 2 faces detected -> 400
        monkeypatch.setattr(
            "app.face_detector._call_gemini_detect_faces",
            lambda raw, mime: [
                BoundingBox(ymin=100, xmin=100, ymax=300, xmax=300),
                BoundingBox(ymin=100, xmin=400, ymax=300, xmax=600),
            ],
        )
        res_multi = client.post(
            f"/api/v2/students/{student['id']}/enroll",
            data={"teacher_id": "demo-priya"},
            files=[("files", ("group.png", png_bytes, "image/png"))],
        )
        assert res_multi.status_code == 400
        assert "2 faces" in res_multi.json()["detail"]

        # >4 photos -> 400
        res_too_many = client.post(
            f"/api/v2/students/{student['id']}/enroll",
            data={"teacher_id": "demo-priya"},
            files=[("files", (f"p{i}.png", png_bytes, "image/png")) for i in range(5)],
        )
        assert res_too_many.status_code == 400

        # Valid 2 solo photos -> 200
        monkeypatch.setattr(
            "app.face_detector._call_gemini_detect_faces",
            lambda raw, mime: [BoundingBox(ymin=150, xmin=150, ymax=450, xmax=450)],
        )
        monkeypatch.setattr(
            "app.face_routes.embed_face_crop",
            lambda crop: _unit_vec(1),
        )
        res_ok = client.post(
            f"/api/v2/students/{student['id']}/enroll",
            data={"teacher_id": "demo-priya"},
            files=[
                ("files", ("p1.png", png_bytes, "image/png")),
                ("files", ("p2.png", png_bytes, "image/png")),
            ],
        )
        assert res_ok.status_code == 200
        assert res_ok.json() == {
            "student_id": student["id"],
            "photos_processed": 2,
            "embeddings_saved": 2,
            "total_embeddings": 2,
        }

        _assert_zero_photos_persisted(tmp_path)
    finally:
        app.dependency_overrides.clear()


def test_scan_human_gate_class_scoping_and_confirm_flow(tmp_path: Path, monkeypatch):
    client = _make_client(tmp_path)
    try:
        aarav = client.post(
            "/api/v2/students",
            json={
                "teacher_id": "demo-priya",
                "full_name": "Aarav",
                "roll_no": "01",
                "class_name": "Class 4",
            },
        ).json()
        diya = client.post(
            "/api/v2/students",
            json={
                "teacher_id": "demo-priya",
                "full_name": "Diya",
                "roll_no": "02",
                "class_name": "Class 4",
            },
        ).json()
        kabir_c5 = client.post(
            "/api/v2/students",
            json={
                "teacher_id": "demo-priya",
                "full_name": "Kabir",
                "roll_no": "01",
                "class_name": "Class 5",
            },
        ).json()

        png_bytes = _make_png_bytes(400, 300)

        # Enroll Aarav with vec 0, Diya with vec 1, Kabir (Class 5) with vec 2
        monkeypatch.setattr(
            "app.face_detector._call_gemini_detect_faces",
            lambda raw, mime: [BoundingBox(ymin=100, xmin=100, ymax=500, xmax=500)],
        )
        for student_id, vec_idx in [(aarav["id"], 0), (diya["id"], 1), (kabir_c5["id"], 2)]:
            monkeypatch.setattr(
                "app.face_routes.embed_face_crop",
                lambda crop, idx=vec_idx: _unit_vec(idx),
            )
            r = client.post(
                f"/api/v2/students/{student_id}/enroll",
                data={"teacher_id": "demo-priya"},
                files=[("files", ("face.png", png_bytes, "image/png"))],
            )
            assert r.status_code == 200

        # Scan Class 4 group photo containing Aarav (vec 0) and Kabir from Class 5 (vec 2)
        monkeypatch.setattr(
            "app.face_detector._call_gemini_detect_faces",
            lambda raw, mime: [
                BoundingBox(ymin=100, xmin=100, ymax=400, xmax=350),
                BoundingBox(ymin=120, xmin=500, ymax=420, xmax=750),
            ],
        )
        scan_vecs = iter([_unit_vec(0), _unit_vec(2)])
        monkeypatch.setattr(
            "app.face_routes.embed_face_crop",
            lambda crop: next(scan_vecs),
        )

        scan_res = client.post(
            "/api/v2/face-attendance/scan",
            data={
                "teacher_id": "demo-priya",
                "class_name": "Class 4",
                "session_date": "2026-12-29",
            },
            files={"file": ("classroom.png", png_bytes, "image/png")},
        )
        assert scan_res.status_code == 200
        scan_data = scan_res.json()
        assert scan_data["faces_detected"] == 2
        assert scan_data["total_enrolled"] == 2
        assert scan_data["present_count"] == 1
        assert scan_data["absent_count"] == 1
        assert scan_data["unrecognized_count"] == 1

        by_id = {s["student_id"]: s for s in scan_data["students"]}
        assert by_id[aarav["id"]]["status"] == "present"
        assert by_id[aarav["id"]]["match_confidence"] == 1.0
        assert by_id[aarav["id"]]["box_2d"] == {
            "ymin": 100,
            "xmin": 100,
            "ymax": 400,
            "xmax": 350,
        }
        assert by_id[diya["id"]]["status"] == "absent"
        assert by_id[diya["id"]]["box_2d"] is None
        assert kabir_c5["id"] not in by_id

        # Mandatory human gate: /scan must NOT persist any attendance session
        pre_confirm = client.get(
            "/api/v2/face-attendance/sessions",
            params={"teacher_id": "demo-priya"},
        )
        assert pre_confirm.status_code == 200
        assert pre_confirm.json() == []

        # Teacher manually overrides Diya to present and confirms
        confirm_res = client.post(
            "/api/v2/face-attendance/confirm",
            json={
                "teacher_id": "demo-priya",
                "class_name": "Class 4",
                "session_date": "2026-12-29",
                "unrecognized_count": scan_data["unrecognized_count"],
                "notes": "Confirmed Diya seated at back",
                "records": [
                    {
                        "student_id": aarav["id"],
                        "status": "present",
                        "match_confidence": 1.0,
                        "manually_overridden": False,
                    },
                    {
                        "student_id": diya["id"],
                        "status": "present",
                        "match_confidence": None,
                        "manually_overridden": True,
                    },
                ],
            },
        )
        assert confirm_res.status_code == 200
        session = confirm_res.json()
        assert session["total_enrolled"] == 2
        assert session["present_count"] == 2
        assert session["absent_count"] == 0
        assert session["unrecognized_count"] == 1
        assert len(session["records"]) == 2
        rec_by_student = {r["student_id"]: r for r in session["records"]}
        assert rec_by_student[diya["id"]]["manually_overridden"] is True
        assert rec_by_student[diya["id"]]["full_name"] == "Diya"

        # History & detail endpoints + teacher isolation
        hist = client.get(
            "/api/v2/face-attendance/sessions",
            params={"teacher_id": "demo-priya"},
        )
        assert hist.status_code == 200
        assert len(hist.json()) == 1

        detail = client.get(
            f"/api/v2/face-attendance/sessions/{session['id']}",
            params={"teacher_id": "demo-priya"},
        )
        assert detail.status_code == 200
        assert detail.json()["id"] == session["id"]

        other_detail = client.get(
            f"/api/v2/face-attendance/sessions/{session['id']}",
            params={"teacher_id": "other-teacher"},
        )
        assert other_detail.status_code == 404

        other_hist = client.get(
            "/api/v2/face-attendance/sessions",
            params={"teacher_id": "other-teacher"},
        )
        assert other_hist.status_code == 200
        assert other_hist.json() == []

        _assert_zero_photos_persisted(tmp_path)
    finally:
        app.dependency_overrides.clear()
