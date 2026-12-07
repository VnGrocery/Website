export function roundNumber(value, digits = 1) {
  return typeof value === "number" && !Number.isNaN(value) ? value.toFixed(digits) : "0.0";
}

export function formatVnd(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return "—";
  return `${Math.round(Number(amount)).toLocaleString("vi-VN")} đ`;
}

export function formatDateTime(value) {
  if (!value) {
    return "Chưa có";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Chưa có"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function shortText(value, prefix = 10, suffix = 6) {
  if (!value) {
    return "—";
  }
  const str = String(value);
  return str.length <= prefix + suffix + 3 ? str : `${str.slice(0, prefix)}…${str.slice(-suffix)}`;
}

export function toneOf(value) {
  const key = String(value || "").toLowerCase();
  if (["active", "published", "completed", "verified", "trusted", "anchored", "reanchored", "excellent", "good", "true", "success"].includes(key)) {
    return "success";
  }
  if (["pending", "pending_review", "pending_anchor", "draft", "warning", "watch", "new", "not_anchored"].includes(key)) {
    return "warning";
  }
  if (["flagged", "rejected", "revoked", "suspended", "disabled", "deleted", "high_risk", "mismatch_detected", "risk", "false", "reverted"].includes(key)) {
    return "danger";
  }
  return "neutral";
}

export function prettyJson(value) {
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function toDatetimeLocalInput(value) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (item) => String(item).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalInput(value) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
