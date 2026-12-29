export function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getSuggestedClasses(assignedClass = "") {
  const defaults = ["Class 4", "Class 5"];
  const raw = (assignedClass || "").trim();
  const results = [];

  if (raw) {
    results.push(raw);
    const parts = raw
      .replace(/^classes?\s+/i, "")
      .split(/[&,+/]+/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length > 1) {
      for (const part of parts) {
        const formatted = /^class\s+/i.test(part) ? part : `Class ${part}`;
        if (!results.includes(formatted)) {
          results.push(formatted);
        }
      }
    }
  }

  for (const fallback of defaults) {
    if (!results.includes(fallback)) {
      results.push(fallback);
    }
  }

  return results;
}

export function getDefaultClassName(assignedClass = "") {
  const trimmed = (assignedClass || "").trim();
  return trimmed || "Class 4";
}

export function formatConfidencePercent(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return "";
  }
  return `${Math.round(Number(score) * 100)}%`;
}
