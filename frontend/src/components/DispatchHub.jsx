import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History as HistoryIcon,
  MessageCircle,
  MessageSquareText,
  PlusCircle,
  Send,
} from "lucide-react";
import GovPortalSimulator from "./GovPortalSimulator";

export default function DispatchHub({
  report,
  dispatch,
  onCaptureNew,
  onViewHistory,
}) {
  const [copiedSms, setCopiedSms] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);

  const portalData = dispatch?.portal_payload || {};
  const smsNumber = dispatch?.sms_number || "15544";
  const smsBody = dispatch?.sms_body || "";
  const smsUri = dispatch?.sms_uri || `sms:${smsNumber}`;
  const whatsappText = dispatch?.whatsapp_text || "";
  const whatsappUri = dispatch?.whatsapp_uri || "https://wa.me/";
  const bookmarkletJs = dispatch?.bookmarklet_js || "";

  async function copyText(text, setFlag) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setFlag(true);
    setTimeout(() => setFlag(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Confirmed Celebration & Quick Summary Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7 text-emerald-100" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                Confirmed &amp; Saved to Digital Ledger
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                Official Omnichannel Dispatch Ready
              </h2>
              <p className="text-sm text-emerald-50 mt-0.5">
                {portalData.school_name || "GPS Rampur"} •{" "}
                {portalData.class_name || "Class 4 & 5"} • Date:{" "}
                <span className="font-semibold">
                  {portalData.report_date || report?.report_date || "Today"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[78px]">
              <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                Present
              </p>
              <p className="text-lg font-extrabold">
                {portalData.total_present ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[78px]">
              <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                Absent
              </p>
              <p className="text-lg font-extrabold">
                {portalData.total_absent ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center min-w-[78px]">
              <p className="text-[10px] uppercase tracking-wider text-emerald-100 font-bold">
                MDM Meals
              </p>
              <p className="text-lg font-extrabold">
                {portalData.mid_day_meal_count ?? 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Panel A: Live Government Portal Auto-Fill Simulator */}
      <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-5 sm:p-6">
        <GovPortalSimulator
          portalData={portalData}
          bookmarkletJs={bookmarkletJs}
        />
      </section>

      {/* Panels B & C Side-by-Side on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel B: Daily MDM Toll-Free SMS */}
        <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gov-700 text-white text-xs font-extrabold">
                  B
                </span>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    Daily MDM Toll-Free SMS
                  </h3>
                  <p className="text-xs text-slate-500">
                    Exact PM-POSHAN code formatted for short code{" "}
                    <strong className="text-slate-800">{smsNumber}</strong>
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full shrink-0">
                <Clock className="w-3 h-3" />
                Before 1:00 PM
              </span>
            </div>

            <div className="rounded-2xl bg-slate-900 text-emerald-300 p-4 font-mono text-sm sm:text-base tracking-wide break-all shadow-inner">
              {smsBody}
            </div>

            <p className="text-xs text-slate-500">
              Recipient: <strong className="text-slate-700">{smsNumber}</strong> (Toll-Free
              Mid-Day Meal Reporting Gateway)
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => copyText(smsBody, setCopiedSms)}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-sm transition"
            >
              {copiedSms ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  SMS Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy SMS Text
                </>
              )}
            </button>

            <a
              href={smsUri}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-sm shadow-sm transition"
            >
              <MessageSquareText className="w-4 h-4" />
              Open SMS App ({smsNumber})
            </a>
          </div>
        </section>

        {/* Panel C: CRC / BEO WhatsApp Compliance Summary */}
        <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
                C
              </span>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  CRC / BEO WhatsApp Compliance Summary
                </h3>
                <p className="text-xs text-slate-500">
                  Ready-to-post daily bulletin for your Cluster &amp; Block WhatsApp group
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#E7FFDB] border border-emerald-200 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed font-medium shadow-inner">
              {whatsappText}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => copyText(whatsappText, setCopiedWa)}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-sm transition"
            >
              {copiedWa ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  Bulletin Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy for WhatsApp
                </>
              )}
            </button>

            <a
              href={whatsappUri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              Share on WhatsApp
            </a>
          </div>
        </section>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onViewHistory}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm transition"
        >
          <HistoryIcon className="w-4 h-4" />
          View All Saved Reports
        </button>

        <button
          type="button"
          onClick={onCaptureNew}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-sm shadow-sm transition"
        >
          <PlusCircle className="w-4 h-4" />
          Capture Another Daily Report
        </button>
      </div>
    </div>
  );
}
