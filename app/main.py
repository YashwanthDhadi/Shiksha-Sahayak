from pathlib import Path
from typing import Any, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import ROOT_DIR, settings
from app.dispatcher import build_dispatch_payloads
from app.face_routes import face_router
from app.gemini_client import ExtractionError, extract_report
from app.repository import ReportRepository
from app.schemas import ConfirmReportRequest, ExtractedReport, TeacherProfile
from app.validator import validate_report

ALLOWED_IMAGE_PREFIX = "image/"
ALLOWED_AUDIO_PREFIX = "audio/"

app = FastAPI(title="Shiksha Sahayak API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_default_repo = ReportRepository()


def get_repo() -> ReportRepository:
    return _default_repo


def _validate_upload(upload: UploadFile, content: bytes, expected_prefix: str) -> str:
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded file is too large. Please keep files under 15 MB.",
        )
    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    if not content_type.startswith(expected_prefix):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{content_type or 'unknown'}'. Expected {expected_prefix}*.",
        )
    return content_type


@app.get("/api/health")
def health(repo: ReportRepository = Depends(get_repo)) -> dict[str, Any]:
    return {
        "status": "ok",
        "version": "1.0.0",
        "gemini_configured": settings.is_gemini_configured,
        "gemini_model": settings.GEMINI_MODEL,
        "storage_mode": repo.storage_mode,
    }


@app.get("/api/client-config")
def client_config() -> dict[str, str]:
    """Expose only public browser-safe Supabase settings for runtime Cloud Run config."""
    has_public_supabase = bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY)
    return {
        "supabase_url": settings.SUPABASE_URL if has_public_supabase else "",
        "supabase_anon_key": settings.SUPABASE_ANON_KEY if has_public_supabase else "",
    }


@app.get("/api/profile", response_model=TeacherProfile)
def get_profile(
    teacher_id: str = "demo-priya",
    repo: ReportRepository = Depends(get_repo),
) -> TeacherProfile:
    return repo.get_profile(teacher_id)


@app.post("/api/profile", response_model=TeacherProfile)
def upsert_profile(
    profile: TeacherProfile,
    repo: ReportRepository = Depends(get_repo),
) -> TeacherProfile:
    return repo.upsert_profile(profile)


@app.post("/api/extract")
async def extract(
    teacher_id: str = Form("demo-priya"),
    text_input: str = Form(""),
    file: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
    repo: ReportRepository = Depends(get_repo),
) -> dict[str, Any]:
    cleaned_text = text_input.strip()
    if file is None and audio is None and not cleaned_text:
        raise HTTPException(
            status_code=400,
            detail="Please upload a register photo, record a voice note, or enter a short update.",
        )

    media_parts: list[tuple[bytes, str]] = []
    raw_input_path: Optional[str] = None
    has_photo = False
    has_audio = False

    if file is not None:
        photo_bytes = await file.read()
        if photo_bytes:
            photo_mime = _validate_upload(file, photo_bytes, ALLOWED_IMAGE_PREFIX)
            media_parts.append((photo_bytes, photo_mime))
            raw_input_path = repo.save_raw_upload(
                teacher_id, file.filename or "register.jpg", photo_bytes, photo_mime
            )
            has_photo = True

    if audio is not None:
        audio_bytes = await audio.read()
        if audio_bytes:
            audio_mime = _validate_upload(audio, audio_bytes, ALLOWED_AUDIO_PREFIX)
            media_parts.append((audio_bytes, audio_mime))
            if raw_input_path is None:
                raw_input_path = repo.save_raw_upload(
                    teacher_id, audio.filename or "voice.webm", audio_bytes, audio_mime
                )
            has_audio = True

    if not media_parts and not cleaned_text:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file was empty. Please capture a photo, voice note, or text update.",
        )

    active_channels = int(has_photo) + int(has_audio) + int(bool(cleaned_text))
    if active_channels > 1 and (has_photo or has_audio):
        input_type = "multimodal"
    elif has_photo:
        input_type = "photo"
    elif has_audio:
        input_type = "voice"
    else:
        input_type = "text"

    teacher = repo.get_profile(teacher_id)
    recent_reports = [r.model_dump() for r in repo.list_reports(teacher_id, limit=5)]

    try:
        extracted = extract_report(
            media_parts=media_parts,
            text_input=cleaned_text,
            teacher_context=teacher,
        )
    except ExtractionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    flags = validate_report(extracted, teacher, recent_reports)

    return {
        "extracted": extracted.model_dump(),
        "flags": [f.model_dump() for f in flags],
        "input_type": input_type,
        "raw_input_path": raw_input_path,
        "teacher_roll_strength": teacher.roll_strength,
    }


@app.post("/api/confirm")
def confirm(
    req: ConfirmReportRequest,
    repo: ReportRepository = Depends(get_repo),
) -> dict[str, Any]:
    teacher = repo.get_profile(req.teacher_id)
    recent_reports = [r.model_dump() for r in repo.list_reports(req.teacher_id, limit=5)]
    final_flags = validate_report(req.extracted, teacher, recent_reports)

    confirm_req = ConfirmReportRequest(
        teacher_id=req.teacher_id,
        input_type=req.input_type,
        extracted=req.extracted,
        flags=final_flags,
        raw_input_path=req.raw_input_path,
    )
    saved = repo.create_confirmed_report(confirm_req)
    dispatch = build_dispatch_payloads(req.extracted, teacher, final_flags)

    return {
        "status": "confirmed",
        "report": saved.model_dump(),
        "dispatch": dispatch.model_dump(),
    }


@app.get("/api/reports")
def list_reports(
    teacher_id: str = "demo-priya",
    repo: ReportRepository = Depends(get_repo),
) -> list[dict[str, Any]]:
    teacher = repo.get_profile(teacher_id)
    saved_reports = repo.list_reports(teacher_id)
    results: list[dict[str, Any]] = []
    for item in saved_reports:
        extracted_model = ExtractedReport(**item.extracted_json)
        dispatch = build_dispatch_payloads(extracted_model, teacher, item.flags)
        record = item.model_dump()
        record["dispatch"] = dispatch.model_dump()
        results.append(record)
    return results


app.include_router(face_router)

_FRONTEND_DIST: Path = ROOT_DIR / "frontend" / "dist"
if _FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIST), html=True), name="static")
