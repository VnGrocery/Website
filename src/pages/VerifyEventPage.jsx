import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import LoadingBlock from "../components/LoadingBlock.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf } from "../lib/constants.js";

export default function VerifyEventPage() {
  const api = useApi();
  const { eventId = "" } = useParams();
  const [state, setState] = useState({ loading: true, error: "", result: null });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await api.get(`/events/${eventId}/verify`);
        if (active) setState({ loading: false, error: "", result });
      } catch (error) {
        if (active) setState({ loading: false, error: error.message, result: null });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [api, eventId]);

  const res = state.result;

  return (
    <>
      <PageHeader
        title="Xác thực chữ ký sự kiện"
        subtitle={`Mã sự kiện: ${eventId}`}
        showBack
        backTo="/events"
        backLabel="Nhật ký thay đổi"
      />
      <AlertBanner tone="danger" text={state.error} />

      <Card title="Kết quả đối chiếu mật mã (SHA-256 + Ed25519 + Hash Chain)" loading={state.loading}>
        {state.loading ? (
          <LoadingBlock />
        ) : res ? (
          <>
            <div className={`proof-banner ${res.verified ? "verified" : "tampered"}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <strong>
                  {res.verified
                    ? "Toàn vẹn dữ liệu hợp lệ — Không phát hiện sửa đổi trái phép"
                    : "Cảnh báo: Phát hiện dấu hiệu sai lệch hoặc giả mạo bản ghi"}
                </strong>
                <StatusBadge value={String(res.verified)} />
              </div>
            </div>

            <div className="meta-grid">
              <div className="meta-item">
                <span className="meta-label">Loại dữ liệu</span>
                <span className="meta-value">{labelOf(res.resourceType)}</span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Mã đối tượng</span>
                <span className="meta-value mono break-all">{res.resourceId}</span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Số thứ tự chuỗi</span>
                <span className="meta-value mono">#{res.sequence}</span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Sự kiện liền trước</span>
                <span className="meta-value mono break-all">{res.previousEventId || "Bản ghi khởi tạo (Genesis)"}</span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Mã băm nội dung (SHA-256)</span>
                <span className="meta-value"><StatusBadge value={String(res.contentHashValid)} /></span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Chữ ký Ed25519 (Vault)</span>
                <span className="meta-value"><StatusBadge value={String(res.signatureValid)} /></span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Liên kết chuỗi trước-sau</span>
                <span className="meta-value"><StatusBadge value={String(res.chainLinkValid)} /></span>
              </div>
              <div className="meta-item">
                <span className="meta-label">Tồn tại bản ghi trước</span>
                <span className="meta-value"><StatusBadge value={String(res.previousEventPresent)} /></span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-muted">Không có kết quả xác thực.</div>
        )}
      </Card>
    </>
  );
}
