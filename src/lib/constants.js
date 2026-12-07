export const shopStatuses = ["active", "pending_review", "suspended", "rejected"];
export const productStatuses = ["published", "active", "draft", "archived", "deleted"];
export const userRoles = ["user", "seller", "admin"];
export const userStatuses = ["active", "suspended", "deleted"];
export const buyerCheckStatuses = ["completed", "flagged", "rejected"];
export const reportStatuses = ["active", "flagged", "rejected"];
export const certStatuses = ["pending_review", "verified", "rejected"];

const labels = {
  active: "Hoạt động",
  published: "Đang bán",
  pending: "Chờ duyệt",
  flagged: "Cần xem lại",
  suspended: "Tạm dừng",
  deleted: "Đã xóa",
  archived: "Đã lưu trữ",
  draft: "Bản nháp",
  disabled: "Đã khóa",
  completed: "Đã xong",
  rejected: "Từ chối",
  revoked: "Đã thu hồi",
  verified: "Đã xác thực",
  pending_review: "Chờ duyệt",
  trusted: "Đáng tin cậy",
  warning: "Cần chú ý",
  high_risk: "Rủi ro cao",
  no_pledge: "Chưa có cam kết",
  anchored: "Đã ghi chuỗi",
  reanchored: "Đã ghi lại",
  pending_anchor: "Chờ ghi chuỗi",
  mismatch_detected: "Phát hiện sai lệch",
  not_anchored: "Chưa ghi chuỗi",
  excellent: "Xuất sắc",
  good: "Tốt",
  watch: "Cần theo dõi",
  risk: "Rủi ro",
  new: "Sạp mới mở",
  user: "Người mua",
  buyer: "Người mua",
  seller: "Chủ sạp",
  admin: "Quản trị viên",
  rotate: "Đổi khóa mới",
  recover: "Khôi phục khóa",
  backfill: "Tạo khóa bổ sung",
  reanchor: "Ghi lại lên chuỗi",
  revoke: "Thu hồi cam kết",
  true: "Hợp lệ",
  false: "Không khớp",
  shop: "Cửa hàng",
  product: "Sản phẩm",
  pledge: "Cam kết lô hàng",
  buyer_check: "Lượt kiểm tra khách",
  freshness_report: "Báo cáo độ tươi",
  product_freshness_report: "Báo cáo độ tươi",
  success: "Thành công",
  reverted: "Thất bại",
  commitHash: "commitHash",
  revokeHash: "revokeHash",
  account: "Tài khoản",
  user_account: "Tài khoản",
  settings: "Cài đặt hệ thống",
  runtime_settings: "Cài đặt hệ thống",
  shop_review: "Đánh giá sạp",
  product_comment: "Bình luận sản phẩm",
  comment: "Bình luận",
  voucher: "Ưu đãi",
};

const reasonLabels = {
  category_mismatch: "Sai loại nông sản so với lô hàng",
  low_ai_confidence: "Ảnh mờ hoặc độ tin cậy ONNX thấp",
  score_gap_high: "Độ tươi thực tế lệch lớn so với cam kết",
  score_gap_warning: "Độ tươi thực tế thấp hơn cam kết",
  no_seller_pledge: "Chưa có cam kết độ tươi từ chủ sạp",
  awaiting_ai_review: "Đang chờ xác nhận",
  buyer_checks_awaiting_ai_review: "Có lượt kiểm tra đang chờ xác nhận",
  pledge_integrity_issue: "Có cam kết sai lệch hoặc bị thu hồi trên Besu",
  record_tampered: "Dữ liệu trong DB không khớp mã băm đã neo",
  chain_mismatch: "Mã băm không khớp bản ghi trên Besu",
  missing_on_chain_record: "Chưa tìm thấy bản ghi tương ứng trên Besu",
  revoked_on_chain: "Bản ghi đã bị thu hồi trên Besu",
  data_hash_mismatch: "Mã băm hiện tại không khớp mã băm trên Besu",
  version_mismatch: "Phiên bản bản ghi lệch với bản ghi trên Besu",
  provided_hash_mismatch: "Mã băm đối chiếu không khớp bản ghi hiện tại",
  integrity_check_failed: "Đối chiếu toàn vẹn trên Besu thất bại",
  verified_match: "Mã băm DB khớp hoàn toàn với smart contract trên Besu",
  db_payload_modified: "Dữ liệu hiện tại trong DB khác với mã băm đã neo trên Besu",
  hash_mismatch: "Mã băm lưu trữ không khớp mã băm trên Besu",
  not_anchored_on_chain: "Bản ghi có trong DB nhưng chưa được ghi nhận trên Besu",
  on_chain_only: "Tìm thấy bản ghi trên Besu nhưng không còn trong DB",
  not_found: "Không tìm thấy bản ghi trong DB lẫn trên Besu",
  chain_unreachable: "Không thể kết nối tới nút Besu để đối chiếu",
  duplicate_image: "Trùng ảnh kiểm tra trước đó",
};

export function labelOf(value) {
  if (value === undefined || value === null || value === "") {
    return "Tất cả";
  }
  const key = String(value);
  return labels[key] || labels[key.toLowerCase()] || key;
}

export function reasonLabelOf(code) {
  const key = String(code || "").trim();
  if (!key) return "";
  return reasonLabels[key] || labels[key] || key;
}
