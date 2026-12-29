import React, { useEffect, useState } from "react";
import {
  BookOpenCheck,
  Building2,
  Camera,
  History as HistoryIcon,
  Loader2,
  LogOut,
  ScanFace,
  Send,
} from "lucide-react";
import DispatchHub from "./components/DispatchHub";
import Capture from "./pages/Capture";
import FaceAttendanceHub from "./pages/face/FaceAttendanceHub";
import History from "./pages/History";
import Login from "./pages/Login";
import Review from "./pages/Review";
import Setup from "./pages/Setup";
import { getTeacherProfile, saveTeacherProfile } from "./lib/api";
import { getActiveSession, signOutTeacher } from "./lib/supabaseClient";

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [activeView, setActiveView] = useState("capture");
  const [extractDraft, setExtractDraft] = useState(null);
  const [confirmedState, setConfirmedState] = useState(null);

  async function loadProfileForSession(userSession) {
    try {
      const fetched = await getTeacherProfile(userSession.teacherId);
      if (userSession.displayName && fetched.full_name === "Priya Sharma" && !userSession.isDemo) {
        const updated = await saveTeacherProfile({
          ...fetched,
          id: userSession.teacherId,
          full_name: userSession.displayName,
        });
        setProfile(updated);
      } else {
        setProfile(fetched);
      }
    } catch {
      setProfile({
        id: userSession.teacherId,
        full_name: userSession.displayName || "Priya Sharma",
        school_name: "GPS Rampur",
        school_udise_code: "09240105402",
        class_assigned: "Class 4 & 5",
        roll_strength: 40,
        mdm_toll_free_number: "15544",
        language_preference: "en",
      });
    }
  }

  useEffect(() => {
    let mounted = true;
    async function restore() {
      const active = await getActiveSession();
      if (mounted && active) {
        setSession(active);
        await loadProfileForSession(active);
      }
      if (mounted) {
        setInitializing(false);
      }
    }
    restore();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleAuthenticated(newSession) {
    setSession(newSession);
    await loadProfileForSession(newSession);
    setActiveView(newSession.needsSetup ? "setup" : "capture");
  }

  async function handleSignOut() {
    await signOutTeacher();
    setSession(null);
    setProfile(null);
    setExtractDraft(null);
    setConfirmedState(null);
    setActiveView("capture");
  }

  function handleExtracted(result) {
    setExtractDraft(result);
    setActiveView("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleConfirmed(response) {
    setConfirmedState({
      report: response.report,
      dispatch: response.dispatch,
    });
    setExtractDraft(null);
    setActiveView("dispatch");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenHistoryDispatch(savedReport) {
    setConfirmedState({
      report: savedReport,
      dispatch: savedReport.dispatch,
    });
    setActiveView("dispatch");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFBF7]">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-saffron-600" />
          <p className="text-sm font-semibold">Opening Shiksha Sahayak...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Login onAuthenticated={handleAuthenticated} />;
  }

  const navItems = [
    { id: "capture", label: "Capture", icon: Camera },
    { id: "face", label: "Face Attendance", icon: ScanFace },
    ...(confirmedState
      ? [{ id: "dispatch", label: "Dispatch Hub", icon: Send }]
      : []),
    { id: "history", label: "History", icon: HistoryIcon },
    { id: "setup", label: "School Setup", icon: Building2 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF7]">
      {/* Subtle Top Tricolor Strip */}
      <div className="h-1.5 w-full tricolor-bar" />

      {/* Main Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView("capture")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gov-700 text-white flex items-center justify-center shadow-sm">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-base sm:text-lg text-slate-900 block leading-none">
                Shiksha Sahayak
              </span>
              <span className="text-[11px] font-semibold text-saffron-700 block mt-0.5">
                {profile?.school_name || "GPS Rampur"}
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeView === item.id ||
                (activeView === "review" && item.id === "capture");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    isActive
                      ? "bg-white text-gov-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Teacher Pill & Sign Out */}
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-bold text-slate-800 leading-tight">
                {profile?.full_name || "Teacher Priya"}
              </p>
              <p className="text-[11px] text-slate-500 leading-tight">
                {session.isDemo ? "Demo Classroom" : session.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-white">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (activeView === "review" && item.id === "capture");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                  isActive
                    ? "bg-gov-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeView === "capture" && (
          <Capture
            profile={profile}
            onExtracted={handleExtracted}
            onOpenSetup={() => setActiveView("setup")}
          />
        )}

        {activeView === "face" && <FaceAttendanceHub profile={profile} />}

        {activeView === "review" && extractDraft && (
          <Review
            profile={profile}
            draft={extractDraft}
            onBack={() => setActiveView("capture")}
            onConfirmed={handleConfirmed}
          />
        )}

        {activeView === "dispatch" && confirmedState && (
          <DispatchHub
            report={confirmedState.report}
            dispatch={confirmedState.dispatch}
            onCaptureNew={() => {
              setExtractDraft(null);
              setActiveView("capture");
            }}
            onViewHistory={() => setActiveView("history")}
          />
        )}

        {activeView === "history" && (
          <History
            profile={profile}
            onOpenDispatch={handleOpenHistoryDispatch}
            onStartCapture={() => setActiveView("capture")}
          />
        )}

        {activeView === "setup" && (
          <Setup
            profile={profile}
            onProfileSaved={(updated) => setProfile(updated)}
            onBackToCapture={() => setActiveView("capture")}
          />
        )}
      </main>

      {/* Calm Footer */}
      <footer className="border-t border-slate-200/70 bg-white/70 py-4 px-4 text-center text-xs text-slate-500">
        Shiksha Sahayak • Zero-Re-entry Daily Compliance Copilot for Indian Government School Teachers
      </footer>
    </div>
  );
}
