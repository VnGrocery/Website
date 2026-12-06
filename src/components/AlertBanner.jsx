import { Icon } from "./Icons.jsx";

export default function AlertBanner({ tone = "neutral", text, compact = false }) {
  if (!text) {
    return null;
  }
  const normalized = ["danger", "success", "warning", "info"].includes(tone) ? tone : "neutral";
  const iconName = normalized === "danger" || normalized === "warning" ? "alert" : "shield";

  return (
    <div className={`alert alert-${normalized}${compact ? " compact" : ""}`} role={normalized === "danger" ? "alert" : "status"}>
      <Icon name={iconName} size={17} />
      <div style={{ flex: 1, minWidth: 0 }}>{text}</div>
    </div>
  );
}
