import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  RotateCcw,
  ShieldCheck,
  Zap,
} from "lucide-react";

const INITIAL_FORM = {
  udise: "",
  school: "",
  teacher: "",
  date: "",
  className: "",
  enrolled: "",
  present: "",
  absent: "",
  attendancePct: "",
  boys: "",
  girls: "",
  meals: "",
  absentNames: "",
  remarks: "",
};

const FIELD_ORDER = [
  "udise",
  "school",
  "teacher",
  "date",
  "className",
  "enrolled",
  "present",
  "absent",
  "attendancePct",
  "boys",
  "girls",
  "meals",
  "absentNames",
  "remarks",
];

export default function GovPortalSimulator({ portalData, bookmarkletJs }) {
  const [formValues, setFormValues] = useState(INITIAL_FORM);
  const [filledFields, setFilledFields] = useState({});
  const [isFilling, setIsFilling] = useState(false);
  const [autoFillComplete, setAutoFillComplete] = useState(false);
  const [declarationChecked, setDeclarationChecked] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);

  const timersRef = useRef([]);
  const bookmarkletAnchorRef = useRef(null);

  useEffect(() => {
    // Reset simulator when viewing a different report
    clearTimers();
    setFormValues(INITIAL_FORM);
    setFilledFields({});
    setIsFilling(false);
    setAutoFillComplete(false);
    setDeclarationChecked(false);
    setDemoSubmitted(false);
  }, [portalData]);

  useEffect(() => {
    if (bookmarkletAnchorRef.current && bookmarkletJs) {
      bookmarkletAnchorRef.current.setAttribute("href", bookmarkletJs);
    }
  }, [bookmarkletJs]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  function clearTimers() {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }

  function buildTargetValues() {
    const p = portalData || {};
    const absentNames = Array.isArray(p.absent_student_names)
      ? p.absent_student_names.join(", ")
      : "";
    return {
      udise: p.school_udise_code ?? "",
      school: p.school_name ?? "",
      teacher: p.teacher_name ?? "",
      date: p.report_date ?? "",
      className: p.class_name ?? "",
      enrolled:
        p.enrolled_strength !== null && p.enrolled_strength !== undefined
          ? String(p.enrolled_strength)
          : "",
      present:
        p.total_present !== null && p.total_present !== undefined
          ? String(p.total_present)
          : "",
      absent:
        p.total_absent !== null && p.total_absent !== undefined
          ? String(p.total_absent)
          : "",
      attendancePct:
        p.attendance_pct !== null && p.attendance_pct !== undefined
          ? `${p.attendance_pct}%`
          : "",
      boys:
        p.boys_present !== null && p.boys_present !== undefined
          ? String(p.boys_present)
          : "Not split",
      girls:
        p.girls_present !== null && p.girls_present !== undefined
          ? String(p.girls_present)
          : "Not split",
      meals:
        p.mid_day_meal_count !== null && p.mid_day_meal_count !== undefined
          ? String(p.mid_day_meal_count)
          : "",
      absentNames: absentNames || "None listed",
      remarks: p.remarks || "Verified via Shiksha Sahayak",
    };
  }

  function handleAutoFill() {
    clearTimers();
    setDemoSubmitted(false);
    setDeclarationChecked(false);
    setAutoFillComplete(false);
    setIsFilling(true);
    setFilledFields({});
    setFormValues(INITIAL_FORM);

    const targets = buildTargetValues();

    FIELD_ORDER.forEach((fieldKey, index) => {
      const delay = index * 26;
      const timerId = setTimeout(() => {
        setFormValues((prev) => ({ ...prev, [fieldKey]: targets[fieldKey] }));
        setFilledFields((prev) => ({ ...prev, [fieldKey]: true }));

        if (index === FIELD_ORDER.length - 1) {
          setIsFilling(false);
          setAutoFillComplete(true);
        }
      }, delay);
      timersRef.current.push(timerId);
    });
  }

  function handleReset() {
    clearTimers();
    setFormValues(INITIAL_FORM);
    setFilledFields({});
    setIsFilling(false);
    setAutoFillComplete(false);
    setDeclarationChecked(false);
    setDemoSubmitted(false);
  }

  function handleManualChange(key, value) {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleCopyBookmarklet() {
    if (!bookmarkletJs) return;
    try {
      await navigator.clipboard.writeText(bookmarkletJs);
      setCopiedBookmarklet(true);
      setTimeout(() => setCopiedBookmarklet(false), 2200);
    } catch {
      // Fallback copy
      const el = document.createElement("textarea");
      el.value = bookmarkletJs;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedBookmarklet(true);
      setTimeout(() => setCopiedBookmarklet(false), 2200);
    }
  }

  function inputClass(key) {
    const base =
      "w-full min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold outline-none transition-all duration-300";
    if (filledFields[key]) {
      return `${base} border-emerald-500 ring-2 ring-emerald-200 bg-emerald-50/90 text-emerald-950 animate-autofill-pulse`;
    }
    return `${base} border-slate-300 bg-white text-slate-800 focus:border-gov-700`;
  }

  return (
    <div className="space-y-5">
      {/* Control Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-gov-50 via-white to-emerald-50 border border-gov-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-saffron-600 text-white text-xs font-extrabold">
              A
            </span>
            <h3 className="font-extrabold text-base text-slate-900">
              Live Government Portal Auto-Fill Simulator
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            Watch all 14 official portal boxes fill in one tap—zero manual re-typing, and you always check before submitting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAutoFill}
            disabled={isFilling}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 active:scale-[0.99] text-white font-extrabold text-sm shadow-md shadow-saffron-600/25 transition disabled:opacity-70"
          >
            <Zap className="w-4 h-4 fill-current" />
            {isFilling ? "Auto-Filling Portal..." : "⚡ Auto-Fill Government Portal"}
          </button>

          {autoFillComplete && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>
          )}
        </div>
      </div>

      {/* Status Badge After Auto-Fill */}
      {autoFillComplete && (
        <div className="rounded-2xl bg-emerald-600 text-white px-4 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-bold text-sm">
              Auto-filled in 0.4s — Ready for Teacher Verification
            </span>
          </div>
          <span className="text-xs text-emerald-100 font-medium">
            Not auto-submitted • Tick declaration below to verify
          </span>
        </div>
      )}

      {/* Mock State UDISE+ & PM-POSHAN Official Portal Frame */}
      <div className="rounded-2xl border-2 border-gov-700/20 bg-white shadow-md overflow-hidden">
        {/* Official Portal Header */}
        <div className="bg-gov-900 text-white px-5 py-4 border-b-4 border-saffron-500">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5 text-saffron-200" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-saffron-200 font-bold">
                  Department of School Education &amp; Literacy
                </p>
                <h4 className="font-extrabold text-sm sm:text-base tracking-tight">
                  State UDISE+ &amp; PM-POSHAN (MDM) Daily Compliance Portal
                </h4>
              </div>
            </div>
            <span className="self-start sm:self-auto text-[11px] font-bold bg-white/15 border border-white/20 px-2.5 py-1 rounded-full text-indigo-100">
              Interactive Preview Form
            </span>
          </div>
        </div>

        {/* Official Portal Inputs Grid */}
        <div className="p-5 sm:p-6 bg-slate-50/60 space-y-5">
          {/* Section 1: School & Reporting Identity */}
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-gov-700 border-b border-slate-200 pb-1.5">
              1. School &amp; Class Identification
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  School UDISE+ Code *
                </label>
                <input
                  id="portal-udise-code"
                  name="udise_code"
                  type="text"
                  value={formValues.udise}
                  onChange={(e) => handleManualChange("udise", e.target.value)}
                  placeholder="11-digit UDISE code"
                  className={`${inputClass("udise")} font-mono`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  School Name *
                </label>
                <input
                  id="portal-school-name"
                  name="school_name"
                  type="text"
                  value={formValues.school}
                  onChange={(e) => handleManualChange("school", e.target.value)}
                  placeholder="Official school name"
                  className={inputClass("school")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Reporting Teacher *
                </label>
                <input
                  id="portal-teacher-name"
                  name="teacher_name"
                  type="text"
                  value={formValues.teacher}
                  onChange={(e) => handleManualChange("teacher", e.target.value)}
                  placeholder="Teacher name"
                  className={inputClass("teacher")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Reporting Date *
                </label>
                <input
                  id="portal-report-date"
                  name="report_date"
                  type="text"
                  value={formValues.date}
                  onChange={(e) => handleManualChange("date", e.target.value)}
                  placeholder="YYYY-MM-DD"
                  className={inputClass("date")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Class / Multigrade Unit *
                </label>
                <input
                  id="portal-class-name"
                  name="class_name"
                  type="text"
                  value={formValues.className}
                  onChange={(e) => handleManualChange("className", e.target.value)}
                  placeholder="e.g., Class 4 & 5"
                  className={inputClass("className")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Enrolled Roll Strength *
                </label>
                <input
                  id="portal-enrolled-strength"
                  name="enrolled_strength"
                  type="text"
                  value={formValues.enrolled}
                  onChange={(e) => handleManualChange("enrolled", e.target.value)}
                  placeholder="Total enrolled"
                  className={inputClass("enrolled")}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Attendance & PM-POSHAN Beneficiaries */}
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-gov-700 border-b border-slate-200 pb-1.5">
              2. Daily Attendance &amp; PM-POSHAN (Mid-Day Meal) Figures
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Total Present *
                </label>
                <input
                  id="portal-total-present"
                  name="total_present"
                  type="text"
                  value={formValues.present}
                  onChange={(e) => handleManualChange("present", e.target.value)}
                  placeholder="0"
                  className={inputClass("present")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Total Absent *
                </label>
                <input
                  id="portal-total-absent"
                  name="total_absent"
                  type="text"
                  value={formValues.absent}
                  onChange={(e) => handleManualChange("absent", e.target.value)}
                  placeholder="0"
                  className={inputClass("absent")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Attendance %
                </label>
                <input
                  id="portal-attendance-pct"
                  name="attendance_pct"
                  type="text"
                  value={formValues.attendancePct}
                  onChange={(e) =>
                    handleManualChange("attendancePct", e.target.value)
                  }
                  placeholder="0%"
                  className={inputClass("attendancePct")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Boys Present
                </label>
                <input
                  id="portal-boys-present"
                  name="boys_present"
                  type="text"
                  value={formValues.boys}
                  onChange={(e) => handleManualChange("boys", e.target.value)}
                  placeholder="—"
                  className={inputClass("boys")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Girls Present
                </label>
                <input
                  id="portal-girls-present"
                  name="girls_present"
                  type="text"
                  value={formValues.girls}
                  onChange={(e) => handleManualChange("girls", e.target.value)}
                  placeholder="—"
                  className={inputClass("girls")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  MDM Meals *
                </label>
                <input
                  id="portal-mdm-meals"
                  name="mdm_meals"
                  type="text"
                  value={formValues.meals}
                  onChange={(e) => handleManualChange("meals", e.target.value)}
                  placeholder="0"
                  className={inputClass("meals")}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Absentees & Compliance Remarks */}
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-gov-700 border-b border-slate-200 pb-1.5">
              3. Absentee Record &amp; Compliance Remarks
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Absent Student Names
                </label>
                <input
                  id="portal-absent-names"
                  name="absent_students"
                  type="text"
                  value={formValues.absentNames}
                  onChange={(e) =>
                    handleManualChange("absentNames", e.target.value)
                  }
                  placeholder="Names of absent students"
                  className={inputClass("absentNames")}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Compliance Remarks / Justification
                </label>
                <input
                  id="portal-remarks"
                  name="compliance_remarks"
                  type="text"
                  value={formValues.remarks}
                  onChange={(e) => handleManualChange("remarks", e.target.value)}
                  placeholder="Official compliance remarks"
                  className={inputClass("remarks")}
                />
              </div>
            </div>
          </div>

          {/* Teacher Declaration Checkbox (Never Auto-Submitted) */}
          <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={declarationChecked}
                onChange={(e) => {
                  setDeclarationChecked(e.target.checked);
                  if (!e.target.checked) setDemoSubmitted(false);
                }}
                className="mt-0.5 w-5 h-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-snug">
                <strong className="text-slate-900">Teacher Declaration:</strong> I
                have visually checked all populated attendance and PM-POSHAN meal
                numbers against my physical classroom register.
              </span>
            </label>

            <button
              type="button"
              disabled={!declarationChecked || !formValues.udise}
              onClick={() => setDemoSubmitted(true)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-xs sm:text-sm transition shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Submit Official Form (Preview)
            </button>
          </div>

          {demoSubmitted && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-xs sm:text-sm text-emerald-900 font-semibold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                Preview Verified! On your real State Portal, clicking the official Submit
                button after checking completes your evening entry in seconds.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Browser Auto-Fill Bookmarklet for External State Portals */}
      {bookmarkletJs && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-gov-700 flex items-center justify-center shrink-0">
                <Bookmark className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900">
                  Browser Auto-Fill Bookmarklet (For Real State Portals)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Use this portable browser shortcut on UDISE+, Prerna, Saral, or Vidya Samiksha Kendra forms—zero passwords stored.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                ref={bookmarkletAnchorRef}
                onClick={(e) => e.preventDefault()}
                draggable
                title="Drag this button to your browser bookmarks bar"
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-xs cursor-grab active:cursor-grabbing shadow-sm"
              >
                <Zap className="w-3.5 h-3.5 fill-current text-saffron-200" />
                Shiksha Sahayak Auto-Fill
              </a>

              <button
                type="button"
                onClick={handleCopyBookmarklet}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs transition"
              >
                {copiedBookmarklet ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied Shortcut!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Bookmarklet
                  </>
                )}
              </button>
            </div>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
            <li className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <span className="font-extrabold text-gov-700 block mb-1">
                Step 1 — Save Shortcut
              </span>
              Drag the blue button above to your browser bookmarks bar, or tap{" "}
              <strong>Copy Bookmarklet</strong> and paste it as a new bookmark address.
            </li>
            <li className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <span className="font-extrabold text-gov-700 block mb-1">
                Step 2 — Open Official Portal
              </span>
              Sign in normally to your State Attendance or UDISE+ web form using your own
              official teacher login.
            </li>
            <li className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <span className="font-extrabold text-gov-700 block mb-1">
                Step 3 — 1-Click Fill &amp; Verify
              </span>
              Tap the bookmark to populate matching form boxes automatically, inspect the
              highlighted entries, and click Submit yourself.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
