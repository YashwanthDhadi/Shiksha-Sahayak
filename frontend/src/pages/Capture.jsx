import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  HeartHandshake,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import VoiceRecorder from "../components/VoiceRecorder";
import { extractDailyReport } from "../lib/api";

const DEMO_SCENARIOS = [
  {
    id: "clean-multigrade",
    badge: "Scenario 1",
    title: "Clean Multigrade Hinglish Update",
    subtitle: "Class 4 & 5 • 38 Present, 2 Absent, 38 Meals — all checks pass",
    accent: "emerald",
    text: "Aaj GPS Rampur mein Class 4 aur Class 5 mila kar total 38 bachche present hain, 20 boys aur 18 girls. Class 4 mein 19 present aur 1 absent (Ramesh - bukhar). Class 5 mein 19 present aur 1 absent (Sunita - family function). Total 2 absent aur sabhi 38 bachchon ne aaj Mid-Day Meal khaya.",
  },
  {
    id: "tenglish-multigrade",
    badge: "Scenario 2",
    title: "Telugu / Tenglish Multigrade Update",
    subtitle: "Telugu-English voice/text • 38 Present, 2 Absent, 38 Meals",
    accent: "indigo",
    text: "Iroju GPS Rampur Class 4 lo 19 present 1 absent (Ramesh - jwaram), Class 5 lo 19 present 1 absent (Sunita - fever). Boys 20, girls 18. Mottham 38 mandhi Mid-Day Meal tinnaru.",
  },
  {
    id: "roll-meal-mismatch",
    badge: "Scenario 3",
    title: "Roll & Meal Mismatch Demo",
    subtitle: "Triggers Roll Strength warning + Meal error + 1-tap Suggested Note",
    accent: "amber",
    text: "Aaj Class 4 aur 5 mein 36 bachche present hain aur 3 absent hain, ek bachche ka transfer pending hai. Boys 19 aur girls 17 present hain. Aaj Mid-Day Meal 38 bachchon ko khilaya gaya.",
  },
  {
    id: "rte-repeat-absence",
    badge: "Scenario 4",
    title: "RTE Repeat Absence Demo",
    subtitle: "Highlights Ramesh absent again for RTE home follow-up tracking",
    accent: "purple",
    text: "Aaj GPS Rampur Class 4 & 5 mein 37 present aur 3 absent hain (19 boys, 18 girls). Absent bachche: Ramesh (Class 4 - lagatar 3 din se absent, ghar par koi khabar nahi), Meena (Class 4 - medical leave), Mohan (Class 5 - fever). Sabhi 37 bachchon ko Mid-Day Meal serve kiya gaya.",
  },
];

export default function Capture({ profile, onExtracted, onOpenSetup }) {
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [textInput, setTextInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState("");
  const [error, setError] = useState("");

  const photoInputRef = useRef(null);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  function handlePhotoChange(e) {
    setError("");
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
    }
  }

  function clearPhoto() {
    setPhotoFile(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  }

  async function runExtraction({ overrideText = null, demoId = "" } = {}) {
    const finalText = overrideText !== null ? overrideText : textInput;
    const usePhoto = overrideText !== null ? null : photoFile;
    const useAudio = overrideText !== null ? null : audioFile;

    if (!usePhoto && !useAudio && !finalText.trim()) {
      setError(
        "Please upload a register photo, record a voice note, or type a quick update first."
      );
      return;
    }

    setError("");
    setLoading(true);
    setActiveDemoId(demoId);

    try {
      const result = await extractDailyReport({
        teacherId: profile?.id || "demo-priya",
        textInput: finalText.trim(),
        photoFile: usePhoto,
        audioFile: useAudio,
      });
      onExtracted(result);
    } catch (err) {
      setError(
        err.message ||
          "We could not read your update right now. Please try again in a moment."
      );
    } finally {
      setLoading(false);
      setActiveDemoId("");
    }
  }

  function handleQuickDemo(scenario) {
    setPhotoFile(null);
    setAudioFile(null);
    setTextInput(scenario.text);
    runExtraction({ overrideText: scenario.text, demoId: scenario.id });
  }

  function handlePromptChip(sampleText) {
    setTextInput((prev) => (prev.trim() ? `${prev.trim()} ${sampleText}` : sampleText));
    setError("");
  }

  return (
    <div className="space-y-6">
      {/* Classroom Context Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-gov-800 via-gov-700 to-indigo-800 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-saffron-200">
              Daily Classroom Capture
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              Namaste, {profile?.full_name || "Teacher Priya"}
            </h2>
            <p className="text-sm text-indigo-100">
              {profile?.school_name || "GPS Rampur"} • UDISE{" "}
              <span className="font-mono font-semibold text-white">
                {profile?.school_udise_code || "09240105402"}
              </span>{" "}
              • {profile?.class_assigned || "Class 4 & 5"}
            </p>
            <p className="text-xs text-saffron-100/95 font-medium pt-1">
              Languages supported: English • हिन्दी • తెలుగు • Hinglish • Tenglish
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/15 backdrop-blur px-4 py-2.5 text-center border border-white/15">
              <p className="text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">
                Roll Strength
              </p>
              <p className="text-2xl font-extrabold leading-tight">
                {profile?.roll_strength ?? 40}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSetup}
              className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 transition"
            >
              Edit Details
            </button>
          </div>
        </div>
      </div>

      {/* Quick Demo Scenarios for Reliable 1-Click Testing */}
      <div className="rounded-3xl bg-gradient-to-br from-saffron-50/90 via-white to-amber-50/70 border border-saffron-200/80 p-5 shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-saffron-600" />
            <h3 className="font-bold text-sm sm:text-base text-slate-900">
              Quick Demo Scenarios (1-Click Test)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Tap any scenario to load and extract automatically
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {DEMO_SCENARIOS.map((scenario) => {
            const isRunning = loading && activeDemoId === scenario.id;
            const iconMap = {
              emerald: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
              indigo: <Sparkles className="w-4 h-4 text-indigo-600" />,
              amber: <AlertTriangle className="w-4 h-4 text-amber-600" />,
              purple: <HeartHandshake className="w-4 h-4 text-purple-600" />,
            };
            const badgeStyle = {
              emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
              indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
              amber: "bg-amber-50 text-amber-700 border-amber-200",
              purple: "bg-purple-50 text-purple-700 border-purple-200",
            }[scenario.accent];

            return (
              <button
                key={scenario.id}
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo(scenario)}
                className="text-left rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-saffron-300 p-4 shadow-sm transition group disabled:opacity-60 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}
                    >
                      {iconMap[scenario.accent]}
                      {scenario.badge}
                    </span>
                    {isRunning && (
                      <Loader2 className="w-4 h-4 text-saffron-600 animate-spin" />
                    )}
                  </div>
                  <p className="font-bold text-sm text-slate-900 group-hover:text-saffron-700 transition">
                    {scenario.title}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {scenario.subtitle}
                  </p>
                </div>
                <span className="text-xs font-bold text-saffron-600 pt-1">
                  {isRunning ? "Reading classroom update..." : "Run 1-Click Demo →"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Multimodal Capture Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Photo Upload / Camera Card */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-saffron-50 text-saffron-600 inline-flex items-center justify-center">
                <Camera className="w-4 h-4" />
              </span>
              Attendance Register Photo
            </h3>
            <p className="text-xs text-slate-500">
              Snap a clear photo of your handwritten register or daily count sheet (JPG, PNG, WEBP).
            </p>
          </div>

          {!photoFile ? (
            <label className="flex-1 min-h-[170px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-saffron-400 bg-slate-50/70 hover:bg-saffron-50/30 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition">
              <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200 text-saffron-600 flex items-center justify-center mb-3">
                <ImagePlus className="w-6 h-6" />
              </div>
              <span className="text-sm font-bold text-slate-800">
                Tap to Snap or Choose Register Photo
              </span>
              <span className="text-xs text-slate-500 mt-1">
                Works with handwritten registers and multigrade sheets
              </span>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-slate-900/5 border border-slate-200 max-h-56 flex items-center justify-center">
                <img
                  src={photoPreviewUrl}
                  alt="Selected attendance register preview"
                  className="max-h-56 w-auto object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-900 truncate">
                    {photoFile.name}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    {(photoFile.size / 1024).toFixed(0)} KB • Ready to read
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Voice Recorder Card */}
        <VoiceRecorder
          audioFile={audioFile}
          onAudioChange={setAudioFile}
          onPromptSelect={handlePromptChip}
        />
      </div>

      {/* Written Classroom Note Card */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 inline-flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            Quick Written Update (Optional or Standalone)
          </h3>
          {textInput.trim() && (
            <button
              type="button"
              onClick={() => setTextInput("")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700"
            >
              Clear Note
            </button>
          )}
        </div>
        <textarea
          rows={3}
          value={textInput}
          onChange={(e) => {
            setTextInput(e.target.value);
            setError("");
          }}
          placeholder="Type in English, Hindi, Telugu, Hinglish, or Tenglish — e.g., 'Iroju Class 4 & 5 lo 38 present, 2 absent (Ramesh, Sunita), 38 Mid-Day Meals.'"
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-relaxed focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
        />
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3.5 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Primary Extract CTA */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="text-xs sm:text-sm text-slate-600">
          <strong className="text-slate-800">Next Step:</strong> You will review and edit
          every extracted number on the next screen before anything is saved.
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => runExtraction()}
          className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-saffron-600 hover:bg-saffron-700 active:scale-[0.99] text-white font-bold text-base shadow-md shadow-saffron-600/20 transition disabled:opacity-60 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Reading &amp; Checking Totals...
            </>
          ) : (
            <>
              <Wand2 className="w-5 h-5" />
              Extract &amp; Check Report
            </>
          )}
        </button>
      </div>
    </div>
  );
}
