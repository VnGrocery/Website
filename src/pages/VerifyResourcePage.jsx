import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf } from "../lib/constants.js";
import { shortText } from "../lib/format.js";

export default function VerifyResourcePage() {
  const api = useApi();
  const [searchParams, setSearchParams] = useSearchParams();
  const committedType = (searchParams.get("resourceType") || "").trim();
  const committedId = (searchParams.get("resourceId") || "").trim();
  const [resourceType, setResourceType] = useState(committedType);
  const [resourceId, setResourceId] = useState(committedId);
  const [state, setState] = useState({ loading: false, error: "", result: null });

  useEffect(() => {
    setResourceType(committedType);
    setResourceId(committedId);
  }, [committedType, committedId]);

  useEffect(() => {
    if (!committedType || !committedId) return;
    let active = true;
    async function load() {
      setState({ loading: true, error: "", result: null });
      try {
        const result = await api.get("/events/verify", { resourceType: committedType, resourceId: committedId });
        if (active) setState({ loading: false, error: "", result });
      } catch (error) {
        if (active) setState({ loading: false, error: error.message, result: null });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [api, committedId, committedType]);

  const res = state.result;

  return (
    <>
      <PageHeader
        title="Kiểm tra toàn chuỗi theo mục"
        subtitle="Xác minh liên tục toàn bộ lịch sử chỉnh sửa (hash chain & Ed25519) của một cửa hàng, sản phẩm hoặc cam kết"
        showBack
        backTo="/events"
        backLabel="Nhật ký thay đổi"
      />
      <AlertBanner tone="danger" text={state.error} />

      <Card title="Tra cứu đối tượng cần xác minh">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSearchParams({ resourceType, resourceId });
          }}
        >
          <div className="field-grid">
            <div className="field">
              <label>Loại mục</label>
              <input
                className="input"
                placeholder="shop, product, pledge..."
                value={resourceType}
                onChange={(event) => setResourceType(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Mã mục (ID)</label>
              <input
                className="input mono"
                placeholder="Nhập mã ID của đối tượng"
                value={resourceId}
                onChange={(event) => setResourceId(event.target.value)}
                required
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary">Xác minh toàn chuỗi</button>
            </div>
          </div>
        </form>
      </Card>

      <Card title="Kết quả xác minh chuỗi" loading={state.loading} flush={Boolean(res)}>
        {res ? (
          <>
            <div style={{ padding: "18px 20px 14px" }}>
              <div className={`proof-banner ${res.verified ? "verified" : "tampered"}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <strong>
                    {res.verified
                      ? `Toàn bộ ${res.eventCount} sự kiện của ${labelOf(res.resourceType)} đều hợp lệ`
                      : "Phát hiện đứt gãy hoặc sai lệch trong chuỗi sự kiện"}
                  </strong>
                  <StatusBadge value={String(res.verified)} />
                </div>
              </div>
            </div>

            <DataTable
              columns={["Mã sự kiện", "STT", "Hash nội dung", "Chữ ký Ed25519", "Liên kết chuỗi", "Kết quả", "Chi tiết"]}
              rows={(res.events || []).map((event) => [
                <span key={`${event.eventId}-id`} className="mono">{shortText(event.eventId, 10, 6)}</span>,
                <span key={`${event.eventId}-seq`} className="mono">#{event.sequence}</span>,
                <StatusBadge key={`${event.eventId}-content`} value={String(event.contentHashValid)} />,
                <StatusBadge key={`${event.eventId}-signature`} value={String(event.signatureValid)} />,
                <StatusBadge key={`${event.eventId}-chain`} value={String(event.chainLinkValid)} />,
                <StatusBadge key={`${event.eventId}-verified`} value={String(event.verified)} />,
                <Link key={`${event.eventId}-open`} className="btn btn-brand-soft btn-sm" to={`/events/${event.eventId}/verify`}>
                  Mở
                </Link>,
              ])}
            />
          </>
        ) : (
          <div className="text-muted">Nhập loại mục và mã mục ở phía trên để bắt đầu đối chiếu.</div>
        )}
      </Card>
    </>
  );
}
