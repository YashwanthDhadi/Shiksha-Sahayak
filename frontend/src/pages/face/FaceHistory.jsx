import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { getFaceSession, listFaceSessions } from "../../lib/api";
import { formatConfidencePercent, getSuggestedClasses } from "./faceUtils";

export default function FaceHistory({
  profile,
  selectedClass,
  onSelectClass,
  onGoToScan,
}) {
  const teacherId = profile?.id || "demo-priya";
  const suggestedClasses = getSuggestedClasses(profile?.class_assigned);

  const [classFilter, setClassFilter] = useState(selectedClass || "");
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [expandedId, setExpandedId] = useState("");
  const [loadingDetailId, setLoadingDetailId] = useState("");

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listFaceSessions(teacherId, classFilter.trim());
      const sorted = Array.isArray(data)
        ? [...data].sort((a, b) => {
            const dateCmp = (b.session_date || "").localeCompare(
              a.session_date || ""
            );
            if (dateCmp !== 0) return dateCmp;
            return (b.confirmed_at || b.created_at || "").localeCompare(
              a.confirmed_at || a.created_at || ""
            );
          })
        : [];
      setSessions(sorted);
    } catch (err) {
      setError(
        err.message ||
          "Could not load past face attendance sessions right now."
      );
    } finally {
      setLoading(false);
    }
  }, [teacherId, classFilter]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleToggleExpand(session) {
    if (expandedId === session.id) {
      setExpandedId("");
      return;
    }

    setExpandedId(session.id);

    if (Array.isArray(session.records) && session.records.length > 0) {
      return;
    }

    setLoadingDetailId(session.id);
    try {
      const detailed = await getFaceSession(session.id, teacherId);
      setSessions((prev) =>
        prev.map((item) => (item.id === session.id ? detailed : item))
      );
    } catch {
      // Keep card expanded with empty/fallback state
    } finally {
      setLoadingDetailId("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Past Face Attendance Sessions
          </h2>
          <p className="text-sm text-slate-600">
            Verified attendance history for{" "}
            <strong className="text-slate-800">
              {profile?.school_name || "GPS Rampur"}
            </strong>{" "}
            — attendance records only, zero photos stored.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadSessions}
            disabled={loading}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {onGoToScan && (
            <button
              type="button"
              onClick={onGoToScan}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-xs sm:text-sm shadow-sm transition"
            >
              <ScanFace className="w-4 h-4" />
              Scan Class
            </button>
          )}
        </div>
      </div>

      {/* Class Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <input
          type="text"
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            if (onSelectClass) onSelectClass(e.target.value);
          }}
          placeholder="Filter by class (leave blank for all classes)"
          className="flex-1 min-h-[42px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setClassFilter("")}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              classFilter.trim() === ""
                ? "bg-gov-700 text-white border-gov-700"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:border-gov-300"
            }`}
          >
            All Classes
          </button>
          {suggestedClasses.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => {
                setClassFilter(cls);
                if (onSelectClass) onSelectClass(cls);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                classFilter.trim() === cls
                  ? "bg-gov-700 text-white border-gov-700"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:border-gov-300"
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-gov-700" />
          <p className="text-sm font-semibold">Loading past attendance sessions...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-saffron-50 text-saffron-600 flex items-center justify-center mx-auto">
            <ClipboardCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-extrabold text-lg text-slate-900">
              No Saved Sessions Yet
            </h3>
            <p className="text-sm text-slate-600">
              Scan a classroom group photo and tap Confirm &amp; Save Attendance to record your first session.
            </p>
          </div>
          {onGoToScan && (
            <button
              type="button"
              onClick={onGoToScan}
              className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-sm shadow-sm transition"
            >
              <ScanFace className="w-4 h-4" />
              Start Class Scan
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const isExpanded = expandedId === session.id;
            const isLoadingDetail = loadingDetailId === session.id;
            const records = Array.isArray(session.records) ? session.records : [];

            return (
              <div
                key={session.id}
                className="rounded-3xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                        <CalendarDays className="w-4 h-4 text-gov-700" />
                        {session.session_date}
                      </span>
                      <span className="text-xs font-bold bg-gov-50 text-gov-700 border border-gov-100 px-2.5 py-0.5 rounded-full">
                        {session.class_name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" />
                        No Photo Stored
                      </span>
                    </div>
                    {session.notes && (
                      <p className="text-xs sm:text-sm text-slate-600">
                        {session.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleExpand(session)}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs transition shrink-0"
                  >
                    {isExpanded ? (
                      <>
                        Hide Students
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        View Student Badges
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                {/* Counts Row */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Present
                    </p>
                    <p className="text-lg font-extrabold text-emerald-950">
                      {session.present_count ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Absent
                    </p>
                    <p className="text-lg font-extrabold text-rose-950">
                      {session.absent_count ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                      Unrecognized
                    </p>
                    <p className="text-lg font-extrabold text-amber-950">
                      {session.unrecognized_count ?? 0}
                    </p>
                  </div>
                  <div className="hidden sm:block rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Enrolled
                    </p>
                    <p className="text-lg font-extrabold text-slate-900">
                      {session.total_enrolled ?? 0}
                    </p>
                  </div>
                </div>

                {/* Expandable Per-Student Badges */}
                {isExpanded && (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {isLoadingDetail ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                        <Loader2 className="w-4 h-4 animate-spin text-gov-700" />
                        Loading student attendance badges...
                      </div>
                    ) : records.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No individual student records found for this session.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {records.map((rec) => {
                          const isPresent = rec.status === "present";
                          const pct = formatConfidencePercent(rec.match_confidence);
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
                                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <UserX className="w-3.5 h-3.5 shrink-0" />
                              )}
                              {rec.roll_no ? `#${rec.roll_no} ` : ""}
                              {rec.full_name}
                              <span className="opacity-80">
                                • {isPresent ? "Present" : "Absent"}
                                {isPresent && pct ? ` (${pct})` : ""}
                                {rec.manually_overridden ? " • Manual" : ""}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
