from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any, Literal, Optional
from uuid import uuid4

from app.config import settings
from app.face_schemas import (
    AttendanceRecordOut,
    AttendanceSessionOut,
    ConfirmFaceAttendanceRequest,
    StudentCreate,
    StudentOut,
)
from app.repository import _is_uuid
from app.schemas import TeacherProfile


class StudentNotFoundError(LookupError):
    """Raised when a student does not exist for the given teacher."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _format_pgvector(vec: list[float]) -> str:
    return "[" + ",".join(str(float(x)) for x in vec) + "]"


def _parse_pgvector(raw: Any) -> list[float]:
    if isinstance(raw, list):
        return [float(x) for x in raw]
    if isinstance(raw, str):
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [float(x) for x in parsed]
    raise ValueError(f"Unsupported vector format: {type(raw).__name__}")


class FaceRepository:
    """Zero-photo-retention persistence for students, 512-d embeddings, and attendance sessions."""

    def __init__(self, local_data_dir: Optional[Path] = None) -> None:
        if local_data_dir is not None:
            self._mode: Literal["supabase", "local"] = "local"
            self._local_dir = Path(local_data_dir)
        elif settings.is_supabase_configured:
            self._mode = "supabase"
            self._local_dir = settings.LOCAL_DATA_DIR
        else:
            self._mode = "local"
            self._local_dir = settings.LOCAL_DATA_DIR

        self._supabase = None
        if self._mode == "supabase":
            from supabase import create_client

            self._supabase = create_client(
                settings.SUPABASE_URL,
                settings.SUPABASE_SERVICE_ROLE_KEY,
            )

        self._local_dir.mkdir(parents=True, exist_ok=True)
        self._students_file = self._local_dir / "face_students.json"
        self._embeddings_file = self._local_dir / "face_embeddings.json"
        self._sessions_file = self._local_dir / "face_sessions.json"
        self._records_file = self._local_dir / "face_records.json"

    def _use_supabase(self, teacher_id: str) -> bool:
        return self._mode == "supabase" and self._supabase is not None and _is_uuid(teacher_id)

    @property
    def storage_mode(self) -> Literal["supabase", "local"]:
        return self._mode

    def _read_json(self, path: Path, default: Any) -> Any:
        if not path.exists():
            return default
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)

    def _write_json(self, path: Path, data: Any) -> None:
        with path.open("w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def _ensure_supabase_teacher(self, teacher_id: str) -> None:
        existing = (
            self._supabase.table("teachers")
            .select("id")
            .eq("id", teacher_id)
            .limit(1)
            .execute()
        )
        if not existing.data:
            self._supabase.table("teachers").upsert(
                TeacherProfile(id=teacher_id).model_dump()
            ).execute()

    def list_students(
        self,
        teacher_id: str,
        class_name: Optional[str] = None,
    ) -> list[StudentOut]:
        cleaned_class = class_name.strip() if class_name and class_name.strip() else None

        if self._use_supabase(teacher_id):
            query = (
                self._supabase.table("students")
                .select("*")
                .eq("teacher_id", teacher_id)
                .order("created_at")
            )
            if cleaned_class is not None:
                query = query.eq("class_name", cleaned_class)
            res = query.execute()
            rows = res.data or []

            emb_res = (
                self._supabase.table("student_face_embeddings")
                .select("student_id")
                .eq("teacher_id", teacher_id)
                .execute()
            )
            counts: dict[str, int] = {}
            for erow in emb_res.data or []:
                sid = erow.get("student_id")
                if sid:
                    counts[sid] = counts.get(sid, 0) + 1

            return [
                StudentOut(
                    id=row["id"],
                    teacher_id=row["teacher_id"],
                    roll_no=row.get("roll_no") or "",
                    full_name=row["full_name"],
                    class_name=row["class_name"],
                    embedding_count=counts.get(row["id"], 0),
                    created_at=str(row["created_at"]),
                )
                for row in rows
            ]

        students: list[dict[str, Any]] = self._read_json(self._students_file, [])
        embeddings: list[dict[str, Any]] = self._read_json(self._embeddings_file, [])
        counts = {}
        for emb in embeddings:
            if emb.get("teacher_id") == teacher_id:
                sid = emb.get("student_id")
                if sid:
                    counts[sid] = counts.get(sid, 0) + 1

        results: list[StudentOut] = []
        for s in students:
            if s.get("teacher_id") != teacher_id:
                continue
            if cleaned_class is not None and s.get("class_name") != cleaned_class:
                continue
            results.append(
                StudentOut(
                    id=s["id"],
                    teacher_id=s["teacher_id"],
                    roll_no=s.get("roll_no") or "",
                    full_name=s["full_name"],
                    class_name=s["class_name"],
                    embedding_count=counts.get(s["id"], 0),
                    created_at=s["created_at"],
                )
            )
        return results

    def get_student(self, teacher_id: str, student_id: str) -> Optional[StudentOut]:
        for student in self.list_students(teacher_id):
            if student.id == student_id:
                return student
        return None

    def create_student(self, teacher_id: str, payload: StudentCreate) -> StudentOut:
        student_id = str(uuid4())
        now = _now_iso()
        row = {
            "id": student_id,
            "teacher_id": teacher_id,
            "roll_no": payload.roll_no.strip(),
            "full_name": payload.full_name.strip(),
            "class_name": payload.class_name.strip(),
            "created_at": now,
        }

        if self._use_supabase(teacher_id):
            self._ensure_supabase_teacher(teacher_id)
            res = self._supabase.table("students").insert(row).execute()
            saved = res.data[0] if res.data else row
            return StudentOut(
                id=saved["id"],
                teacher_id=saved["teacher_id"],
                roll_no=saved.get("roll_no") or "",
                full_name=saved["full_name"],
                class_name=saved["class_name"],
                embedding_count=0,
                created_at=str(saved["created_at"]),
            )

        students: list[dict[str, Any]] = self._read_json(self._students_file, [])
        students.append(row)
        self._write_json(self._students_file, students)
        return StudentOut(
            id=row["id"],
            teacher_id=row["teacher_id"],
            roll_no=row["roll_no"],
            full_name=row["full_name"],
            class_name=row["class_name"],
            embedding_count=0,
            created_at=row["created_at"],
        )

    def delete_student(self, teacher_id: str, student_id: str) -> bool:
        if self._use_supabase(teacher_id):
            res = (
                self._supabase.table("students")
                .delete()
                .eq("id", student_id)
                .eq("teacher_id", teacher_id)
                .execute()
            )
            return bool(res.data)

        students: list[dict[str, Any]] = self._read_json(self._students_file, [])
        remaining = [
            s
            for s in students
            if not (s.get("id") == student_id and s.get("teacher_id") == teacher_id)
        ]
        if len(remaining) == len(students):
            return False

        self._write_json(self._students_file, remaining)
        embeddings: list[dict[str, Any]] = self._read_json(self._embeddings_file, [])
        remaining_embs = [
            e
            for e in embeddings
            if not (e.get("student_id") == student_id and e.get("teacher_id") == teacher_id)
        ]
        self._write_json(self._embeddings_file, remaining_embs)
        return True

    def add_face_embeddings(
        self,
        teacher_id: str,
        student_id: str,
        embeddings: list[list[float]],
    ) -> int:
        student = self.get_student(teacher_id, student_id)
        if student is None:
            raise StudentNotFoundError("Student not found for this teacher.")

        now = _now_iso()
        if self._use_supabase(teacher_id):
            rows = [
                {
                    "id": str(uuid4()),
                    "student_id": student_id,
                    "teacher_id": teacher_id,
                    "embedding": _format_pgvector(vec),
                    "created_at": now,
                }
                for vec in embeddings
            ]
            if rows:
                self._supabase.table("student_face_embeddings").insert(rows).execute()
            count_res = (
                self._supabase.table("student_face_embeddings")
                .select("id")
                .eq("teacher_id", teacher_id)
                .eq("student_id", student_id)
                .execute()
            )
            return len(count_res.data or [])

        stored: list[dict[str, Any]] = self._read_json(self._embeddings_file, [])
        for vec in embeddings:
            stored.append(
                {
                    "id": str(uuid4()),
                    "student_id": student_id,
                    "teacher_id": teacher_id,
                    "embedding": [float(x) for x in vec],
                    "created_at": now,
                }
            )
        self._write_json(self._embeddings_file, stored)
        return sum(
            1
            for e in stored
            if e.get("teacher_id") == teacher_id and e.get("student_id") == student_id
        )

    def get_class_embeddings(
        self,
        teacher_id: str,
        class_name: str,
    ) -> list[tuple[StudentOut, list[list[float]]]]:
        students = self.list_students(teacher_id, class_name=class_name)
        if not students:
            return []

        student_ids = {s.id for s in students}
        vectors_by_student: dict[str, list[list[float]]] = {s.id: [] for s in students}

        if self._use_supabase(teacher_id):
            res = (
                self._supabase.table("student_face_embeddings")
                .select("student_id, embedding")
                .eq("teacher_id", teacher_id)
                .in_("student_id", list(student_ids))
                .execute()
            )
            for row in res.data or []:
                sid = row.get("student_id")
                if sid in vectors_by_student and row.get("embedding") is not None:
                    vectors_by_student[sid].append(_parse_pgvector(row["embedding"]))
        else:
            stored: list[dict[str, Any]] = self._read_json(self._embeddings_file, [])
            for row in stored:
                if row.get("teacher_id") == teacher_id and row.get("student_id") in vectors_by_student:
                    vectors_by_student[row["student_id"]].append(
                        [float(x) for x in row["embedding"]]
                    )

        return [(s, vectors_by_student.get(s.id, [])) for s in students]

    def create_attendance_session(
        self,
        req: ConfirmFaceAttendanceRequest,
    ) -> AttendanceSessionOut:
        now = _now_iso()
        session_id = str(uuid4())
        cleaned_class = req.class_name.strip()

        students = self.list_students(req.teacher_id)
        student_lookup = {s.id: s for s in students}

        present_count = sum(1 for r in req.records if r.status == "present")
        absent_count = sum(1 for r in req.records if r.status == "absent")
        total_enrolled = len(req.records)

        session_row = {
            "id": session_id,
            "teacher_id": req.teacher_id,
            "class_name": cleaned_class,
            "session_date": req.session_date,
            "total_enrolled": total_enrolled,
            "present_count": present_count,
            "absent_count": absent_count,
            "unrecognized_count": req.unrecognized_count,
            "notes": req.notes.strip(),
            "confirmed_at": now,
            "created_at": now,
        }

        records_out: list[AttendanceRecordOut] = []
        db_records: list[dict[str, Any]] = []
        for item in req.records:
            rec_id = str(uuid4())
            student_meta = student_lookup.get(item.student_id)
            full_name = student_meta.full_name if student_meta else ""
            roll_no = student_meta.roll_no if student_meta else ""
            db_records.append(
                {
                    "id": rec_id,
                    "session_id": session_id,
                    "teacher_id": req.teacher_id,
                    "student_id": item.student_id,
                    "status": item.status,
                    "match_confidence": item.match_confidence,
                    "manually_overridden": item.manually_overridden,
                    "created_at": now,
                }
            )
            records_out.append(
                AttendanceRecordOut(
                    id=rec_id,
                    session_id=session_id,
                    student_id=item.student_id,
                    full_name=full_name,
                    roll_no=roll_no,
                    status=item.status,
                    match_confidence=item.match_confidence,
                    manually_overridden=item.manually_overridden,
                )
            )

        if self._use_supabase(req.teacher_id):
            self._ensure_supabase_teacher(req.teacher_id)
            res = self._supabase.table("attendance_sessions").insert(session_row).execute()
            saved_session = res.data[0] if res.data else session_row
            if db_records:
                self._supabase.table("attendance_records").insert(db_records).execute()
            return AttendanceSessionOut(
                id=saved_session["id"],
                teacher_id=saved_session["teacher_id"],
                class_name=saved_session["class_name"],
                session_date=str(saved_session["session_date"]),
                total_enrolled=saved_session["total_enrolled"],
                present_count=saved_session["present_count"],
                absent_count=saved_session["absent_count"],
                unrecognized_count=saved_session.get("unrecognized_count", 0),
                notes=saved_session.get("notes") or "",
                confirmed_at=str(saved_session["confirmed_at"]),
                created_at=str(saved_session["created_at"]),
                records=records_out,
            )

        sessions: list[dict[str, Any]] = self._read_json(self._sessions_file, [])
        sessions.append(session_row)
        self._write_json(self._sessions_file, sessions)

        stored_records: list[dict[str, Any]] = self._read_json(self._records_file, [])
        for idx, db_rec in enumerate(db_records):
            enriched = dict(db_rec)
            enriched["full_name"] = records_out[idx].full_name
            enriched["roll_no"] = records_out[idx].roll_no
            stored_records.append(enriched)
        self._write_json(self._records_file, stored_records)

        return AttendanceSessionOut(**session_row, records=records_out)

    def _hydrate_sessions(
        self,
        teacher_id: str,
        session_rows: list[dict[str, Any]],
        record_rows: list[dict[str, Any]],
        students: list[StudentOut],
    ) -> list[AttendanceSessionOut]:
        student_lookup = {s.id: s for s in students}
        records_by_session: dict[str, list[AttendanceRecordOut]] = {}
        for r in record_rows:
            sid = r.get("session_id")
            if not sid:
                continue
            smeta = student_lookup.get(r.get("student_id", ""))
            records_by_session.setdefault(sid, []).append(
                AttendanceRecordOut(
                    id=r["id"],
                    session_id=sid,
                    student_id=r["student_id"],
                    full_name=(smeta.full_name if smeta else r.get("full_name", "")),
                    roll_no=(smeta.roll_no if smeta else r.get("roll_no", "")),
                    status=r["status"],
                    match_confidence=r.get("match_confidence"),
                    manually_overridden=bool(r.get("manually_overridden", False)),
                )
            )

        return [
            AttendanceSessionOut(
                id=s["id"],
                teacher_id=s["teacher_id"],
                class_name=s["class_name"],
                session_date=str(s["session_date"]),
                total_enrolled=s["total_enrolled"],
                present_count=s["present_count"],
                absent_count=s["absent_count"],
                unrecognized_count=s.get("unrecognized_count", 0),
                notes=s.get("notes") or "",
                confirmed_at=str(s["confirmed_at"]),
                created_at=str(s["created_at"]),
                records=records_by_session.get(s["id"], []),
            )
            for s in session_rows
        ]

    def list_sessions(
        self,
        teacher_id: str,
        class_name: Optional[str] = None,
    ) -> list[AttendanceSessionOut]:
        cleaned_class = class_name.strip() if class_name and class_name.strip() else None
        students = self.list_students(teacher_id)

        if self._use_supabase(teacher_id):
            query = (
                self._supabase.table("attendance_sessions")
                .select("*")
                .eq("teacher_id", teacher_id)
                .order("confirmed_at", desc=True)
            )
            if cleaned_class is not None:
                query = query.eq("class_name", cleaned_class)
            s_res = query.execute()
            session_rows = s_res.data or []
            if not session_rows:
                return []
            session_ids = [row["id"] for row in session_rows]
            r_res = (
                self._supabase.table("attendance_records")
                .select("*")
                .eq("teacher_id", teacher_id)
                .in_("session_id", session_ids)
                .execute()
            )
            return self._hydrate_sessions(
                teacher_id, session_rows, r_res.data or [], students
            )

        sessions: list[dict[str, Any]] = self._read_json(self._sessions_file, [])
        indexed = [
            (s.get("confirmed_at", ""), idx, s)
            for idx, s in enumerate(sessions)
            if s.get("teacher_id") == teacher_id
            and (cleaned_class is None or s.get("class_name") == cleaned_class)
        ]
        indexed.sort(key=lambda item: (item[0], item[1]), reverse=True)
        session_rows = [item[2] for item in indexed]
        if not session_rows:
            return []

        records: list[dict[str, Any]] = self._read_json(self._records_file, [])
        session_ids = {s["id"] for s in session_rows}
        matching_records = [
            r
            for r in records
            if r.get("teacher_id") == teacher_id and r.get("session_id") in session_ids
        ]
        return self._hydrate_sessions(teacher_id, session_rows, matching_records, students)

    def get_session(
        self,
        teacher_id: str,
        session_id: str,
    ) -> Optional[AttendanceSessionOut]:
        for session in self.list_sessions(teacher_id):
            if session.id == session_id:
                return session
        return None
