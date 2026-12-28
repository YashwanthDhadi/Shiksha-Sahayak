from app.schemas import (
    AbsentStudentItem,
    ClassBreakdownItem,
    ExtractedReport,
    TeacherProfile,
)
from app.validator import validate_report


def _teacher(roll_strength: int = 40) -> TeacherProfile:
    return TeacherProfile(id="t1", roll_strength=roll_strength)


def test_clean_report_has_no_flags():
    report = ExtractedReport(
        report_date="2026-12-28",
        class_name="Class 4 & 5",
        total_present=38,
        total_absent=2,
        boys_present=20,
        girls_present=18,
        mid_day_meal_count=38,
        class_breakdown=[
            ClassBreakdownItem(class_name="Class 4", present=18, absent=1),
            ClassBreakdownItem(class_name="Class 5", present=20, absent=1),
        ],
    )
    assert validate_report(report, _teacher(40)) == []


def test_negative_counts_flagged_as_error():
    report = ExtractedReport(total_present=-1, total_absent=2, mid_day_meal_count=0)
    flags = validate_report(report, _teacher(40))
    codes = {f.code: f for f in flags}
    assert "NEGATIVE_COUNT" in codes
    assert codes["NEGATIVE_COUNT"].severity == "error"


def test_meal_exceeds_present_flagged_as_error():
    report = ExtractedReport(total_present=36, total_absent=4, mid_day_meal_count=37)
    flags = validate_report(report, _teacher(40))
    codes = {f.code: f for f in flags}
    assert "MEAL_EXCEEDS_PRESENT" in codes
    assert codes["MEAL_EXCEEDS_PRESENT"].severity == "error"


def test_roll_mismatch_with_default_and_custom_suggested_note():
    report_default = ExtractedReport(total_present=36, total_absent=3, mid_day_meal_count=36)
    flags_default = validate_report(report_default, _teacher(40))
    roll_flag = next(f for f in flags_default if f.code == "ROLL_MISMATCH")
    assert roll_flag.severity == "warning"
    assert "1 enrolled student(s)" in (roll_flag.suggested_note or "")

    report_custom = ExtractedReport(
        total_present=36,
        total_absent=3,
        mid_day_meal_count=36,
        suggested_discrepancy_note="1 student transferred to KGBV.",
    )
    flags_custom = validate_report(report_custom, _teacher(40))
    roll_flag_custom = next(f for f in flags_custom if f.code == "ROLL_MISMATCH")
    assert roll_flag_custom.suggested_note == "1 student transferred to KGBV."


def test_gender_split_and_multigrade_sum_mismatches():
    report = ExtractedReport(
        total_present=35,
        total_absent=5,
        boys_present=20,
        girls_present=12,
        mid_day_meal_count=35,
        class_breakdown=[
            ClassBreakdownItem(class_name="Class 4", present=15, absent=2),
            ClassBreakdownItem(class_name="Class 5", present=18, absent=3),
        ],
    )
    flags = validate_report(report, _teacher(40))
    codes = {f.code for f in flags}
    assert "GENDER_SPLIT_MISMATCH" in codes
    assert "MULTIGRADE_SUM_MISMATCH" in codes


def test_rte_consecutive_absence_positive_and_negative():
    teacher = _teacher(40)
    recent_two = [
        {
            "report_date": "2026-12-27",
            "extracted_json": {
                "absent_students": [{"name": "Ramesh"}, {"name": "Sunita"}]
            },
        },
        {
            "report_date": "2026-12-26",
            "extracted_json": {
                "absent_students": [{"name": "ramesh"}]
            },
        },
    ]
    report_today = ExtractedReport(
        report_date="2026-12-28",
        total_present=38,
        total_absent=2,
        mid_day_meal_count=38,
        absent_students=[
            AbsentStudentItem(name="Ramesh", reason="Fever"),
            AbsentStudentItem(name="Sunita", reason="Travel"),
        ],
    )
    flags = validate_report(report_today, teacher, recent_two)
    welfare_flags = [f for f in flags if f.code == "RTE_CONSECUTIVE_ABSENCE"]
    assert len(welfare_flags) == 1
    assert "Ramesh" in welfare_flags[0].message
    assert welfare_flags[0].severity == "welfare"

    # Only 1 prior distinct date should NOT trigger the 3-day alert
    flags_one_prior = validate_report(report_today, teacher, recent_two[:1])
    assert all(f.code != "RTE_CONSECUTIVE_ABSENCE" for f in flags_one_prior)
