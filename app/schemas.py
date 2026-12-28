from datetime import date
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

SUPPORTED_LANGUAGES = ("en", "hi", "te", "hinglish", "tenglish")

_LANGUAGE_ALIASES = {
    "en": "en",
    "english": "en",
    "hi": "hi",
    "hindi": "hi",
    "hindhi": "hi",
    "te": "te",
    "telugu": "te",
    "hinglish": "hinglish",
    "hindi-english": "hinglish",
    "hindi_english": "hinglish",
    "tenglish": "tenglish",
    "teluguenglish": "tenglish",
    "telugu-english": "tenglish",
    "telugu_english": "tenglish",
}


class ClassBreakdownItem(BaseModel):
    class_name: str
    present: int
    absent: int
    meal_count: Optional[int] = None


class AbsentStudentItem(BaseModel):
    name: str
    class_name: Optional[str] = None
    reason: Optional[str] = None


class ExtractedReport(BaseModel):
    report_date: str = Field(default_factory=lambda: date.today().isoformat())
    class_name: str = ""
    total_present: int = 0
    total_absent: int = 0
    boys_present: Optional[int] = None
    girls_present: Optional[int] = None
    mid_day_meal_count: int = 0
    class_breakdown: list[ClassBreakdownItem] = Field(default_factory=list)
    absent_students: list[AbsentStudentItem] = Field(default_factory=list)
    suggested_discrepancy_note: str = ""
    notes: str = ""


class ValidationFlag(BaseModel):
    code: str
    severity: Literal["error", "warning", "welfare"]
    message: str
    suggested_note: Optional[str] = None


class TeacherProfile(BaseModel):
    id: str = "demo-priya"
    full_name: str = "Priya Sharma"
    school_name: str = "GPS Rampur"
    school_udise_code: str = "09240105402"
    class_assigned: str = "Class 4 & 5"
    roll_strength: int = 40
    mdm_toll_free_number: str = "15544"
    language_preference: str = "en"

    @field_validator("language_preference", mode="before")
    @classmethod
    def _normalize_language(cls, value: Any) -> str:
        if not isinstance(value, str):
            return "en"
        key = value.strip().lower().replace(" ", "")
        return _LANGUAGE_ALIASES.get(key, "en")


class ConfirmReportRequest(BaseModel):
    teacher_id: str = "demo-priya"
    input_type: Literal["photo", "voice", "text", "multimodal"] = "text"
    extracted: ExtractedReport
    flags: list[ValidationFlag] = Field(default_factory=list)
    raw_input_path: Optional[str] = None


class DispatchPayloads(BaseModel):
    portal_payload: dict[str, Any]
    sms_number: str
    sms_body: str
    sms_uri: str
    whatsapp_text: str
    whatsapp_uri: str
    bookmarklet_js: str


class SavedReport(BaseModel):
    id: str
    teacher_id: str
    report_date: str
    input_type: str
    raw_input_path: Optional[str] = None
    extracted_json: dict[str, Any]
    flags: list[dict[str, Any]] = Field(default_factory=list)
    status: str = "confirmed"
    confirmed_at: str
    created_at: str
