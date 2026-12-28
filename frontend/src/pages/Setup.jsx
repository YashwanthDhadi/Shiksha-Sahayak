import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Phone, Save, Users } from "lucide-react";
import { saveTeacherProfile } from "../lib/api";

export default function Setup({ profile, onProfileSaved, onBackToCapture }) {
  const [form, setForm] = useState({
    id: profile?.id || "demo-priya",
    full_name: profile?.full_name || "Priya Sharma",
    school_name: profile?.school_name || "GPS Rampur",
    school_udise_code: profile?.school_udise_code || "09240105402",
    class_assigned: profile?.class_assigned || "Class 4 & 5",
    roll_strength: profile?.roll_strength ?? 40,
    mdm_toll_free_number: profile?.mdm_toll_free_number || "15544",
    language_preference: profile?.language_preference || "en",
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile) {
      setForm({
        id: profile.id || "demo-priya",
        full_name: profile.full_name || "",
        school_name: profile.school_name || "",
        school_udise_code: profile.school_udise_code || "",
        class_assigned: profile.class_assigned || "",
        roll_strength: profile.roll_strength ?? 40,
        mdm_toll_free_number: profile.mdm_toll_free_number || "15544",
        language_preference: profile.language_preference || "en",
      });
    }
  }, [profile]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSavedNotice("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSavedNotice("");

    const parsedStrength = parseInt(form.roll_strength, 10);
    if (Number.isNaN(parsedStrength) || parsedStrength < 1) {
      setError("Total Enrolled Roll Strength must be at least 1 student.");
      return;
    }

    setSaving(true);
    try {
      const updated = await saveTeacherProfile({
        ...form,
        roll_strength: parsedStrength,
      });
      onProfileSaved(updated);
      setSavedNotice("School & classroom details saved! Daily checks will use these totals.");
    } catch (err) {
      setError(err.message || "Could not save your school profile right now.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gov-50 text-gov-700 flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Teacher &amp; School Setup
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Set your UDISE+ code and enrolled roll strength once so every daily report is
                checked and formatted automatically.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Teacher Full Name
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
                placeholder="e.g., Priya Sharma"
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                School Name
              </label>
              <input
                type="text"
                value={form.school_name}
                onChange={(e) => updateField("school_name", e.target.value)}
                placeholder="e.g., GPS Rampur"
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                11-Digit School UDISE+ Code
              </label>
              <input
                type="text"
                value={form.school_udise_code}
                onChange={(e) => updateField("school_udise_code", e.target.value)}
                placeholder="e.g., 09240105402"
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono tracking-wide focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                Used automatically in your Portal Auto-Fill and Daily MDM SMS.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Assigned Class / Multigrade Room
              </label>
              <input
                type="text"
                value={form.class_assigned}
                onChange={(e) => updateField("class_assigned", e.target.value)}
                placeholder="e.g., Class 4 & 5"
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-saffron-600" />
                  Total Enrolled Roll Strength
                </span>
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={form.roll_strength}
                onChange={(e) => updateField("roll_strength", e.target.value)}
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                We check Present + Absent against this number every day to prevent mistakes.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-emerald-600" />
                  MDM Toll-Free SMS Number
                </span>
              </label>
              <input
                type="text"
                value={form.mdm_toll_free_number}
                onChange={(e) => updateField("mdm_toll_free_number", e.target.value)}
                placeholder="15544"
                required
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                Default state PM-POSHAN toll-free short code is 15544.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Preferred Classroom Language
            </label>
            <select
              value={form.language_preference}
              onChange={(e) => updateField("language_preference", e.target.value)}
              className="w-full sm:w-80 min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="hinglish">Hinglish (Hindi + English)</option>
              <option value="tenglish">Tenglish (Telugu + English)</option>
            </select>
            <p className="text-xs text-slate-500 mt-1">
              Voice notes and written updates are accepted in English, Hindi, Telugu, Hinglish, and
              Tenglish (Telugu-English) regardless of your default selection.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
            {onBackToCapture && (
              <button
                type="button"
                onClick={onBackToCapture}
                className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition"
              >
                Go to Daily Capture
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving Details..." : "Save School Details"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
