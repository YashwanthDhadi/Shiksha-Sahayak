from datetime import date
import re
from typing import Any, Optional

from google import genai
from google.genai import types

from app.config import settings
from app.schemas import AbsentStudentItem, ClassBreakdownItem, ExtractedReport, TeacherProfile


class ExtractionError(RuntimeError):
    """Raised when Gemini extraction cannot be completed or returns no structured call."""


RECORD_REPORT_DECLARATION = types.FunctionDeclaration(
    name="record_daily_report",
    description=(
        "Extract structured daily school attendance and mid-day meal report "
        "from a teacher's register photo, voice note, or text in English, Hindi, "
        "Telugu, Hinglish (Hindi+English), or Tenglish (Telugu+English)."
    ),
    parameters=types.Schema(
        type=types.Type.OBJECT,
        properties={
            "report_date": types.Schema(
                type=types.Type.STRING,
                description="Report date in YYYY-MM-DD format if stated or visible; otherwise today's date.",
            ),
            "class_name": types.Schema(
                type=types.Type.STRING,
                description="Class or multigrade label, e.g. 'Class 5' or 'Class 4 & 5'.",
            ),
            "total_present": types.Schema(
                type=types.Type.INTEGER,
                description="Total number of students present across the reported class(es).",
            ),
            "total_absent": types.Schema(
                type=types.Type.INTEGER,
                description="Total number of students absent across the reported class(es).",
            ),
            "boys_present": types.Schema(
                type=types.Type.INTEGER,
                description="Number of boys present if stated/visible, else omit.",
            ),
            "girls_present": types.Schema(
                type=types.Type.INTEGER,
                description="Number of girls present if stated/visible, else omit.",
            ),
            "mid_day_meal_count": types.Schema(
                type=types.Type.INTEGER,
                description="Total students who took the Mid-Day Meal (MDM).",
            ),
            "class_breakdown": types.Schema(
                type=types.Type.ARRAY,
                description="Per-class breakdown when multigrade counts are mentioned.",
                items=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "class_name": types.Schema(type=types.Type.STRING),
                        "present": types.Schema(type=types.Type.INTEGER),
                        "absent": types.Schema(type=types.Type.INTEGER),
                        "meal_count": types.Schema(type=types.Type.INTEGER),
                    },
                    required=["class_name", "present", "absent"],
                ),
            ),
            "absent_students": types.Schema(
                type=types.Type.ARRAY,
                description="Names and optional reasons for specific absent students mentioned.",
                items=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "name": types.Schema(type=types.Type.STRING),
                        "class_name": types.Schema(type=types.Type.STRING),
                        "reason": types.Schema(type=types.Type.STRING),
                    },
                    required=["name"],
                ),
            ),
            "suggested_discrepancy_note": types.Schema(
                type=types.Type.STRING,
                description=(
                    "Plain-language compliance note if any transfer, leave, or handwriting "
                    "ambiguity explains count differences."
                ),
            ),
            "notes": types.Schema(
                type=types.Type.STRING,
                description="Concise plain-language remarks, illness notes, or extraction uncertainties.",
            ),
        },
        required=["total_present", "total_absent", "mid_day_meal_count"],
    ),
)


def _get_client() -> genai.Client:
    if not settings.is_gemini_configured:
        raise ExtractionError(
            "Gemini API key is not configured on the backend. Please add GEMINI_API_KEY in .env."
        )
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _coerce_int(value: Any, default: int = 0) -> int:
    if value is None or isinstance(value, bool):
        return default
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return default


def _coerce_optional_int(value: Any) -> Optional[int]:
    if value is None or isinstance(value, bool) or value == "":
        return None
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return None


def _normalize_date(raw_date: Any, fallback: str) -> str:
    if isinstance(raw_date, str):
        candidate = raw_date.strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", candidate):
            return candidate
    return fallback


def _parse_function_args(args: dict[str, Any], teacher_context: Optional[TeacherProfile]) -> ExtractedReport:
    today_iso = date.today().isoformat()
    default_class = teacher_context.class_assigned if teacher_context else ""

    raw_breakdown = args.get("class_breakdown") or []
    breakdown: list[ClassBreakdownItem] = []
    for item in raw_breakdown:
        if isinstance(item, dict) and str(item.get("class_name", "")).strip():
            breakdown.append(
                ClassBreakdownItem(
                    class_name=str(item["class_name"]).strip(),
                    present=_coerce_int(item.get("present"), 0),
                    absent=_coerce_int(item.get("absent"), 0),
                    meal_count=_coerce_optional_int(item.get("meal_count")),
                )
            )

    raw_absent = args.get("absent_students") or []
    absent_students: list[AbsentStudentItem] = []
    for item in raw_absent:
        if isinstance(item, dict) and str(item.get("name", "")).strip():
            absent_students.append(
                AbsentStudentItem(
                    name=str(item["name"]).strip(),
                    class_name=(str(item["class_name"]).strip() if item.get("class_name") else None),
                    reason=(str(item["reason"]).strip() if item.get("reason") else None),
                )
            )

    raw_class = str(args.get("class_name") or "").strip() or default_class

    return ExtractedReport(
        report_date=_normalize_date(args.get("report_date"), today_iso),
        class_name=raw_class,
        total_present=_coerce_int(args.get("total_present"), 0),
        total_absent=_coerce_int(args.get("total_absent"), 0),
        boys_present=_coerce_optional_int(args.get("boys_present")),
        girls_present=_coerce_optional_int(args.get("girls_present")),
        mid_day_meal_count=_coerce_int(args.get("mid_day_meal_count"), 0),
        class_breakdown=breakdown,
        absent_students=absent_students,
        suggested_discrepancy_note=str(args.get("suggested_discrepancy_note") or "").strip(),
        notes=str(args.get("notes") or "").strip(),
    )


def extract_report(
    media_parts: list[tuple[bytes, str]],
    text_input: str = "",
    teacher_context: Optional[TeacherProfile] = None,
) -> ExtractedReport:
    """Call Gemini multimodal API with forced function calling to extract a daily report."""
    client = _get_client()
    today_iso = date.today().isoformat()
    default_class = teacher_context.class_assigned if teacher_context else "Class 5"
    preferred_lang = teacher_context.language_preference if teacher_context else "en"
    lang_labels = {
        "en": "English",
        "hi": "Hindi",
        "te": "Telugu",
        "hinglish": "Hinglish (Hindi + English)",
        "tenglish": "Tenglish (Telugu + English)",
    }
    lang_hint = lang_labels.get(preferred_lang, "English")

    prompt_lines = [
        "You are an AI assistant helping an Indian government-school teacher convert "
        "a register photo, voice note, or typed update into a daily compliance report.",
        "Supported input languages: English, Hindi (हिन्दी), Telugu (తెలుగు), "
        "Hinglish (Hindi + English code-switching), and Tenglish / Telugu-English "
        "(Telugu + English code-switching), in native script, Roman script, or speech.",
        f"Teacher preferred classroom language: {lang_hint}.",
        f"Fallback context (use ONLY if missing from the input): today's date is {today_iso}, "
        f"default class is '{default_class}'.",
        "Rules:",
        "1. Extract the EXACT numbers shown in the image or spoken/written in the update. "
        "Do NOT adjust or fabricate counts to force numbers to add up.",
        "2. If multigrade classes are mentioned (e.g., Class 4 and Class 5, 4వ తరగతి, कक्षा 4), "
        "populate both the overall totals and `class_breakdown`.",
        "3. If specific absent student names or reasons are mentioned (in Telugu, Hindi, "
        "English, Hinglish, or Tenglish), populate `absent_students`.",
        "4. Populate `suggested_discrepancy_note` ONLY if a transfer, leave, or ambiguity "
        "in the input explains a count discrepancy.",
        "5. Output `class_name` (e.g., 'Class 4', 'Class 4 & 5'), student names (transliterated "
        "to Latin letters), absence reasons, `suggested_discrepancy_note`, and `notes` in "
        "clear plain English suitable for official UDISE+ / PM-POSHAN portal entry.",
        "6. Always respond by calling `record_daily_report`.",
    ]
    if text_input.strip():
        prompt_lines.append(f"Teacher typed update:\n{text_input.strip()}")

    contents: list[Any] = ["\n".join(prompt_lines)]
    for raw_bytes, mime_type in media_parts:
        contents.append(types.Part.from_bytes(data=raw_bytes, mime_type=mime_type))

    try:
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                temperature=0.1,
                tools=[types.Tool(function_declarations=[RECORD_REPORT_DECLARATION])],
                tool_config=types.ToolConfig(
                    function_calling_config=types.FunctionCallingConfig(
                        mode="ANY",
                        allowed_function_names=["record_daily_report"],
                    )
                ),
            ),
        )
    except Exception as exc:
        raise ExtractionError(f"Could not process input with AI service: {exc}") from exc

    function_call = None
    for candidate in response.candidates or []:
        content = getattr(candidate, "content", None)
        for part in getattr(content, "parts", None) or []:
            fc = getattr(part, "function_call", None)
            if fc is not None:
                function_call = fc
                break
        if function_call is not None:
            break

    if function_call is None or not getattr(function_call, "args", None):
        raise ExtractionError("AI service did not return structured attendance fields. Please try again.")

    args = dict(function_call.args)
    return _parse_function_args(args, teacher_context)
