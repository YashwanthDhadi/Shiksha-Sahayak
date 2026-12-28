from typing import Any, Optional

from app.schemas import ExtractedReport, TeacherProfile, ValidationFlag


def validate_report(
    extracted: ExtractedReport,
    teacher: TeacherProfile,
    recent_reports: Optional[list[dict[str, Any]]] = None,
) -> list[ValidationFlag]:
    """Run deterministic arithmetic, meal-cap, and RTE consecutive-absence checks."""
    flags: list[ValidationFlag] = []

    if (
        extracted.total_present < 0
        or extracted.total_absent < 0
        or extracted.mid_day_meal_count < 0
    ):
        flags.append(
            ValidationFlag(
                code="NEGATIVE_COUNT",
                severity="error",
                message="Attendance and meal counts cannot be negative. Please review the numbers.",
            )
        )

    if extracted.mid_day_meal_count > extracted.total_present:
        flags.append(
            ValidationFlag(
                code="MEAL_EXCEEDS_PRESENT",
                severity="error",
                message=(
                    f"Mid-Day Meal count ({extracted.mid_day_meal_count}) cannot be higher "
                    f"than total students present ({extracted.total_present})."
                ),
            )
        )

    reported_total = extracted.total_present + extracted.total_absent
    if teacher.roll_strength > 0 and reported_total != teacher.roll_strength:
        diff = teacher.roll_strength - reported_total
        suggested = extracted.suggested_discrepancy_note.strip()
        if not suggested:
            if diff > 0:
                suggested = (
                    f"{diff} enrolled student(s) pending transfer or roll update on UDISE+ portal."
                )
            else:
                suggested = (
                    f"{abs(diff)} newly admitted student(s) pending addition to official roll strength."
                )
        flags.append(
            ValidationFlag(
                code="ROLL_MISMATCH",
                severity="warning",
                message=(
                    f"Present ({extracted.total_present}) + Absent ({extracted.total_absent}) = "
                    f"{reported_total}, which does not match your enrolled roll strength of "
                    f"{teacher.roll_strength}."
                ),
                suggested_note=suggested,
            )
        )

    if extracted.boys_present is not None and extracted.girls_present is not None:
        gender_sum = extracted.boys_present + extracted.girls_present
        if gender_sum != extracted.total_present:
            flags.append(
                ValidationFlag(
                    code="GENDER_SPLIT_MISMATCH",
                    severity="warning",
                    message=(
                        f"Boys present ({extracted.boys_present}) + Girls present "
                        f"({extracted.girls_present}) = {gender_sum}, which does not equal "
                        f"Total Present ({extracted.total_present})."
                    ),
                )
            )

    if len(extracted.class_breakdown) >= 2:
        breakdown_present = sum(item.present for item in extracted.class_breakdown)
        breakdown_absent = sum(item.absent for item in extracted.class_breakdown)
        if breakdown_present != extracted.total_present or breakdown_absent != extracted.total_absent:
            flags.append(
                ValidationFlag(
                    code="MULTIGRADE_SUM_MISMATCH",
                    severity="warning",
                    message=(
                        f"Individual class counts sum to {breakdown_present} present and "
                        f"{breakdown_absent} absent, which differs from Total Present "
                        f"({extracted.total_present}) and Total Absent ({extracted.total_absent})."
                    ),
                )
            )

    if recent_reports and extracted.absent_students:
        prior_distinct_dates: list[set[str]] = []
        seen_dates: set[str] = set()
        for report in recent_reports:
            r_date = str(report.get("report_date", ""))
            if not r_date or r_date == extracted.report_date or r_date in seen_dates:
                continue
            seen_dates.add(r_date)
            absent_list = report.get("extracted_json", {}).get("absent_students", []) or []
            names = {
                str(item.get("name", "")).strip().lower()
                for item in absent_list
                if isinstance(item, dict) and str(item.get("name", "")).strip()
            }
            prior_distinct_dates.append(names)
            if len(prior_distinct_dates) == 2:
                break

        if len(prior_distinct_dates) == 2:
            flagged_names: set[str] = set()
            for student in extracted.absent_students:
                raw_name = student.name.strip()
                norm_name = raw_name.lower()
                if (
                    norm_name
                    and norm_name not in flagged_names
                    and norm_name in prior_distinct_dates[0]
                    and norm_name in prior_distinct_dates[1]
                ):
                    flagged_names.add(norm_name)
                    flags.append(
                        ValidationFlag(
                            code="RTE_CONSECUTIVE_ABSENCE",
                            severity="welfare",
                            message=(
                                f"RTE Welfare Alert: {raw_name} has been marked absent across "
                                "3 consecutive reports. Consider home visit or guardian follow-up."
                            ),
                        )
                    )

    return flags
