from app.dispatcher import build_dispatch_payloads
from app.schemas import (
    AbsentStudentItem,
    ClassBreakdownItem,
    ExtractedReport,
    TeacherProfile,
    ValidationFlag,
)


def test_build_dispatch_payloads_formats_all_channels():
    teacher = TeacherProfile(
        id="demo-priya",
        full_name="Priya Sharma",
        school_name="GPS Rampur",
        school_udise_code="09240105402",
        class_assigned="Class 4 & 5",
        roll_strength=40,
        mdm_toll_free_number="15544",
    )
    extracted = ExtractedReport(
        report_date="2026-12-28",
        class_name="Class 4 & 5",
        total_present=34,
        total_absent=2,
        boys_present=18,
        girls_present=16,
        mid_day_meal_count=34,
        class_breakdown=[
            ClassBreakdownItem(class_name="Class 4", present=16, absent=0, meal_count=16),
            ClassBreakdownItem(class_name="Class 5", present=18, absent=2, meal_count=18),
        ],
        absent_students=[
            AbsentStudentItem(name="Ramesh", class_name="Class 5", reason="Fever"),
            AbsentStudentItem(name="Sunita", class_name="Class 5"),
        ],
        notes="2 students unwell",
    )
    flags = [
        ValidationFlag(
            code="ROLL_MISMATCH",
            severity="warning",
            message="Count mismatch",
        )
    ]

    dispatch = build_dispatch_payloads(extracted, teacher, flags)

    assert dispatch.portal_payload["school_udise_code"] == "09240105402"
    assert dispatch.portal_payload["enrolled_strength"] == 40
    assert dispatch.portal_payload["attendance_pct"] == 85.0
    assert dispatch.portal_payload["absent_student_names"] == ["Ramesh", "Sunita"]
    assert dispatch.portal_payload["flags_summary"] == ["Count mismatch"]

    assert dispatch.sms_number == "15544"
    assert dispatch.sms_body == "MDM 09240105402 2026-12-28 P34 A2 M34"
    assert dispatch.sms_uri.startswith("sms:15544?body=MDM%2009240105402")

    assert "GPS Rampur" in dispatch.whatsapp_text
    assert "Ramesh, Sunita" in dispatch.whatsapp_text
    assert "Class 4: 16 Present, 0 Absent | MDM: 16" in dispatch.whatsapp_text
    assert dispatch.whatsapp_uri.startswith("https://wa.me/?text=")

    assert dispatch.bookmarklet_js.startswith("javascript:(function(){")
    assert "09240105402" in dispatch.bookmarklet_js
