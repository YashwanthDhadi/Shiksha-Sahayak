from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.config import settings
from app.face_detector import (
    FaceDetectionError,
    detect_faces_in_group_photo,
    detect_single_face_for_enrollment,
)
from app.face_embedder import FaceEmbeddingError, embed_face_crop
from app.face_matcher import match_faces
from app.face_repository import FaceRepository, StudentNotFoundError
from app.face_schemas import (
    AttendanceSessionOut,
    ConfirmFaceAttendanceRequest,
    EnrollResult,
    ScanAttendanceResponse,
    StudentCreate,
    StudentOut,
)

ALLOWED_IMAGE_PREFIX = "image/"

face_router = APIRouter(prefix="/api/v2", tags=["face-attendance"])

_default_face_repo = FaceRepository()


def get_face_repo() -> FaceRepository:
    return _default_face_repo


class StudentCreateRequest(StudentCreate):
    teacher_id: Optional[str] = None


def _validate_image_upload(upload: UploadFile, content: bytes) -> str:
    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded photo was empty. Please capture or choose a valid image.",
        )
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded photo is too large. Please keep files under 15 MB.",
        )
    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    if not content_type.startswith(ALLOWED_IMAGE_PREFIX):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{content_type or 'unknown'}'. Expected an image file.",
        )
    return content_type


@face_router.get("/students", response_model=list[StudentOut])
def list_students(
    teacher_id: str = "demo-priya",
    class_name: Optional[str] = None,
    repo: FaceRepository = Depends(get_face_repo),
) -> list[StudentOut]:
    return repo.list_students(teacher_id=teacher_id, class_name=class_name)


@face_router.post("/students", response_model=StudentOut)
def create_student(
    payload: StudentCreateRequest,
    teacher_id: Optional[str] = None,
    repo: FaceRepository = Depends(get_face_repo),
) -> StudentOut:
    effective_teacher_id = (teacher_id or payload.teacher_id or "demo-priya").strip() or "demo-priya"
    if not payload.full_name.strip():
        raise HTTPException(status_code=400, detail="Student full name is required.")
    if not payload.class_name.strip():
        raise HTTPException(status_code=400, detail="Class name is required.")

    student_in = StudentCreate(
        full_name=payload.full_name.strip(),
        roll_no=payload.roll_no.strip(),
        class_name=payload.class_name.strip(),
    )
    return repo.create_student(effective_teacher_id, student_in)


@face_router.delete("/students/{student_id}")
def delete_student(
    student_id: str,
    teacher_id: str = "demo-priya",
    repo: FaceRepository = Depends(get_face_repo),
) -> dict[str, str]:
    deleted = repo.delete_student(teacher_id=teacher_id, student_id=student_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Student not found.")
    return {"status": "deleted"}


@face_router.post("/students/{student_id}/enroll", response_model=EnrollResult)
async def enroll_student_faces(
    student_id: str,
    teacher_id: str = Form("demo-priya"),
    files: list[UploadFile] = File(...),
    repo: FaceRepository = Depends(get_face_repo),
) -> EnrollResult:
    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please upload between 1 and 4 clear solo photos of the student.",
        )
    if len(files) > 4:
        raise HTTPException(
            status_code=400,
            detail="You can upload at most 4 photos at a time for enrollment.",
        )

    student = repo.get_student(teacher_id=teacher_id, student_id=student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found.")

    embeddings: list[list[float]] = []
    for upload in files:
        raw_bytes = await upload.read()
        mime_type = _validate_image_upload(upload, raw_bytes)
        try:
            crop = detect_single_face_for_enrollment(raw_bytes, mime_type)
        except FaceDetectionError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        finally:
            del raw_bytes

        try:
            vec = embed_face_crop(crop)
        except FaceEmbeddingError as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc
        finally:
            del crop

        embeddings.append(vec)

    try:
        total_embeddings = repo.add_face_embeddings(
            teacher_id=teacher_id,
            student_id=student_id,
            embeddings=embeddings,
        )
    except StudentNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return EnrollResult(
        student_id=student_id,
        photos_processed=len(files),
        embeddings_saved=len(embeddings),
        total_embeddings=total_embeddings,
    )


@face_router.post("/face-attendance/scan", response_model=ScanAttendanceResponse)
async def scan_face_attendance(
    teacher_id: str = Form("demo-priya"),
    class_name: str = Form(...),
    session_date: str = Form(""),
    file: UploadFile = File(...),
    repo: FaceRepository = Depends(get_face_repo),
) -> ScanAttendanceResponse:
    cleaned_class = class_name.strip()
    if not cleaned_class:
        raise HTTPException(status_code=400, detail="Class name is required.")

    raw_bytes = await file.read()
    mime_type = _validate_image_upload(file, raw_bytes)

    try:
        detected_crops = detect_faces_in_group_photo(raw_bytes, mime_type)
    except FaceDetectionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    finally:
        del raw_bytes

    detected_vectors = []
    try:
        for box, crop in detected_crops:
            try:
                vec = embed_face_crop(crop)
            except FaceEmbeddingError as exc:
                raise HTTPException(status_code=500, detail=str(exc)) from exc
            detected_vectors.append((box, vec))
    finally:
        del detected_crops

    enrolled = repo.get_class_embeddings(teacher_id=teacher_id, class_name=cleaned_class)
    threshold = float(getattr(settings, "FACE_MATCH_THRESHOLD", 0.42))
    matched_students, unrecognized_faces = match_faces(
        detected_faces=detected_vectors,
        enrolled_students=enrolled,
        threshold=threshold,
    )

    present_count = sum(1 for s in matched_students if s.status == "present")
    absent_count = sum(1 for s in matched_students if s.status == "absent")

    return ScanAttendanceResponse(
        class_name=cleaned_class,
        session_date=session_date.strip() or date.today().isoformat(),
        threshold=threshold,
        faces_detected=len(detected_vectors),
        total_enrolled=len(enrolled),
        present_count=present_count,
        absent_count=absent_count,
        unrecognized_count=len(unrecognized_faces),
        students=matched_students,
        unrecognized_faces=unrecognized_faces,
    )


@face_router.post("/face-attendance/confirm", response_model=AttendanceSessionOut)
def confirm_face_attendance(
    req: ConfirmFaceAttendanceRequest,
    repo: FaceRepository = Depends(get_face_repo),
) -> AttendanceSessionOut:
    if not req.class_name.strip():
        raise HTTPException(status_code=400, detail="Class name is required.")
    return repo.create_attendance_session(req)


@face_router.get("/face-attendance/sessions", response_model=list[AttendanceSessionOut])
def list_face_sessions(
    teacher_id: str = "demo-priya",
    class_name: Optional[str] = None,
    repo: FaceRepository = Depends(get_face_repo),
) -> list[AttendanceSessionOut]:
    return repo.list_sessions(teacher_id=teacher_id, class_name=class_name)


@face_router.get("/face-attendance/sessions/{session_id}", response_model=AttendanceSessionOut)
def get_face_session(
    session_id: str,
    teacher_id: str = "demo-priya",
    repo: FaceRepository = Depends(get_face_repo),
) -> AttendanceSessionOut:
    session = repo.get_session(teacher_id=teacher_id, session_id=session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Attendance session not found.")
    return session
