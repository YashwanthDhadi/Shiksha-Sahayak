from typing import Literal, Optional

from pydantic import BaseModel, Field


class StudentCreate(BaseModel):
    full_name: str
    roll_no: str = ""
    class_name: str


class StudentOut(BaseModel):
    id: str
    teacher_id: str
    roll_no: str = ""
    full_name: str
    class_name: str
    embedding_count: int = 0
    created_at: str


class EnrollResult(BaseModel):
    student_id: str
    photos_processed: int
    embeddings_saved: int
    total_embeddings: int


class BoundingBox(BaseModel):
    ymin: int = Field(..., ge=0, le=1000)
    xmin: int = Field(..., ge=0, le=1000)
    ymax: int = Field(..., ge=0, le=1000)
    xmax: int = Field(..., ge=0, le=1000)


class MatchedStudentDraft(BaseModel):
    student_id: str
    roll_no: str = ""
    full_name: str
    status: Literal["present", "absent"]
    match_confidence: Optional[float] = None
    box_2d: Optional[BoundingBox] = None


class UnrecognizedFaceDraft(BaseModel):
    face_index: int
    box_2d: BoundingBox
    best_similarity: Optional[float] = None


class ScanAttendanceResponse(BaseModel):
    class_name: str
    session_date: str
    threshold: float
    faces_detected: int
    total_enrolled: int
    present_count: int
    absent_count: int
    unrecognized_count: int
    students: list[MatchedStudentDraft]
    unrecognized_faces: list[UnrecognizedFaceDraft]


class AttendanceRecordInput(BaseModel):
    student_id: str
    status: Literal["present", "absent"]
    match_confidence: Optional[float] = None
    manually_overridden: bool = False


class ConfirmFaceAttendanceRequest(BaseModel):
    teacher_id: str = "demo-priya"
    class_name: str
    session_date: str
    unrecognized_count: int = 0
    notes: str = ""
    records: list[AttendanceRecordInput]


class AttendanceRecordOut(BaseModel):
    id: str
    session_id: str
    student_id: str
    full_name: str
    roll_no: str = ""
    status: Literal["present", "absent"]
    match_confidence: Optional[float] = None
    manually_overridden: bool = False


class AttendanceSessionOut(BaseModel):
    id: str
    teacher_id: str
    class_name: str
    session_date: str
    total_enrolled: int
    present_count: int
    absent_count: int
    unrecognized_count: int = 0
    notes: str = ""
    confirmed_at: str
    created_at: str
    records: list[AttendanceRecordOut] = Field(default_factory=list)
