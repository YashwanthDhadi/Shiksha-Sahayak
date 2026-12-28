import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Upload, Volume2 } from "lucide-react";

const MULTILINGUAL_PROMPTS = [
  {
    label: "English",
    sample:
      "Today in Class 4 and 5, 38 students are present, 2 absent (Ramesh and Sunita due to fever), and 38 took Mid-Day Meals.",
  },
  {
    label: "Hinglish",
    sample:
      "Aaj Class 4 mein 19 present 1 absent aur Class 5 mein 19 present 1 absent. Total 38 present aur 38 bachchon ne Mid-Day Meal khaya.",
  },
  {
    label: "Hindi (हिन्दी)",
    sample:
      "आज कक्षा 4 और 5 में कुल 38 बच्चे उपस्थित हैं, 2 अनुपस्थित (रमेश और सुनीता बुखार के कारण) और 38 बच्चों ने मध्याह्न भोजन किया।",
  },
  {
    label: "Tenglish (Telugu-English)",
    sample:
      "Iroju Class 4 lo 19 present 1 absent, Class 5 lo 19 present 1 absent. Ramesh ki fever valla absent, total 38 mandhi Mid-Day Meal tinnaru.",
  },
  {
    label: "Telugu (తెలుగు)",
    sample:
      "ఈరోజు 4వ మరియు 5వ తరగతిలో మొత్తం 38 మంది విద్యార్థులు హాజరయ్యారు, 2 మంది రాలేదు (రమేష్ జ్వరం వల్ల), 38 మంది మధ్యాహ్న భోజనం చేశారు.",
  },
];

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function VoiceRecorder({
  audioFile,
  onAudioChange,
  onPromptSelect,
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micError, setMicError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!audioFile) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(audioFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  async function startRecording() {
    setMicError("");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        "Voice recording is not available in this browser. You can upload a recorded audio clip below instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
      const supportedType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || "";

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = (recorder.mimeType || "audio/webm").split(";")[0];
        const ext = mimeType.includes("ogg")
          ? "ogg"
          : mimeType.includes("mp4")
          ? "m4a"
          : "webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const recordedFile = new File([blob], `classroom-voice.${ext}`, {
          type: mimeType,
        });
        onAudioChange(recordedFile);

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setMicError(
        "Microphone permission was not granted. Please allow mic access or upload an audio clip below."
      );
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  function handleFileUpload(e) {
    setMicError("");
    const file = e.target.files?.[0];
    if (file) {
      onAudioChange(file);
    }
  }

  function clearAudio() {
    onAudioChange(null);
    setElapsedSeconds(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-gov-50 text-gov-700 inline-flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </span>
            Speak in Telugu, Hindi, English, Hinglish or Tenglish
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Record a quick 15-second update covering present, absent, meals, and absent student names.
          </p>
        </div>
      </div>

      {/* Record / Stop Controls */}
      <div className="flex flex-wrap items-center gap-3">
        {!isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl bg-gov-700 hover:bg-gov-800 text-white font-bold text-sm shadow-sm transition"
          >
            <Mic className="w-4 h-4" />
            {audioFile ? "Record New Voice Note" : "Tap to Start Recording"}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-md transition"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
            <Square className="w-4 h-4 fill-current" />
            Stop Recording ({formatDuration(elapsedSeconds)})
          </button>
        )}

        <label className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-sm cursor-pointer transition">
          <Upload className="w-4 h-4" />
          Upload Audio Clip
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>

      {micError && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
          {micError}
        </div>
      )}

      {/* Playback Preview */}
      {audioFile && previewUrl && (
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="text-xs font-semibold text-emerald-900 truncate">
                Voice Ready: {audioFile.name}
              </span>
            </div>
            <button
              type="button"
              onClick={clearAudio}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
          <audio controls src={previewUrl} className="w-full h-10" />
        </div>
      )}

      {/* Multilingual Example Prompt Chips */}
      <div className="pt-1 space-y-2">
        <p className="text-xs font-semibold text-slate-500">
          Not sure what to say? Tap an example in English, Hindi, Telugu, Hinglish, or Tenglish:
        </p>
        <div className="flex flex-wrap gap-2">
          {MULTILINGUAL_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onPromptSelect?.(item.sample)}
              className="text-xs font-medium text-gov-700 bg-gov-50 hover:bg-gov-100 border border-gov-100 rounded-full px-3 py-1.5 transition text-left"
              title={item.sample}
            >
              + {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
