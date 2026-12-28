import React, { useEffect, useState } from "react";
import {
  BookOpenCheck,
  Camera,
  CheckCircle2,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  ensureSupabaseReady,
  isCloudAuthConfigured,
  signInAsDemoTeacher,
  signInWithEmail,
  signUpWithEmail,
} from "../lib/supabaseClient";

export default function Login({ onAuthenticated }) {
  const [mode, setMode] = useState("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cloudAuthEnabled, setCloudAuthEnabled] = useState(() => isCloudAuthConfigured());

  useEffect(() => {
    let mounted = true;
    ensureSupabaseReady().then((ready) => {
      if (mounted) setCloudAuthEnabled(ready);
    });
    return () => {
      mounted = false;
    };
  }, []);

  async function handleDemoEntry() {
    setError("");
    setLoading(true);
    try {
      const session = signInAsDemoTeacher();
      await onAuthenticated(session);
    } catch (err) {
      setError(err.message || "Unable to open demo account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session =
        mode === "signin"
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password, fullName);
      await onAuthenticated(session);
    } catch (err) {
      setError(err.message || "Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF7]">
      <div className="h-1.5 w-full tricolor-bar" />

      <div className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-saffron-100 border border-saffron-200 px-3.5 py-1.5 text-xs font-semibold text-saffron-700">
              <Sparkles className="w-3.5 h-3.5" />
              Built for Indian Government School Teachers
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gov-700 text-white flex items-center justify-center shadow-md">
                  <BookOpenCheck className="w-7 h-7" />
                </div>
                <div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                    Shiksha Sahayak
                  </h1>
                  <p className="text-sm font-medium text-gov-700">
                    Capture Once. Dispatch Everywhere.
                  </p>
                </div>
              </div>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed pt-1">
                Turn a quick register photo or a 15-second Hinglish voice update into
                verified attendance and Mid-Day Meal reports—ready for your State Portal,
                Toll-Free MDM SMS, and Cluster WhatsApp group.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-saffron-50 text-saffron-600 flex items-center justify-center mb-2.5">
                  <Camera className="w-5 h-5" />
                </div>
                <p className="font-bold text-sm text-slate-900">1. Snap or Speak</p>
                <p className="text-xs text-slate-600 mt-1">
                  Register photo, Hinglish voice note, or quick text for multigrade classes.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-gov-50 text-gov-700 flex items-center justify-center mb-2.5">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="font-bold text-sm text-slate-900">2. Verify & Edit</p>
                <p className="text-xs text-slate-600 mt-1">
                  Catches roll mismatches, meal errors &amp; 3-day RTE absences before submission.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2.5">
                  <Send className="w-5 h-5" />
                </div>
                <p className="font-bold text-sm text-slate-900">3. Zero Re-entry</p>
                <p className="text-xs text-slate-600 mt-1">
                  1-click Government Portal Auto-Fill, Toll-Free MDM SMS &amp; CRC WhatsApp.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-500 bg-white/70 border border-slate-200/70 rounded-xl p-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Teacher Always in Control:</strong> Nothing is saved or sent without
                your review. Portal Auto-Fill runs strictly inside your browser and never
                asks for government portal passwords.
              </span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-200/80 p-6 sm:p-8 space-y-6">
              {/* 1-Click Demo CTA */}
              <div className="rounded-2xl bg-gradient-to-br from-saffron-50 via-orange-50 to-amber-50 border border-saffron-200 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-saffron-700">
                    Instant Classroom Preview
                  </span>
                  <span className="text-[11px] font-semibold bg-white text-saffron-700 px-2.5 py-0.5 rounded-full border border-saffron-200">
                    GPS Rampur • Class 4 &amp; 5
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  Try the complete attendance &amp; Mid-Day Meal workflow right away with
                  pre-configured multigrade school details.
                </p>
                <button
                  type="button"
                  onClick={handleDemoEntry}
                  disabled={loading}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 active:scale-[0.99] text-white font-bold text-base px-5 py-3 shadow-md shadow-saffron-600/20 transition cursor-pointer disabled:opacity-60"
                >
                  <UserCheck className="w-5 h-5" />
                  Continue as Teacher Priya (Demo)
                </button>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                  Or sign in with email
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              {/* Sign In / Sign Up Switch */}
              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError("");
                  }}
                  className={`py-2.5 text-sm font-semibold rounded-lg transition ${
                    mode === "signin"
                      ? "bg-white text-gov-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Teacher Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError("");
                  }}
                  className={`py-2.5 text-sm font-semibold rounded-lg transition ${
                    mode === "signup"
                      ? "bg-white text-gov-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Teacher Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Priya Sharma"
                      required
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    School or Personal Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher@school.edu.in"
                    required
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    required
                    minLength={6}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 font-medium">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-sm px-5 py-3 shadow-sm transition disabled:opacity-60"
                >
                  {loading
                    ? "Signing you in..."
                    : mode === "signin"
                    ? "Sign In to My Classroom"
                    : "Create Teacher Account"}
                </button>
              </form>

              <p className="text-[11px] text-center text-slate-400">
                {cloudAuthEnabled
                  ? "Connected to secure cloud teacher sign-in."
                  : "Running in quick local classroom mode — your profile & confirmed reports stay saved on this device."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
