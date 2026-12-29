import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  createStudent,
  deleteStudent,
  enrollStudentFaces,
  listStudents,
} from "../../lib/api";
import { getDefaultClassName, getSuggestedClasses } from "./faceUtils";

export default function StudentRoster({
  profile,
  selectedClass,
  onSelectClass,
  onGoToScan,
}) {
  const teacherId = profile?.id || "demo-priya";
  const suggestedClasses = getSuggestedClasses(profile?.class_assigned);

  const [classFilter, setClassFilter] = useState(
    selectedClass || getDefaultClassName(profile?.class_assigned)
  );
  const [showAllClasses, setShowAllClasses] = useState(false);

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Add student form state
  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [newStudentClass, setNewStudentClass] = useState(
    selectedClass || getDefaultClassName(profile?.class_assigned)
  );
  const [adding, setAdding] = useState(false);
  const [formNotice, setFormNotice] = useState("");

  // Per-student upload & delete state
  const [uploadingId, setUploadingId] = useState("");
  const [studentFeedback, setStudentFeedback] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    if (selectedClass && selectedClass !== classFilter) {
      setClassFilter(selectedClass);
      setNewStudentClass(selectedClass);
    }
  }, [selectedClass]);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const queryClass = showAllClasses ? "" : classFilter.trim();
      const data = await listStudents(teacherId, queryClass);
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.message ||
          "Could not load your class roster right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [teacherId, classFilter, showAllClasses]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  function handleClassPick(cls) {
    setShowAllClasses(false);
    setClassFilter(cls);
    setNewStudentClass(cls);
    if (onSelectClass) {
      onSelectClass(cls);
    }
  }

  async function handleAddStudent(e) {
    e.preventDefault();
    setError("");
    setFormNotice("");

    const trimmedName = fullName.trim();
    const trimmedClass = newStudentClass.trim();

    if (!trimmedName || !trimmedClass) {
      setError("Please enter both the student's full name and class.");
      return;
    }

    setAdding(true);
    try {
      const created = await createStudent({
        teacherId,
        fullName: trimmedName,
        rollNo: rollNo.trim(),
        className: trimmedClass,
      });
      setFullName("");
      setRollNo("");
      setFormNotice(
        `Added ${created.full_name} to ${created.class_name}. Now add 1 to 4 clear photos to register their face profile.`
      );
      if (!showAllClasses && trimmedClass !== classFilter.trim()) {
        setClassFilter(trimmedClass);
        if (onSelectClass) onSelectClass(trimmedClass);
      } else {
        await loadRoster();
      }
    } catch (err) {
      setError(
        err.message || "Could not add this student right now. Please try again."
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleEnrollPhotos(student, fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    if (files.length > 4) {
      setStudentFeedback((prev) => ({
        ...prev,
        [student.id]: {
          type: "error",
          message: "Please select 1 to 4 photos at a time for a student.",
        },
      }));
      return;
    }

    setUploadingId(student.id);
    setStudentFeedback((prev) => ({
      ...prev,
      [student.id]: null,
    }));

    try {
      const res = await enrollStudentFaces({
        studentId: student.id,
        teacherId,
        files,
      });
      const registeredTotal = Math.min(res.total_embeddings ?? 0, 4);
      setStudents((prev) =>
        prev.map((item) =>
          item.id === student.id
            ? { ...item, embedding_count: res.total_embeddings ?? item.embedding_count }
            : item
        )
      );
      setStudentFeedback((prev) => ({
        ...prev,
        [student.id]: {
          type: "success",
          message: `${res.photos_processed} photo(s) scanned & deleted — ${registeredTotal}/4 face scans registered.`,
        },
      }));
    } catch (err) {
      setStudentFeedback((prev) => ({
        ...prev,
        [student.id]: {
          type: "error",
          message:
            err.message ||
            "Could not detect a single clear face in one of the photos. Please upload clear solo photos.",
        },
      }));
    } finally {
      setUploadingId("");
    }
  }

  async function handleDeleteStudent(studentId) {
    setDeletingId(studentId);
    setError("");
    try {
      await deleteStudent(studentId, teacherId);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      setConfirmDeleteId("");
    } catch (err) {
      setError(err.message || "Could not remove student right now.");
    } finally {
      setDeletingId("");
    }
  }

  const readyCount = students.filter((s) => (s.embedding_count || 0) > 0).length;

  return (
    <div className="space-y-6">
      {/* Privacy Assurance Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-emerald-100" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
              Strict Child Privacy Protection
            </p>
            <p className="text-sm sm:text-base font-bold leading-snug">
              Reference photos are scanned in memory and deleted immediately — zero student photos are ever stored.
            </p>
            <p className="text-xs text-emerald-100/95">
              Only a secure anonymous face profile is kept so classroom check-in recognizes each child accurately.
            </p>
          </div>
        </div>
        {onGoToScan && readyCount > 0 && (
          <button
            type="button"
            onClick={onGoToScan}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 font-bold text-xs sm:text-sm shadow-sm transition shrink-0"
          >
            Scan Class Now →
          </button>
        )}
      </div>

      {/* Class Selector & Filter Card */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-gov-700" />
              Class Filter &amp; Roster
            </h3>
            <p className="text-xs text-slate-500">
              Pick a quick class chip or type any class name (e.g. Class 4, Class 5).
            </p>
          </div>
          <button
            type="button"
            onClick={loadRoster}
            disabled={loading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Roster
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1">
            <input
              type="text"
              value={classFilter}
              onChange={(e) => {
                setShowAllClasses(false);
                setClassFilter(e.target.value);
                setNewStudentClass(e.target.value);
                if (onSelectClass) onSelectClass(e.target.value);
              }}
              placeholder="Filter by class name (e.g., Class 4)"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {suggestedClasses.map((cls) => {
              const active = !showAllClasses && classFilter.trim() === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => handleClassPick(cls)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? "bg-gov-700 text-white border-gov-700 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-gov-300"
                  }`}
                >
                  {cls}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowAllClasses((prev) => !prev)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                showAllClasses
                  ? "bg-saffron-600 text-white border-saffron-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:border-saffron-300"
              }`}
            >
              All Classes
            </button>
          </div>
        </div>
      </div>

      {/* Add Student Card */}
      <form
        onSubmit={handleAddStudent}
        className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-saffron-50 text-saffron-600 inline-flex items-center justify-center">
            <UserPlus className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Add Student to Class Roster
            </h3>
            <p className="text-xs text-slate-500">
              Add a student first, then register 1 to 4 solo face photos (different angles or lighting help most).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Student Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Aarav Verma"
              required
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Roll No
            </label>
            <input
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g., 12"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Class
            </label>
            <input
              type="text"
              value={newStudentClass}
              onChange={(e) => setNewStudentClass(e.target.value)}
              placeholder="e.g., Class 4"
              required
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium focus:border-gov-700 focus:ring-2 focus:ring-gov-100 outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={adding}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Add
            </button>
          </div>
        </div>

        {formNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs sm:text-sm text-emerald-800 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{formNotice}</span>
          </div>
        )}
      </form>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Enrolled Student Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm sm:text-base text-slate-800">
            {showAllClasses
              ? `All Enrolled Students (${students.length})`
              : `${classFilter.trim() || "Class"} Students (${students.length})`}
          </h3>
          <span className="text-xs font-semibold text-slate-500">
            {readyCount} of {students.length} ready for face scan
          </span>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-gov-700" />
            <p className="text-sm font-semibold">Loading student roster...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-saffron-50 text-saffron-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <p className="font-extrabold text-base text-slate-900">
              No Students Enrolled Here Yet
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Use the Add Student form above to enroll children in{" "}
              <strong className="text-slate-700">
                {showAllClasses ? "your classes" : classFilter.trim() || "this class"}
              </strong>{" "}
              and register 1 to 4 face scans per student.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {students.map((student) => {
              const rawCount = student.embedding_count || 0;
              const cappedCount = Math.min(rawCount, 4);
              const isUploading = uploadingId === student.id;
              const feedback = studentFeedback[student.id];
              const isConfirmingDelete = confirmDeleteId === student.id;
              const isDeleting = deletingId === student.id;

              return (
                <div
                  key={student.id}
                  className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-extrabold text-base text-slate-900">
                            {student.full_name}
                          </h4>
                          {student.roll_no && (
                            <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                              Roll {student.roll_no}
                            </span>
                          )}
                          <span className="text-[11px] font-bold bg-gov-50 text-gov-700 border border-gov-100 px-2.5 py-0.5 rounded-full">
                            {student.class_name}
                          </span>
                        </div>
                      </div>

                      {!isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(student.id)}
                          title="Remove student"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteStudent(student.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition disabled:opacity-60"
                          >
                            {isDeleting ? "Removing..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId("")}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 0/4 to 4/4 Face Scans Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-1.5">
                          <UserCheck
                            className={`w-3.5 h-3.5 ${
                              cappedCount > 0 ? "text-emerald-600" : "text-slate-400"
                            }`}
                          />
                          {cappedCount}/4 face scans registered
                        </span>
                        <span
                          className={`font-bold ${
                            cappedCount >= 4
                              ? "text-emerald-700"
                              : cappedCount > 0
                              ? "text-saffron-700"
                              : "text-slate-400"
                          }`}
                        >
                          {cappedCount >= 4
                            ? "Complete"
                            : cappedCount > 0
                            ? "Ready (add more for accuracy)"
                            : "Needs photo"}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((slot) => (
                          <div
                            key={slot}
                            className={`h-2 rounded-full transition-colors ${
                              slot <= cappedCount
                                ? "bg-emerald-500"
                                : "bg-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Multi-Photo Uploader (1-4 photos at a time) */}
                  <div className="space-y-2">
                    <label
                      className={`min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed text-xs sm:text-sm font-bold cursor-pointer transition ${
                        isUploading
                          ? "border-saffron-300 bg-saffron-50 text-saffron-700 cursor-wait"
                          : "border-slate-300 hover:border-saffron-400 bg-slate-50/80 hover:bg-saffron-50/40 text-slate-800"
                      }`}
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-saffron-600" />
                          Scanning face &amp; erasing photo...
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-4 h-4 text-saffron-600" />
                          {cappedCount > 0
                            ? "Add 1–4 More Solo Photos"
                            : "Upload 1–4 Solo Reference Photos"}
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={isUploading}
                        onChange={(e) => {
                          handleEnrollPhotos(student, e.target.files);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>

                    {feedback && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                          feedback.type === "error"
                            ? "bg-red-50 border border-red-200 text-red-800"
                            : "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        }`}
                      >
                        {feedback.message}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
