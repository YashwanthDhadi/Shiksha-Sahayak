import React, { useEffect, useState } from "react";
import { History as HistoryIcon, ScanFace, Users } from "lucide-react";
import FaceCapture from "./FaceCapture";
import FaceHistory from "./FaceHistory";
import FaceReview from "./FaceReview";
import StudentRoster from "./StudentRoster";
import { getDefaultClassName } from "./faceUtils";

export default function FaceAttendanceHub({ profile }) {
  const [subView, setSubView] = useState("scan");
  const [selectedClass, setSelectedClass] = useState(
    getDefaultClassName(profile?.class_assigned)
  );
  const [scanDraft, setScanDraft] = useState(null);

  useEffect(() => {
    return () => {
      if (scanDraft?.previewUrl) {
        URL.revokeObjectURL(scanDraft.previewUrl);
      }
    };
  }, [scanDraft]);

  function switchSubView(nextView) {
    if (nextView !== "scan" && scanDraft?.previewUrl) {
      URL.revokeObjectURL(scanDraft.previewUrl);
      setScanDraft(null);
    }
    setSubView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleScanComplete(resultDraft) {
    if (scanDraft?.previewUrl && scanDraft.previewUrl !== resultDraft?.previewUrl) {
      URL.revokeObjectURL(scanDraft.previewUrl);
    }
    setScanDraft(resultDraft);
    setSubView("scan");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleBackToCapture() {
    if (scanDraft?.previewUrl) {
      URL.revokeObjectURL(scanDraft.previewUrl);
    }
    setScanDraft(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const subNavItems = [
    { id: "scan", label: "Scan Class", icon: ScanFace },
    { id: "roster", label: "Class Roster & Photos", icon: Users },
    { id: "history", label: "Past Sessions", icon: HistoryIcon },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Bar inside Face Attendance */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-2 shadow-sm flex flex-wrap items-center gap-2">
        {subNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = subView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchSubView(item.id)}
              className={`flex-1 min-w-[140px] min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                isActive
                  ? "bg-gov-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {subView === "scan" && !scanDraft && (
        <FaceCapture
          profile={profile}
          selectedClass={selectedClass}
          onSelectClass={setSelectedClass}
          onScanComplete={handleScanComplete}
          onGoToRoster={() => switchSubView("roster")}
        />
      )}

      {subView === "scan" && scanDraft && (
        <FaceReview
          profile={profile}
          draft={scanDraft}
          onBack={handleBackToCapture}
          onScanAnother={handleBackToCapture}
          onOpenHistory={() => switchSubView("history")}
        />
      )}

      {subView === "roster" && (
        <StudentRoster
          profile={profile}
          selectedClass={selectedClass}
          onSelectClass={setSelectedClass}
          onGoToScan={() => switchSubView("scan")}
        />
      )}

      {subView === "history" && (
        <FaceHistory
          profile={profile}
          selectedClass={selectedClass}
          onSelectClass={setSelectedClass}
          onGoToScan={() => switchSubView("scan")}
        />
      )}
    </div>
  );
}
