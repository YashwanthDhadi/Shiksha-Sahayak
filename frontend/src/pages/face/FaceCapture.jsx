import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Loader2,
  ScanFace,
  ShieldCheck,
  Trash2,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { listStudents, scanFaceAttendance } from "../../lib/api";
import {
  getDefaultClassName,
  getSuggestedClasses,
  getTodayIsoDate,
} from "./faceUtils";

export default function FaceCapture({
  profile,
  selectedClass,
  onSelectClass,
  onScanComplete,
  onGoToRoster,
}) {
  const teacherId = profile?.id || "demo-priya";
  const suggestedClasses = getSuggestedClasses(profile?.class_assigned);

  const [className, setClassName] = useState(
    selectedClass || getDefaultClassName(profile?.class_assigned)
  );
  const [sessionDate, setSessionDate] = useState(getTodayIsoDate());

  const [classStudents, setClassStudents] = useState([]);
  const [loadingRoster, setLoadingRoster] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef("");
  const handedOffRef = useRef(false);

  useEffect(() => {
    if (selectedClass && selectedClass !== className) {
      setClassName(selectedClass);
    }
  }, [selectedClass]);

  useEffect(() => {
    let active = true;
    async function fetchClassCount() {
      const trimmed = className.trim();
      if (!trimmed) {
        setClassStudents([]);
        return;
      }
      setLoadingRoster(true);
      try {
        const list = await listStudents(teacherId, trimmed);
        if (active) {
          setClassStudents(Array.isArray(list) ? list : []);
        }
      } catch {
        if (active) setClassStudents([]);
      } finally {
        if (active) setLoadingRoster(false);
      }
    }
    fetchClassCount();
    return () => {
      active = false;
    };
  }, [teacherId, className]);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  // Clean stream and transient browser preview URL on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      if (!handedOffRef.current && previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  function replacePreview(file) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }
    if (!file) {
      setPhotoFile(null);
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    handedOffRef.current = false;
    setPhotoFile(file);
    setPreviewUrl(url);
  }

  async function handleStartCamera() {
    setCameraError("");
    setError("");
    replacePreview(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        "Live camera is not supported in this browser. Please upload a classroom photo instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        "Could not access the device camera. Please allow camera permission or upload a classroom group photo."
      );
      stopCameraStream();
    }
  }

  function handleTakeSnapshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera is still warming up. Please try again in a second.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Could not capture snapshot. Please try again.");
          return;
        }
        const capturedFile = new File([blob], "classroom-snapshot.jpg", {
          type: "image/jpeg",
        });
        stopCameraStream();
        replacePreview(capturedFile);
      },
      "image/jpeg",
      0.92
    );
  }

  function handleFileSelected(e) {
    setError("");
    setCameraError("");
    stopCameraStream();
    const file = e.target.files?.[0];
    if (file) {
      replacePreview(file);
    }
  }

  function clearPhoto() {
    replacePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleScanSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedClass = className.trim();
    if (!trimmedClass) {
      setError("Please select or enter a class name before scanning.");
      return;
    }
    if (!photoFile) {
      setError("Please take a classroom photo or upload a group photo first.");
      return;
    }

    setScanning(true);
    try {
      const scanResult = await scanFaceAttendance({
        teacherId,
        className: trimmedClass,
        sessionDate,
        file: photoFile,
      });
      handedOffRef.current = true;
      onScanComplete({
        scanResult,
        previewUrl: previewUrlRef.current,
      });
    } catch (err) {
      setError(
        err.message ||
          "Could not scan the classroom photo right now. Please try again."
      );
    } finally {
      setScanning(false);
    }
  }

  const enrolledWithScans = classStudents.filter(
    (s) => (s.embedding_count || 0) > 0
  ).length;

  return (
    <form onSubmit={handleScanSubmit} className="space-y-6">
      {/* Privacy Notice Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-gov-800 via-gov-700 to-indigo-800 text-white p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-saffron-200 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Privacy-First Classroom Check-In
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold">
            Take or Upload Today&rsquo;s Classroom Photo
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100">
            Temporary classroom photo (deleted immediately) — kept only in your browser for your review, never saved to the server.
          </p>
        </div>

        <div className="rounded-2xl bg-white/15 border border-white/20 px-4 py-2.5 text-center shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">
            Profiles Ready
          </p>
          <p className="text-xl font-extrabold">
            {loadingRoster ? "..." : `${enrolledWithScans}/${classStudents.length}`}
          </p>
        </div>
      </div>

      {/* Class & Date Selection */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Select Class
            </label>
            <input
              type="text"
              value={className}
              onChange={(e) => {
                setClassName(e.target.value);
                if (onSelectClass) onSelectClass(e.target.value);
              }}
              placeholder="e.g., Class 4"
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {suggestedClasses.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setClassName(cls);
                    if (onSelectClass) onSelectClass(cls);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                    className.trim() === cls
                      ? "bg-gov-700 text-white border-gov-700"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-gov-300"
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Attendance Date
            </label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
            <p className="text-xs text-slate-500">
              Defaults to today. Matching checks only students enrolled in{" "}
              <strong className="text-slate-700">{className.trim() || "this class"}</strong>.
            </p>
          </div>
        </div>

        {!loadingRoster && classStudents.length === 0 && className.trim() && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-amber-900">
              <Users className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <p className="font-bold">
                  No students enrolled in &ldquo;{className.trim()}&rdquo; yet.
                </p>
                <p className="text-amber-800">
                  Add students and 1–4 solo photos first so the scan can match them.
                </p>
              </div>
            </div>
            {onGoToRoster && (
              <button
                type="button"
                onClick={onGoToRoster}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition"
              >
                Open Class Roster &amp; Photos
              </button>
            )}
          </div>
        )}
      </div>

      {/* Camera OR Upload Card */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Classroom Group Photo
            </h3>
            <p className="text-xs text-slate-500">
              Use your live device camera or upload a photo showing the children seated in class.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={handleStartCamera}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-xs sm:text-sm shadow-sm transition"
              >
                <Video className="w-4 h-4" />
                Use Live Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCameraStream}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm transition"
              >
                <VideoOff className="w-4 h-4" />
                Close Camera
              </button>
            )}

            <label className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-saffron-300 bg-saffron-50 hover:bg-saffron-100 text-saffron-800 font-bold text-xs sm:text-sm cursor-pointer transition">
              <ImagePlus className="w-4 h-4" />
              Upload Group Photo
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {cameraError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-900 font-medium">
            {cameraError}
          </div>
        )}

        {cameraActive && (
          <div className="rounded-2xl bg-slate-950 p-3 space-y-3">
            <div className="relative rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[380px]">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="max-h-[380px] w-auto max-w-full object-contain"
              />
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleTakeSnapshot}
                className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-sm shadow-md transition"
              >
                <Camera className="w-5 h-5" />
                Take Classroom Photo
              </button>
            </div>
          </div>
        )}

        {!cameraActive && !previewUrl && (
          <label className="min-h-[210px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-saffron-400 bg-slate-50/70 hover:bg-saffron-50/30 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition">
            <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-slate-200 text-saffron-600 flex items-center justify-center mb-3">
              <Camera className="w-7 h-7" />
            </div>
            <span className="text-sm sm:text-base font-bold text-slate-800">
              Tap to Upload Group Photo or Use Live Camera Above
            </span>
            <span className="text-xs text-slate-500 mt-1 max-w-md">
              Temporary classroom photo (deleted immediately) — stays only in your browser for review.
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
            />
          </label>
        )}

        {!cameraActive && previewUrl && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3 sm:p-4 space-y-3">
            <div className="rounded-xl overflow-hidden bg-slate-900/5 border border-slate-200 flex items-center justify-center max-h-[360px]">
              <img
                src={previewUrl}
                alt="Temporary classroom preview"
                className="max-h-[360px] w-auto max-w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-emerald-900">
                  {photoFile?.name || "classroom-photo.jpg"}
                </p>
                <p className="text-emerald-700">
                  Browser-only preview ready • Temporary classroom photo (deleted immediately after review)
                </p>
              </div>
              <button
                type="button"
                onClick={clearPhoto}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Photo
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Primary Scan CTA */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="text-xs sm:text-sm text-slate-600">
          <strong className="text-slate-800">Human Verification Gate:</strong>{" "}
          Nothing is saved automatically. You will verify every face and student on the next screen.
        </div>
        <button
          type="submit"
          disabled={scanning || !photoFile}
          className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-base shadow-md shadow-saffron-600/20 transition disabled:opacity-50 shrink-0"
        >
          {scanning ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Scanning Classroom Faces...
            </>
          ) : (
            <>
              <ScanFace className="w-5 h-5" />
              Scan Classroom Photo
            </>
          )}
        </button>
      </div>
    </form>
  );
}
