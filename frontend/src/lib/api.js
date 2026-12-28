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
