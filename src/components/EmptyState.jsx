export default function EmptyState({ text = "Không có dữ liệu." }) {
  return <div className="empty-state">{text}</div>;
}
