from datetime import datetime, timezone
import json
from pathlib import Path
import re
from typing import Any, Literal, Optional
from uuid import UUID, uuid4

from app.config import settings
from app.schemas import ConfirmReportRequest, SavedReport, TeacherProfile


def _is_uuid(value: str) -> bool:
    try:
        UUID(str(value))
        return True
    except (ValueError, TypeError, AttributeError):
        return False


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", name or "upload.bin").strip("._")
    return cleaned or "upload.bin"


class ReportRepository:
    """Persistence layer backed by Supabase when configured, or local JSON files otherwise."""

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

        # Always prepare local paths so non-UUID demo sessions (e.g. "demo-priya")
        # work smoothly even when Supabase cloud mode is active.
        self._local_dir.mkdir(parents=True, exist_ok=True)
        self._teachers_file = self._local_dir / "teachers.json"
        self._reports_file = self._local_dir / "reports.json"
        self._uploads_dir = self._local_dir / "uploads"
        self._uploads_dir.mkdir(parents=True, exist_ok=True)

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

    def get_profile(self, teacher_id: str) -> TeacherProfile:
        if self._use_supabase(teacher_id):
            res = (
                self._supabase.table("teachers")
                .select("*")
                .eq("id", teacher_id)
                .limit(1)
                .execute()
            )
            if res.data:
                return TeacherProfile(**res.data[0])
            return TeacherProfile(id=teacher_id)

        teachers: dict[str, dict[str, Any]] = self._read_json(self._teachers_file, {})
        if teacher_id in teachers:
            return TeacherProfile(**teachers[teacher_id])
        if teacher_id == "demo-priya":
            demo = TeacherProfile(id="demo-priya")
            teachers["demo-priya"] = demo.model_dump()
            self._write_json(self._teachers_file, teachers)
            return demo
        return TeacherProfile(id=teacher_id)

    def upsert_profile(self, profile: TeacherProfile) -> TeacherProfile:
        if self._use_supabase(profile.id):
            payload = profile.model_dump()
            res = self._supabase.table("teachers").upsert(payload).execute()
            if res.data:
                return TeacherProfile(**res.data[0])
            return profile

        teachers: dict[str, dict[str, Any]] = self._read_json(self._teachers_file, {})
        teachers[profile.id] = profile.model_dump()
        self._write_json(self._teachers_file, teachers)
        return profile

    def save_raw_upload(
        self,
        teacher_id: str,
        filename: str,
        content: bytes,
        content_type: str,
    ) -> str:
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        safe_name = _safe_filename(filename)
        storage_path = f"{teacher_id}/{stamp}_{uuid4().hex[:8]}_{safe_name}"

        if self._use_supabase(teacher_id):
            self._supabase.storage.from_("uploads").upload(
                path=storage_path,
                file=content,
                file_options={"content-type": content_type or "application/octet-stream"},
            )
            return storage_path

        target = self._uploads_dir / storage_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        return storage_path

    def create_confirmed_report(self, req: ConfirmReportRequest) -> SavedReport:
        now = _now_iso()
        report = SavedReport(
            id=str(uuid4()),
            teacher_id=req.teacher_id,
            report_date=req.extracted.report_date,
            input_type=req.input_type,
            raw_input_path=req.raw_input_path,
            extracted_json=req.extracted.model_dump(),
            flags=[f.model_dump() for f in req.flags],
            status="confirmed",
            confirmed_at=now,
            created_at=now,
        )

        if self._use_supabase(req.teacher_id):
            # Ensure the teacher profile row exists before inserting into reports
            # so foreign-key constraint public.reports.teacher_id -> public.teachers.id holds.
            existing = (
                self._supabase.table("teachers")
                .select("id")
                .eq("id", req.teacher_id)
                .limit(1)
                .execute()
            )
            if not existing.data:
                self.upsert_profile(TeacherProfile(id=req.teacher_id))
            row = report.model_dump()
            res = self._supabase.table("reports").insert(row).execute()
            if res.data:
                return SavedReport(**res.data[0])
            return report

        reports: list[dict[str, Any]] = self._read_json(self._reports_file, [])
        reports.append(report.model_dump())
        self._write_json(self._reports_file, reports)
        return report

    def list_reports(self, teacher_id: str, limit: int = 50) -> list[SavedReport]:
        if self._use_supabase(teacher_id):
            res = (
                self._supabase.table("reports")
                .select("*")
                .eq("teacher_id", teacher_id)
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            return [SavedReport(**row) for row in (res.data or [])]

        reports: list[dict[str, Any]] = self._read_json(self._reports_file, [])
        indexed = [
            (r.get("created_at", ""), idx, r)
            for idx, r in enumerate(reports)
            if r.get("teacher_id") == teacher_id
        ]
        indexed.sort(key=lambda item: (item[0], item[1]), reverse=True)
        return [SavedReport(**item[2]) for item in indexed[:limit]]
