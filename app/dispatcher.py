import json
from typing import Any, Optional, Sequence, Union
from urllib.parse import quote

from app.schemas import DispatchPayloads, ExtractedReport, TeacherProfile, ValidationFlag


def _build_bookmarklet(portal_payload: dict[str, Any]) -> str:
    payload_json = json.dumps(portal_payload, ensure_ascii=False, separators=(",", ":"))
    js = (
        "(function(){"
        f"const d={payload_json};"
        "const m=["
        "['udise',d.school_udise_code],"
        "['school',d.school_name],"
        "['date',d.report_date],"
        "['class',d.class_name],"
        "['enrolled',d.enrolled_strength],"
        "['strength',d.enrolled_strength],"
        "['present',d.total_present],"
        "['absent',d.total_absent],"
        "['boys',d.boys_present],"
        "['girls',d.girls_present],"
        "['meal',d.mid_day_meal_count],"
        "['mdm',d.mid_day_meal_count],"
        "['remark',d.remarks],"
        "['note',d.remarks]"
        "];"
        "let n=0;"
        "document.querySelectorAll('input,textarea,select').forEach(el=>{"
        "if(el.disabled||el.readOnly||el.type==='hidden'||el.type==='submit')return;"
        "const k=((el.id||'')+' '+(el.name||'')+' '+(el.placeholder||'')).toLowerCase();"
        "for(const[p,v]of m){"
        "if(v!==null&&v!==undefined&&v!==''&&k.includes(p)){"
        "el.value=v;"
        "el.dispatchEvent(new Event('input',{bubbles:true}));"
        "el.dispatchEvent(new Event('change',{bubbles:true}));"
        "el.style.outline='2px solid #16a34a';"
        "el.style.backgroundColor='#f0fdf4';"
        "n++;break;"
        "}"
        "}"
        "});"
        "alert('Shiksha Sahayak auto-filled '+n+' field(s). Please verify before submitting.');"
        "})();"
    )
    return "javascript:" + js


def build_dispatch_payloads(
    extracted: ExtractedReport,
    teacher: TeacherProfile,
    flags: Optional[Sequence[Union[ValidationFlag, dict[str, Any]]]] = None,
) -> DispatchPayloads:
    """Format omnichannel dispatch payloads for Portal Auto-Fill, MDM SMS, and CRC WhatsApp."""
    enrolled = teacher.roll_strength or (extracted.total_present + extracted.total_absent)
    attendance_pct = round((extracted.total_present / enrolled) * 100, 1) if enrolled > 0 else 0.0

    absent_names = [s.name.strip() for s in extracted.absent_students if s.name.strip()]
    udise = teacher.school_udise_code.strip() or "00000000000"
    class_label = extracted.class_name.strip() or teacher.class_assigned

    flag_messages: list[str] = []
    for f in flags or []:
        if isinstance(f, ValidationFlag):
            flag_messages.append(f.message)
        elif isinstance(f, dict) and f.get("message"):
            flag_messages.append(str(f["message"]))

    remarks = extracted.notes.strip() or "Verified via Shiksha Sahayak"

    portal_payload: dict[str, Any] = {
        "school_name": teacher.school_name,
        "school_udise_code": udise,
        "teacher_name": teacher.full_name,
        "report_date": extracted.report_date,
        "class_name": class_label,
        "enrolled_strength": enrolled,
        "total_present": extracted.total_present,
        "total_absent": extracted.total_absent,
        "attendance_pct": attendance_pct,
        "boys_present": extracted.boys_present,
        "girls_present": extracted.girls_present,
        "mid_day_meal_count": extracted.mid_day_meal_count,
        "absent_student_names": absent_names,
        "class_breakdown": [c.model_dump() for c in extracted.class_breakdown],
        "remarks": remarks,
        "flags_summary": flag_messages,
    }

    sms_number = (teacher.mdm_toll_free_number or "15544").strip()
    sms_body = (
        f"MDM {udise} {extracted.report_date} "
        f"P{extracted.total_present} A{extracted.total_absent} M{extracted.mid_day_meal_count}"
    )
    sms_uri = f"sms:{sms_number}?body={quote(sms_body)}"

    absent_suffix = f" ({', '.join(absent_names)})" if absent_names else ""
    lines = [
        f"📊 DAILY COMPLIANCE REPORT — {teacher.school_name}",
        f"🏫 UDISE: {udise} | 📅 Date: {extracted.report_date}",
        f"👩‍🏫 Class: {class_label} | Enrolled: {enrolled}",
        f"✅ Present: {extracted.total_present} ({attendance_pct}%) | ❌ Absent: {extracted.total_absent}{absent_suffix}",
    ]
    if extracted.class_breakdown:
        for item in extracted.class_breakdown:
            meal_info = f" | MDM: {item.meal_count}" if item.meal_count is not None else ""
            lines.append(
                f"   • {item.class_name}: {item.present} Present, {item.absent} Absent{meal_info}"
            )
    lines.append(f"🍲 Mid-Day Meals Served: {extracted.mid_day_meal_count}")
    lines.append(f"📝 Remarks: {remarks}")
    lines.append(f"✔️ Verified by {teacher.full_name}")

    whatsapp_text = "\n".join(lines)
    whatsapp_uri = f"https://wa.me/?text={quote(whatsapp_text)}"

    return DispatchPayloads(
        portal_payload=portal_payload,
        sms_number=sms_number,
        sms_body=sms_body,
        sms_uri=sms_uri,
        whatsapp_text=whatsapp_text,
        whatsapp_uri=whatsapp_uri,
        bookmarklet_js=_build_bookmarklet(portal_payload),
    )
