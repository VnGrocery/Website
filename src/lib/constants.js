export const shopStatuses = ["active", "pending", "flagged", "suspended", "archived"];
export const productStatuses = ["active", "draft", "flagged", "suspended", "archived"];
// The server's own vocabulary: "user" is a buyer, and "seller" is an account
// an admin has approved to open a shop. This list said "buyer", which the API
// rejects with a 400 - the dropdown offered a role that could never be saved.
export const userRoles = ["user", "seller", "admin"];
export const userStatuses = ["active", "pending", "suspended", "deleted"];
export const buyerCheckStatuses = ["completed", "flagged", "rejected"];
export const reportStatuses = ["active", "flagged", "rejected"];
export const certStatuses = ["pending_review", "verified", "rejected"];

const labels = {
  active: "Hoạt động",
  pending: "Chờ duyệt",
  flagged: "Cần xem lại",
  suspended: "Tạm dừng",
  deleted: "Đã xóa",
  archived: "Đã lưu",
  draft: "Chưa đăng",
  disabled: "Đã khóa",
  completed: "Đã xong",
  rejected: "Không đạt",
  revoked: "Đã hủy",
  verified: "Đạt kiểm tra",
  pending_review: "Chờ duyệt",
  trusted: "Tin cậy",
  user: "Người mua",
  buyer: "Người mua",
  seller: "Người bán",
  admin: "Quản trị viên",
  rotate: "Đổi khóa mới",
  recover: "Khôi phục khóa",
  backfill: "Bổ sung khóa",
  reanchor: "Ghi nhận lại",
  revoke: "Hủy cam kết",
  true: "Có",
  false: "Không",
};

export function labelOf(value) {
  if (value === undefined || value === null || value === "") {
    return "Tất cả";
  }
  return labels[String(value)] || String(value);
}
