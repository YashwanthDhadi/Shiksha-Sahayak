const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function buildUrl(path) {
  return `${API_BASE}${path}`;
}

async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  let data = null;

  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => "");
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      "Something went wrong while contacting the server. Please try again.";
    throw new Error(typeof message === "string" ? message : "Unable to complete request.");
  }

  return data;
}

export async function checkServiceHealth() {
  const res = await fetch(buildUrl("/api/health"));
  return parseResponse(res);
}

export async function getTeacherProfile(teacherId) {
  const params = new URLSearchParams({ teacher_id: teacherId });
  const res = await fetch(buildUrl(`/api/profile?${params.toString()}`));
  return parseResponse(res);
}

export async function saveTeacherProfile(profile) {
  const res = await fetch(buildUrl("/api/profile"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  return parseResponse(res);
}

export async function extractDailyReport({
  teacherId,
  textInput = "",
  photoFile = null,
  audioFile = null,
}) {
  const formData = new FormData();
  formData.append("teacher_id", teacherId);
  formData.append("text_input", textInput);

  if (photoFile) {
    formData.append("file", photoFile, photoFile.name || "register.jpg");
  }
  if (audioFile) {
    formData.append("audio", audioFile, audioFile.name || "voice-note.webm");
  }

  const res = await fetch(buildUrl("/api/extract"), {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function confirmDailyReport({
  teacherId,
  inputType,
  extracted,
  flags,
  rawInputPath = null,
}) {
  const res = await fetch(buildUrl("/api/confirm"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      teacher_id: teacherId,
      input_type: inputType || "text",
      extracted,
      flags: flags || [],
      raw_input_path: rawInputPath,
    }),
  });
  return parseResponse(res);
}

export async function getConfirmedReports(teacherId) {
  const params = new URLSearchParams({ teacher_id: teacherId });
  const res = await fetch(buildUrl(`/api/reports?${params.toString()}`));
  return parseResponse(res);
}

// --- V2 Privacy-First Face Attendance API ---

export async function listStudents(teacherId, className = "") {
  const params = new URLSearchParams({ teacher_id: teacherId });
  if (className && className.trim()) {
    params.set("class_name", className.trim());
  }
  const res = await fetch(buildUrl(`/api/v2/students?${params.toString()}`));
  return parseResponse(res);
}

export async function createStudent({
  teacherId,
  fullName,
  rollNo = "",
  className,
}) {
  const res = await fetch(buildUrl("/api/v2/students"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      teacher_id: teacherId,
      full_name: fullName,
      roll_no: rollNo,
      class_name: className,
    }),
  });
  return parseResponse(res);
}

export async function deleteStudent(studentId, teacherId) {
  const params = new URLSearchParams({ teacher_id: teacherId });
  const res = await fetch(
    buildUrl(`/api/v2/students/${encodeURIComponent(studentId)}?${params.toString()}`),
    { method: "DELETE" }
  );
  return parseResponse(res);
}

export async function enrollStudentFaces({ studentId, teacherId, files }) {
  const formData = new FormData();
  formData.append("teacher_id", teacherId);
  for (const file of files) {
    formData.append("files", file, file.name || "student-photo.jpg");
  }
  const res = await fetch(
    buildUrl(`/api/v2/students/${encodeURIComponent(studentId)}/enroll`),
    {
      method: "POST",
      body: formData,
    }
  );
  return parseResponse(res);
}

export async function scanFaceAttendance({
  teacherId,
  className,
  sessionDate,
  file,
}) {
  const formData = new FormData();
  formData.append("teacher_id", teacherId);
  formData.append("class_name", className);
  formData.append("session_date", sessionDate);
  formData.append("file", file, file.name || "classroom-photo.jpg");

  const res = await fetch(buildUrl("/api/v2/face-attendance/scan"), {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function confirmFaceAttendance({
  teacherId,
  className,
  sessionDate,
  unrecognizedCount = 0,
  notes = "",
  records = [],
}) {
  const res = await fetch(buildUrl("/api/v2/face-attendance/confirm"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      teacher_id: teacherId,
      class_name: className,
      session_date: sessionDate,
      unrecognized_count: unrecognizedCount,
      notes,
      records,
    }),
  });
  return parseResponse(res);
}

export async function listFaceSessions(teacherId, className = "") {
  const params = new URLSearchParams({ teacher_id: teacherId });
  if (className && className.trim()) {
    params.set("class_name", className.trim());
  }
  const res = await fetch(
    buildUrl(`/api/v2/face-attendance/sessions?${params.toString()}`)
  );
  return parseResponse(res);
}

export async function getFaceSession(sessionId, teacherId) {
  const params = new URLSearchParams({ teacher_id: teacherId });
  const res = await fetch(
    buildUrl(
      `/api/v2/face-attendance/sessions/${encodeURIComponent(
        sessionId
      )}?${params.toString()}`
    )
  );
  return parseResponse(res);
}
