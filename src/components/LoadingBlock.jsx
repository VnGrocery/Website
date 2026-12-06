import { SkeletonBlock } from "./Skeleton.jsx";

export default function LoadingBlock({ text = "Đang tải dữ liệu..." }) {
  return (
    <div style={{ padding: "24px 0", display: "flex", flexDirection: "column", gap: 10 }}>
      <SkeletonBlock height={14} width="45%" />
      <SkeletonBlock height={12} width="70%" />
      <div className="text-small text-muted">{text}</div>
    </div>
  );
}
