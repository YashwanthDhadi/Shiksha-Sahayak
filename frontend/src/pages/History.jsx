import React, { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  Loader2,
  PlusCircle,
  RefreshCw,
  Zap,
} from "lucide-react";
import { getConfirmedReports } from "../lib/api";

const INPUT_LABELS = {
  photo: "Register Photo",
  voice: "Voice Note",
  text: "Written Update",
  multimodal: "Photo + Voice/Note",
};

export default function History({
  profile,
  onOpenDispatch,
  onStartCapture,
}) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadReports() {
    setLoading(true);
    setError("");
    try {
      const data = await getConfirmedReports(profile?.id || "demo-priya");
      setReports(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.message ||
          "Could not load your past reports right now. Please refresh."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, [profile?.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Confirmed Report History
          </h2>
          <p className="text-sm text-slate-600">
            Audit-ready log of every verified attendance &amp; Mid-Day Meal report for{" "}
            <strong className="text-slate-800">
              {profile?.school_name || "GPS Rampur"}
            </strong>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadReports}
            disabled={loading}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onStartCapture}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-xs sm:text-sm shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            New Report
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-500 gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-gov-700" />
          <p className="text-sm font-semibold">Loading your saved classroom reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-saffron-50 text-saffron-600 flex items-center justify-center mx-auto">
            <ClipboardList className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-extrabold text-lg text-slate-900">
              No Confirmed Reports Yet
            </h3>
            <p className="text-sm text-slate-600">
              Capture today&rsquo;s attendance register photo, voice note, or try a 1-click demo
              scenario to see your confirmed reports saved here.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartCapture}
            className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-sm shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            Capture Today&rsquo;s Report
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((item) => {
            const data = item.extracted_json || {};
            const flags = Array.isArray(item.flags) ? item.flags : [];
            const absentList = Array.isArray(data.absent_students)
              ? data.absent_students
              : [];
            const channelLabel =
              INPUT_LABELS[item.input_type] || "Classroom Update";

            return (
              <div
                key={item.id}
                className="rounded-3xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                        <CalendarDays className="w-4 h-4 text-gov-700" />
                        {item.report_date || data.report_date}
                      </span>
                      <span className="text-xs font-bold bg-gov-50 text-gov-700 border border-gov-100 px-2.5 py-0.5 rounded-full">
                        {data.class_name || profile?.class_assigned || "Class 4 & 5"}
                      </span>
                      <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                        {channelLabel}
                      </span>
                    </div>
                    {data.notes && (
                      <p className="text-xs sm:text-sm text-slate-600 pt-0.5">
                        {data.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDispatch(item)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-xs sm:text-sm shadow-sm transition shrink-0"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    Open Dispatch &amp; Portal Auto-Fill
                  </button>
                </div>

                {/* Counts Row */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Present
                    </p>
                    <p className="text-lg font-extrabold text-emerald-950">
                      {data.total_present ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Absent
                    </p>
                    <p className="text-lg font-extrabold text-rose-950">
                      {data.total_absent ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-saffron-50 border border-saffron-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-saffron-700">
                      Meals Served
                    </p>
                    <p className="text-lg font-extrabold text-saffron-950">
                      {data.mid_day_meal_count ?? 0}
                    </p>
                  </div>
                  <div className="hidden sm:block rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Attendance
                    </p>
                    <p className="text-lg font-extrabold text-slate-900">
                      {item.dispatch?.portal_payload?.attendance_pct ?? 0}%
                    </p>
                  </div>
                </div>

                {/* Flags & Absentee Badges */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {flags.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      All Checks Passed
                    </span>
                  ) : (
                    flags.map((flag, idx) => {
                      const isError = flag.severity === "error";
                      const isWelfare = flag.severity === "welfare";
                      const style = isError
                        ? "bg-red-50 text-red-700 border-red-200"
                        : isWelfare
                        ? "bg-purple-50 text-purple-800 border-purple-200"
                        : "bg-amber-50 text-amber-800 border-amber-200";
                      const Icon = isError
                        ? AlertOctagon
                        : isWelfare
                        ? HeartHandshake
                        : AlertTriangle;
                      return (
                        <span
                          key={`${flag.code || idx}-${idx}`}
                          className={`inline-flex items-center gap-1 text-xs font-bold border px-2.5 py-1 rounded-full ${style}`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          {flag.message}
                        </span>
                      );
                    })
                  )}

                  {absentList.length > 0 && (
                    <span className="text-xs text-slate-500 font-medium ml-auto">
                      Absent:{" "}
                      <strong className="text-slate-700">
                        {absentList.map((s) => s.name).join(", ")}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
