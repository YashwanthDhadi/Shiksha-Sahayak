import React, { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { confirmDailyReport } from "../lib/api";

function toSafeInt(val, fallback = 0) {
  if (val === "" || val === null || val === undefined) return fallback;
  const num = parseInt(val, 10);
  return Number.isNaN(num) ? fallback : num;
}

function toOptionalInt(val) {
  if (val === "" || val === null || val === undefined) return null;
  const num = parseInt(val, 10);
  return Number.isNaN(num) ? null : num;
}

export default function Review({
  profile,
  draft,
  onBack,
  onConfirmed,
}) {
  const initialExtracted = draft?.extracted || {};
  const rollStrength =
    draft?.teacher_roll_strength || profile?.roll_strength || 40;

  const [reportDate, setReportDate] = useState(
    initialExtracted.report_date || new Date().toISOString().slice(0, 10)
  );
  const [className, setClassName] = useState(
    initialExtracted.class_name || profile?.class_assigned || "Class 4 & 5"
  );
  const [totalPresent, setTotalPresent] = useState(
    String(initialExtracted.total_present ?? 0)
  );
  const [totalAbsent, setTotalAbsent] = useState(
    String(initialExtracted.total_absent ?? 0)
  );
  const [boysPresent, setBoysPresent] = useState(
    initialExtracted.boys_present !== null &&
      initialExtracted.boys_present !== undefined
      ? String(initialExtracted.boys_present)
      : ""
  );
  const [girlsPresent, setGirlsPresent] = useState(
    initialExtracted.girls_present !== null &&
      initialExtracted.girls_present !== undefined
      ? String(initialExtracted.girls_present)
      : ""
  );
  const [midDayMealCount, setMidDayMealCount] = useState(
    String(initialExtracted.mid_day_meal_count ?? 0)
  );
  const [classBreakdown, setClassBreakdown] = useState(
    Array.isArray(initialExtracted.class_breakdown)
      ? initialExtracted.class_breakdown.map((row) => ({
          class_name: row.class_name || "",
          present: String(row.present ?? 0),
          absent: String(row.absent ?? 0),
          meal_count:
            row.meal_count !== null && row.meal_count !== undefined
              ? String(row.meal_count)
              : "",
        }))
      : []
  );
  const [absentStudents, setAbsentStudents] = useState(
    Array.isArray(initialExtracted.absent_students)
      ? initialExtracted.absent_students.map((item) => ({
          name: item.name || "",
          class_name: item.class_name || "",
          reason: item.reason || "",
        }))
      : []
  );
  const [notes, setNotes] = useState(initialExtracted.notes || "");
  const [usedSuggestedNote, setUsedSuggestedNote] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  // Compute live validation flags as teacher edits numbers, while preserving welfare flags & server suggested notes
  const liveFlags = useMemo(() => {
    const serverFlags = Array.isArray(draft?.flags) ? draft.flags : [];
    const serverRollSuggested =
      serverFlags.find((f) => f.suggested_note)?.suggested_note ||
      initialExtracted.suggested_discrepancy_note ||
      "";

    const present = toSafeInt(totalPresent, 0);
    const absent = toSafeInt(totalAbsent, 0);
    const meals = toSafeInt(midDayMealCount, 0);
    const boys = toOptionalInt(boysPresent);
    const girls = toOptionalInt(girlsPresent);

    const computed = [];

    if (present < 0 || absent < 0 || meals < 0) {
      computed.push({
        code: "NEGATIVE_COUNT",
        severity: "error",
        message:
          "Attendance and meal counts cannot be negative. Please review the numbers.",
      });
    }

    if (meals > present) {
      computed.push({
        code: "MEAL_EXCEEDS_PRESENT",
        severity: "error",
        message: `Mid-Day Meal count (${meals}) cannot be higher than total students present (${present}).`,
      });
    }

    const reportedTotal = present + absent;
    if (rollStrength > 0 && reportedTotal !== rollStrength) {
      const diff = rollStrength - reportedTotal;
      const fallbackNote =
        diff > 0
          ? `${diff} enrolled student(s) pending transfer or roll update on UDISE+ portal.`
          : `${Math.abs(diff)} newly admitted student(s) pending addition to official roll strength.`;
      computed.push({
        code: "ROLL_MISMATCH",
        severity: "warning",
        message: `Present (${present}) + Absent (${absent}) = ${reportedTotal}, which does not match your enrolled roll strength of ${rollStrength}.`,
        suggested_note: serverRollSuggested || fallbackNote,
      });
    }

    if (boys !== null && girls !== null && boys + girls !== present) {
      computed.push({
        code: "GENDER_SPLIT_MISMATCH",
        severity: "warning",
        message: `Boys present (${boys}) + Girls present (${girls}) = ${
          boys + girls
        }, which does not equal Total Present (${present}).`,
      });
    }

    if (classBreakdown.length >= 2) {
      const sumP = classBreakdown.reduce(
        (acc, row) => acc + toSafeInt(row.present, 0),
        0
      );
      const sumA = classBreakdown.reduce(
        (acc, row) => acc + toSafeInt(row.absent, 0),
        0
      );
      if (sumP !== present || sumA !== absent) {
        computed.push({
          code: "MULTIGRADE_SUM_MISMATCH",
          severity: "warning",
          message: `Individual class counts sum to ${sumP} present and ${sumA} absent, which differs from Total Present (${present}) and Total Absent (${absent}).`,
        });
      }
    }

    // Preserve RTE welfare alerts raised by backend history check
    serverFlags
      .filter((f) => f.severity === "welfare")
      .forEach((welfareFlag) => computed.push(welfareFlag));

    return computed;
  }, [
    draft,
    initialExtracted.suggested_discrepancy_note,
    totalPresent,
    totalAbsent,
    midDayMealCount,
    boysPresent,
    girlsPresent,
    classBreakdown,
    rollStrength,
  ]);

  function applySuggestedNote(suggestedText) {
    if (!suggestedText) return;
    setNotes((prev) => {
      if (prev.includes(suggestedText)) return prev;
      return prev.trim() ? `${prev.trim()} ${suggestedText}` : suggestedText;
    });
    setUsedSuggestedNote(true);
  }

  function addClassRow() {
    setClassBreakdown((prev) => [
      ...prev,
      { class_name: "", present: "0", absent: "0", meal_count: "" },
    ]);
  }

  function updateClassRow(index, field, value) {
    setClassBreakdown((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function removeClassRow(index) {
    setClassBreakdown((prev) => prev.filter((_, i) => i !== index));
  }

  function addAbsentStudent() {
    setAbsentStudents((prev) => [
      ...prev,
      { name: "", class_name: "", reason: "" },
    ]);
  }

  function updateAbsentStudent(index, field, value) {
    setAbsentStudents((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  function removeAbsentStudent(index) {
    setAbsentStudents((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleConfirm(e) {
    e.preventDefault();
    setError("");
    setConfirming(true);

    const cleanedBreakdown = classBreakdown
      .filter((row) => row.class_name.trim() !== "")
      .map((row) => ({
        class_name: row.class_name.trim(),
        present: toSafeInt(row.present, 0),
        absent: toSafeInt(row.absent, 0),
        meal_count: toOptionalInt(row.meal_count),
      }));

    const cleanedAbsent = absentStudents
      .filter((item) => item.name.trim() !== "")
      .map((item) => ({
        name: item.name.trim(),
        class_name: item.class_name.trim() || null,
        reason: item.reason.trim() || null,
      }));

    const finalExtracted = {
      report_date: reportDate || new Date().toISOString().slice(0, 10),
      class_name: className.trim() || profile?.class_assigned || "Class 4 & 5",
      total_present: toSafeInt(totalPresent, 0),
      total_absent: toSafeInt(totalAbsent, 0),
      boys_present: toOptionalInt(boysPresent),
      girls_present: toOptionalInt(girlsPresent),
      mid_day_meal_count: toSafeInt(midDayMealCount, 0),
      class_breakdown: cleanedBreakdown,
      absent_students: cleanedAbsent,
      suggested_discrepancy_note:
        initialExtracted.suggested_discrepancy_note || "",
      notes: notes.trim(),
    };

    try {
      const response = await confirmDailyReport({
        teacherId: profile?.id || "demo-priya",
        inputType: draft?.input_type || "text",
        extracted: finalExtracted,
        flags: liveFlags,
        rawInputPath: draft?.raw_input_path || null,
      });
      onConfirmed(response);
    } catch (err) {
      setError(
        err.message ||
          "Could not save your confirmed report right now. Please try again."
      );
    } finally {
      setConfirming(false);
    }
  }

  const attendancePct =
    rollStrength > 0
      ? Math.round((toSafeInt(totalPresent, 0) / rollStrength) * 1000) / 10
      : 0;

  return (
    <form onSubmit={handleConfirm} className="space-y-6">
      {/* Header + Human-in-the-Loop Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Review &amp; Confirm Daily Report
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Check every figure below. Nothing is saved or prepared for dispatch until you tap Confirm.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-gov-50 border border-gov-100 px-3.5 py-1.5 text-xs font-bold text-gov-700 self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          Teacher Verification Gate
        </div>
      </div>

      {/* Color-Coded Compliance & Welfare Flags */}
      {liveFlags.length > 0 ? (
        <div className="space-y-3">
          {liveFlags.map((flag, idx) => {
            const isError = flag.severity === "error";
            const isWelfare = flag.severity === "welfare";
            const cardClasses = isError
              ? "bg-red-50 border-red-300 text-red-900"
              : isWelfare
              ? "bg-purple-50 border-purple-300 text-purple-950"
              : "bg-amber-50 border-amber-300 text-amber-950";

            const badgeClasses = isError
              ? "bg-red-600 text-white"
              : isWelfare
              ? "bg-purple-700 text-white"
              : "bg-amber-600 text-white";

            const label = isError
              ? "Action Needed"
              : isWelfare
              ? "RTE Welfare Alert"
              : "Check Total";

            return (
              <div
                key={`${flag.code}-${idx}`}
                className={`rounded-2xl border-2 p-4 shadow-sm space-y-3 ${cardClasses}`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {isError ? (
                      <AlertOctagon className="w-5 h-5 text-red-600" />
                    ) : isWelfare ? (
                      <HeartHandshake className="w-5 h-5 text-purple-700" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <span
                      className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${badgeClasses}`}
                    >
                      {label}
                    </span>
                    <p className="text-sm font-semibold leading-relaxed">
                      {flag.message}
                    </p>
                  </div>
                </div>

                {flag.suggested_note && (
                  <div className="rounded-xl bg-white/90 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-700">
                      <span className="font-bold text-amber-900 block mb-0.5">
                        Suggested Compliance Explanation:
                      </span>
                      &ldquo;{flag.suggested_note}&rdquo;
                    </div>
                    <button
                      type="button"
                      onClick={() => applySuggestedNote(flag.suggested_note)}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {usedSuggestedNote ? "Added to Remarks ✓" : "Use Suggested Note"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-900">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold text-sm">All Attendance &amp; Meal Checks Passed</p>
            <p className="text-xs text-emerald-800">
              Present + Absent matches your enrolled roll strength of {rollStrength}, and
              Mid-Day Meals are within daily limits.
            </p>
          </div>
        </div>
      )}

      {/* Primary Attendance & Meal Counts Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h3 className="font-bold text-base text-slate-900">
            Core Attendance &amp; Mid-Day Meal Counts
          </h3>
          <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
            Enrolled Roll: {rollStrength} • Attendance: {attendancePct}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Report Date
            </label>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Class / Multigrade Label
            </label>
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="e.g., Class 4 & 5"
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
              Total Present
            </label>
            <input
              type="number"
              min={0}
              value={totalPresent}
              onChange={(e) => setTotalPresent(e.target.value)}
              required
              className="w-full min-h-[48px] rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-2xl font-extrabold text-emerald-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 outline-none"
            />
          </div>

          <div className="rounded-2xl bg-rose-50/60 border border-rose-200 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-rose-800 mb-1.5">
              Total Absent
            </label>
            <input
              type="number"
              min={0}
              value={totalAbsent}
              onChange={(e) => setTotalAbsent(e.target.value)}
              required
              className="w-full min-h-[48px] rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-2xl font-extrabold text-rose-900 focus:border-rose-600 focus:ring-2 focus:ring-rose-100 outline-none"
            />
          </div>

          <div className="rounded-2xl bg-saffron-50/70 border border-saffron-200 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-saffron-800 mb-1.5">
              Mid-Day Meals Served
            </label>
            <input
              type="number"
              min={0}
              value={midDayMealCount}
              onChange={(e) => setMidDayMealCount(e.target.value)}
              required
              className="w-full min-h-[48px] rounded-xl border border-saffron-300 bg-white px-3.5 py-2 text-2xl font-extrabold text-saffron-900 focus:border-saffron-600 focus:ring-2 focus:ring-saffron-100 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Boys Present (Optional)
            </label>
            <input
              type="number"
              min={0}
              value={boysPresent}
              onChange={(e) => setBoysPresent(e.target.value)}
              placeholder="Leave blank if not counted"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Girls Present (Optional)
            </label>
            <input
              type="number"
              min={0}
              value={girlsPresent}
              onChange={(e) => setGirlsPresent(e.target.value)}
              placeholder="Leave blank if not counted"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Multigrade Per-Class Breakdown */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Multigrade Class Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Optional per-class counts when teaching multiple grades in one classroom.
            </p>
          </div>
          <button
            type="button"
            onClick={addClassRow}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gov-50 hover:bg-gov-100 text-gov-700 font-bold text-xs transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Class Row
          </button>
        </div>

        {classBreakdown.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
            No separate class rows added. Tap &ldquo;Add Class Row&rdquo; if you want to record Class 4 and Class 5 separately.
          </p>
        ) : (
          <div className="space-y-3">
            {classBreakdown.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2.5 items-end bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3"
              >
                <div className="col-span-12 sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Class Name
                  </label>
                  <input
                    type="text"
                    value={row.class_name}
                    onChange={(e) =>
                      updateClassRow(idx, "class_name", e.target.value)
                    }
                    placeholder="e.g., Class 4"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Present
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={row.present}
                    onChange={(e) =>
                      updateClassRow(idx, "present", e.target.value)
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Absent
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={row.absent}
                    onChange={(e) =>
                      updateClassRow(idx, "absent", e.target.value)
                    }
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-4 sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Meals Served
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={row.meal_count}
                    onChange={(e) =>
                      updateClassRow(idx, "meal_count", e.target.value)
                    }
                    placeholder="Optional"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-12 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeClassRow(idx)}
                    title="Remove class row"
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Absent Students List */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Absent Students &amp; Follow-up Notes
            </h3>
            <p className="text-xs text-slate-500">
              Helps track 3-day consecutive absences for Right to Education (RTE) student welfare.
            </p>
          </div>
          <button
            type="button"
            onClick={addAbsentStudent}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gov-50 hover:bg-gov-100 text-gov-700 font-bold text-xs transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Absent Student
          </button>
        </div>

        {absentStudents.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
            No individual absent student names recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {absentStudents.map((student, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2.5 items-end bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3"
              >
                <div className="col-span-12 sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Student Name
                  </label>
                  <input
                    type="text"
                    value={student.name}
                    onChange={(e) =>
                      updateAbsentStudent(idx, "name", e.target.value)
                    }
                    placeholder="e.g., Ramesh"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Class
                  </label>
                  <input
                    type="text"
                    value={student.class_name}
                    onChange={(e) =>
                      updateAbsentStudent(idx, "class_name", e.target.value)
                    }
                    placeholder="Class 4"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-7 sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={student.reason}
                    onChange={(e) =>
                      updateAbsentStudent(idx, "reason", e.target.value)
                    }
                    placeholder="e.g., Fever / family leave"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-gov-700"
                  />
                </div>
                <div className="col-span-12 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeAbsentStudent(idx)}
                    title="Remove student"
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compliance Remarks */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-2.5">
        <label className="block font-bold text-base text-slate-900">
          Compliance Remarks / Classroom Notes
        </label>
        <p className="text-xs text-slate-500">
          Included in your Government Portal Remarks and CRC / BEO WhatsApp summary.
        </p>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any explanation for roll differences, illness, or school events..."
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-relaxed focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
        />
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Confirm Footer */}
      <div className="sticky bottom-3 z-10 bg-white/95 backdrop-blur rounded-2xl border border-slate-200 shadow-lg p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
        >
          Back to Capture
        </button>

        <button
          type="submit"
          disabled={confirming}
          className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base shadow-md shadow-emerald-600/20 transition disabled:opacity-60"
        >
          {confirming ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Saving &amp; Preparing Dispatch...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              Confirm &amp; Prepare Official Dispatch
            </>
          )}
        </button>
      </div>
    </form>
  );
}
