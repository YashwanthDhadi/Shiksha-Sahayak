import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  History as HistoryIcon,
  Loader2,
  ScanFace,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { confirmFaceAttendance } from "../../lib/api";
import { formatConfidencePercent } from "./faceUtils";

function computeBoxStyle(box) {
  if (!box) return {};
  const ymin = Math.max(0, Math.min(1000, Number(box.ymin) || 0));
  const xmin = Math.max(0, Math.min(1000, Number(box.xmin) || 0));
  const ymax = Math.max(ymin, Math.min(1000, Number(box.ymax) || 0));
  const xmax = Math.max(xmin, Math.min(1000, Number(box.xmax) || 0));

  return {
    top: `${ymin / 10}%`,
    left: `${xmin / 10}%`,
    height: `${(ymax - ymin) / 10}%`,
    width: `${(xmax - xmin) / 10}%`,
  };
}

export default function FaceReview({
  profile,
  draft,
  onBack,
  onConfirmed,
  onOpenHistory,
  onScanAnother,
}) {
  const teacherId = profile?.id || "demo-priya";
  const scanResult = draft?.scanResult || {};
  const [activePreviewUrl, setActivePreviewUrl] = useState(draft?.previewUrl || "");

  const [rosterState, setRosterState] = useState(() =>
    (scanResult.students || []).map((s) => ({
      student_id: s.student_id,
      roll_no: s.roll_no || "",
      full_name: s.full_name,
      initialStatus: s.status === "present" ? "present" : "absent",
      status: s.status === "present" ? "present" : "absent",
      match_confidence: s.match_confidence ?? null,
      box_2d: s.box_2d || null,
    }))
  );
  const [notes, setNotes] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [savedSession, setSavedSession] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (activePreviewUrl) {
        URL.revokeObjectURL(activePreviewUrl);
      }
    };
  }, [activePreviewUrl]);

  const unrecognizedFaces = Array.isArray(scanResult.unrecognized_faces)
    ? scanResult.unrecognized_faces
    : [];

  const counts = useMemo(() => {
    const present = rosterState.filter((s) => s.status === "present").length;
    const absent = rosterState.length - present;
    const overridden = rosterState.filter(
      (s) => s.status !== s.initialStatus
    ).length;
    return {
      total: rosterState.length,
      present,
      absent,
      overridden,
      unrecognized: unrecognizedFaces.length,
    };
  }, [rosterState, unrecognizedFaces.length]);

  function setStudentStatus(studentId, nextStatus) {
    setRosterState((prev) =>
      prev.map((row) =>
        row.student_id === studentId ? { ...row, status: nextStatus } : row
      )
    );
  }

  function handleBackClick() {
    if (activePreviewUrl) {
      URL.revokeObjectURL(activePreviewUrl);
      setActivePreviewUrl("");
    }
    onBack();
  }

  async function handleConfirmSave(e) {
    e.preventDefault();
    setError("");
    setConfirming(true);

    const records = rosterState.map((row) => ({
      student_id: row.student_id,
      status: row.status,
      match_confidence: row.match_confidence,
      manually_overridden: row.status !== row.initialStatus,
    }));

    try {
      const saved = await confirmFaceAttendance({
        teacherId,
        className: scanResult.class_name,
        sessionDate: scanResult.session_date,
        unrecognizedCount: unrecognizedFaces.length,
        notes: notes.trim(),
        records,
      });

      // Immediately revoke transient browser-only classroom photo URL
      if (activePreviewUrl) {
        URL.revokeObjectURL(activePreviewUrl);
        setActivePreviewUrl("");
      }

      setSavedSession(saved);
      if (onConfirmed) {
        onConfirmed(saved);
      }
    } catch (err) {
      setError(
        err.message ||
          "Could not save your verified attendance session right now. Please try again."
      );
    } finally {
      setConfirming(false);
    }
  }

  // Saved summary state after confirmation + immediate photo purge
  if (savedSession) {
    const savedRecords = Array.isArray(savedSession.records)
      ? savedSession.records
      : [];

    return (
      <div className="space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-7 h-7 text-emerald-100" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                  Attendance Saved &amp; Temporary Photo Cleared
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                  {savedSession.class_name} Attendance Confirmed
                </h2>
                <p className="text-sm text-emerald-50 mt-0.5">
                  Date: <strong>{savedSession.session_date}</strong> • Zero classroom photos retained.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[74px]">
                <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                  Present
                </p>
                <p className="text-lg font-extrabold">
                  {savedSession.present_count}
                </p>
              </div>
              <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[74px]">
                <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                  Absent
                </p>
                <p className="text-lg font-extrabold">
                  {savedSession.absent_count}
                </p>
              </div>
              <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[74px]">
                <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                  Unmatched
                </p>
                <p className="text-lg font-extrabold">
                  {savedSession.unrecognized_count ?? 0}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-900">
            Saved Student Attendance List
          </h3>
          {savedSession.notes && (
            <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 rounded-xl px-4 py-2.5 border border-slate-200/70">
              <strong className="text-slate-800">Session Notes:</strong>{" "}
              {savedSession.notes}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {savedRecords.map((rec) => {
              const isPresent = rec.status === "present";
              return (
                <span
                  key={rec.id || rec.student_id}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
                    isPresent
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-rose-50 text-rose-800 border-rose-200"
                  }`}
                >
                  {isPresent ? (
                    <UserCheck className="w-3.5 h-3.5" />
                  ) : (
                    <UserX className="w-3.5 h-3.5" />
                  )}
                  {rec.roll_no ? `#${rec.roll_no} ` : ""}
                  {rec.full_name} — {isPresent ? "Present" : "Absent"}
                  {rec.manually_overridden ? " (Manual)" : ""}
                </span>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onScanAnother}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50 transition"
            >
              <ScanFace className="w-4 h-4" />
              Scan Another Class
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-sm shadow-sm transition"
            >
              <HistoryIcon className="w-4 h-4" />
              Open Past Sessions
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleConfirmSave} className="space-y-6">
      {/* Header + Human-in-the-Loop Gate Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBackClick}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Review &amp; Confirm Face Attendance
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {scanResult.class_name} • {scanResult.session_date} • Nothing is saved until you tap Confirm.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-gov-50 border border-gov-100 px-3.5 py-1.5 text-xs font-bold text-gov-700 self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          Teacher Verification Gate
        </div>
      </div>

      {/* Unrecognized Faces Alert Banner */}
      {unrecognizedFaces.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 flex items-start gap-3 text-amber-950 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-extrabold text-sm">
              {unrecognizedFaces.length} face(s) in the photo did not match anyone enrolled in this class — please review manually.
            </p>
            <p className="text-xs text-amber-800">
              Highlighted in amber on the temporary photo below. You can mark any missing enrolled student Present with 1 tap.
            </p>
          </div>
        </div>
      )}

      {/* Live Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Enrolled
          </p>
          <p className="text-2xl font-extrabold text-slate-900">{counts.total}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Present
          </p>
          <p className="text-2xl font-extrabold text-emerald-900">
            {counts.present}
          </p>
        </div>
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Absent
          </p>
          <p className="text-2xl font-extrabold text-rose-900">
            {counts.absent}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Unrecognized Faces
          </p>
          <p className="text-2xl font-extrabold text-amber-900">
            {counts.unrecognized}
          </p>
        </div>
      </div>

      {/* Transient Browser-Only Photo with 0-1000 Bounding Box Overlays */}
      {activePreviewUrl && (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                Detected Classroom Faces (Temporary Preview)
              </h3>
              <p className="text-xs text-slate-500">
                Green = matched enrolled student • Amber = unrecognized face • Photo is deleted as soon as you confirm.
              </p>
            </div>
            <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
              {scanResult.faces_detected ?? 0} face(s) spotted
            </span>
          </div>

          <div className="flex justify-center bg-slate-950/5 rounded-2xl p-2 sm:p-4 border border-slate-200">
            <div className="relative inline-block max-w-full overflow-hidden rounded-xl shadow-sm bg-slate-900">
              <img
                src={activePreviewUrl}
                alt="Temporary classroom attendance review"
                className="block max-h-[460px] w-auto max-w-full object-contain select-none"
              />

              {/* Matched Student Bounding Boxes */}
              {rosterState
                .filter((s) => s.box_2d)
                .map((s) => {
                  const box = s.box_2d;
                  const labelNearTop = (Number(box.ymin) || 0) < 70;
                  const pct = formatConfidencePercent(s.match_confidence);
                  const isPresent = s.status === "present";

                  return (
                    <div
                      key={`box-${s.student_id}`}
                      style={computeBoxStyle(box)}
                      className={`absolute pointer-events-none rounded-md border-2 ${
                        isPresent
                          ? "border-emerald-400 bg-emerald-500/15"
                          : "border-slate-300 bg-slate-500/20"
                      }`}
                    >
                      <span
                        className={`absolute left-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap shadow-sm ${
                          labelNearTop ? "top-0.5" : "-top-5"
                        } ${
                          isPresent
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-700 text-white"
                        }`}
                      >
                        {s.full_name}
                        {pct ? ` (${pct})` : ""}
                      </span>
                    </div>
                  );
                })}

              {/* Unrecognized Face Bounding Boxes */}
              {unrecognizedFaces.map((face, idx) => {
                const box = face.box_2d;
                if (!box) return null;
                const labelNearTop = (Number(box.ymin) || 0) < 70;
                return (
                  <div
                    key={`unrec-${face.face_index ?? idx}`}
                    style={computeBoxStyle(box)}
                    className="absolute pointer-events-none rounded-md border-2 border-amber-400 bg-amber-500/15"
                  >
                    <span
                      className={`absolute left-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap bg-amber-600 text-white shadow-sm ${
                        labelNearTop ? "top-0.5" : "-top-5"
                      }`}
                    >
                      Unrecognized Face
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Editable Student Roster List */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Verify Each Enrolled Student
            </h3>
            <p className="text-xs text-slate-500">
              Tap Present or Absent to adjust anyone before saving.
            </p>
          </div>
          {counts.overridden > 0 && (
            <span className="text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1 rounded-full">
              {counts.overridden} manual adjustment(s)
            </span>
          )}
        </div>

        {rosterState.length === 0 ? (
          <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-100">
            No students are enrolled in {scanResult.class_name} yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {rosterState.map((student) => {
              const isPresent = student.status === "present";
              const isOverridden = student.status !== student.initialStatus;
              const pct = formatConfidencePercent(student.match_confidence);

              return (
                <div
                  key={student.student_id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {student.roll_no && (
                        <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                          Roll {student.roll_no}
                        </span>
                      )}
                      <span className="font-extrabold text-sm sm:text-base text-slate-900">
                        {student.full_name}
                      </span>

                      {isOverridden ? (
                        <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                          Manually Overridden
                        </span>
                      ) : student.initialStatus === "present" ? (
                        <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                          Auto-matched{pct ? ` (${pct})` : ""}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                          Not matched in photo
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 1-Tap Present / Absent Toggle Buttons */}
                  <div className="grid grid-cols-2 gap-2 sm:w-56 shrink-0">
                    <button
                      type="button"
                      onClick={() => setStudentStatus(student.student_id, "present")}
                      className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                        isPresent
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                          : "bg-white text-slate-600 border-slate-300 hover:bg-emerald-50 hover:text-emerald-700"
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Present
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentStatus(student.student_id, "absent")}
                      className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                        !isPresent
                          ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                          : "bg-white text-slate-600 border-slate-300 hover:bg-rose-50 hover:text-rose-700"
                      }`}
                    >
                      <UserX className="w-3.5 h-3.5" />
                      Absent
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Session Notes */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-2.5">
        <label className="block font-bold text-base text-slate-900">
          Session Notes (Optional)
        </label>
        <p className="text-xs text-slate-500">
          Add remarks for absent students, unrecognized visitors, or classroom events.
        </p>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g., 1 new student waiting to be added to class roster..."
          className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm leading-relaxed focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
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
          onClick={handleBackClick}
          className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
        >
          Back to Scan
        </button>

        <button
          type="submit"
          disabled={confirming}
          className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-md shadow-emerald-600/20 transition disabled:opacity-60"
        >
          {confirming ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Saving &amp; Clearing Photo...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              Confirm &amp; Save Attendance
            </>
          )}
        </button>
      </div>
    </form>
  );
}
