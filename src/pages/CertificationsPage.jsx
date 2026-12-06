import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { Icon } from "../components/Icons.jsx";
import MediaThumb from "../components/MediaThumb.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { certStatuses, labelOf } from "../lib/constants.js";
import { formatDateTime } from "../lib/format.js";

const REVIEW_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 0 };

export default function CertificationsPage() {
  const api = useApi();
  const toast = useToast();
  const { me } = useOutletContext() || {};
  const isAdmin = String(me?.role || "").toLowerCase() === "admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") ?? "pending_review";
  const [state, setState] = useState({ loading: true, error: "", items: [], applying: "" });
  const [notes, setNotes] = useState({});

  const load = useCallback(async () => {
    try {
      const response = await api.get("/admin/certifications", { status });
      setState((current) => ({ ...current, loading: false, error: "", items: response.items || [] }));
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message || "Không tải được hàng đợi", items: [] }));
    }
  }, [api, status]);

  useEffect(() => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    load();
  }, [load]);

  async function review(item, nextStatus) {
    const note = (notes[item.certId] || "").trim();
    if (nextStatus === "rejected" && !note) {
      toast.error("Cần ghi lý do trước khi từ chối chứng nhận.");
      return;
    }

    setState((current) => ({ ...current, applying: item.certId, error: "" }));
    try {
      await api.patch(
        `/admin/products/${encodeURIComponent(item.productId)}/certifications/${encodeURIComponent(item.certId)}`,
        { expectedVersion: item.productVersion, status: nextStatus, reviewNote: note },
        REVIEW_REQUEST_OPTIONS,
      );
      toast.success(`${describeKind(item.kind)} của "${item.productName}" → ${labelOf(nextStatus)}`);
      setNotes((current) => ({ ...current, [item.certId]: "" }));
      setState((current) => ({ ...current, applying: "" }));
      await load();
    } catch (error) {
      setState((current) => ({ ...current, applying: "", error: describeReviewError(error) }));
    }
  }

  const expiredCount = useMemo(() => state.items.filter((item) => item.expired).length, [state.items]);

  return (
    <>
      <PageHeader
        title="Duyệt chứng nhận nông sản"
        subtitle="Xem trực tiếp ảnh bản scan OCOP, VietGAP, GlobalGAP, Hữu cơ, HACCP từ IPFS trước khi xác thực"
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={state.loading}>
            <Icon name="refresh" size={14} />
            <span>Tải lại</span>
          </button>
        }
      />

      <AlertBanner tone="danger" text={state.error} />
      {!isAdmin ? <AlertBanner tone="info" text="Chỉ quản trị viên mới có quyền duyệt chứng nhận." /> : null}
      {expiredCount > 0 ? (
        <AlertBanner
          tone="warning"
          text={`Có ${expiredCount} chứng nhận đã quá hạn hiệu lực trong danh sách này. Hãy kiểm tra ngày hết hạn trước khi xác thực.`}
        />
      ) : null}

      <Card
        title={`Hàng đợi chứng nhận (${state.items.length})`}
        loading={state.loading}
        flush
        actions={
          <div className="filter-pills">
            {certStatuses.map((value) => (
              <button
                key={value}
                type="button"
                className={`filter-pill${status === value ? " active" : ""}`}
                onClick={() => setSearchParams({ status: value })}
              >
                {labelOf(value)}
              </button>
            ))}
            <button
              type="button"
              className={`filter-pill${status === "" ? " active" : ""}`}
              onClick={() => setSearchParams({ status: "" })}
            >
              Tất cả
            </button>
          </div>
        }
      >
        {state.loading ? (
          <SkeletonTable columns={6} rows={4} />
        ) : state.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bản scan</th>
                  <th>Chứng nhận</th>
                  <th>Sản phẩm &amp; Sạp</th>
                  <th>Đơn vị cấp &amp; Hiệu lực</th>
                  <th>Trạng thái</th>
                  <th style={{ minWidth: 250 }}>Quyết định</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((item) => {
                  const docSrc = item.documentUrl || item.documentCid || "";
                  return (
                    <tr key={`${item.productId}-${item.certId}`}>
                      <td>
                        <MediaThumb
                          src={docSrc}
                          alt={`${describeKind(item.kind)} — ${item.productName || item.productId}`}
                          size={60}
                          emptyLabel="Chưa có scan"
                        />
                      </td>
                      <td>
                        <div className="text-strong">{describeKind(item.kind)}</div>
                        {item.kind === "ocop" && item.ocopStars ? (
                          <div className="text-small" style={{ color: "#b45309", fontWeight: 600 }}>
                            OCOP {item.ocopStars} sao
                          </div>
                        ) : null}
                        {item.name ? <div className="text-small text-secondary">{item.name}</div> : null}
                        {item.certificateNo ? <div className="text-small text-muted mono">Số: {item.certificateNo}</div> : null}
                      </td>
                      <td>
                        <div className="text-strong">{item.productName || item.productId}</div>
                        <div className="text-small">
                          <Link to={`/shops/${encodeURIComponent(item.shopId)}`}>{item.shopName || item.shopId}</Link>
                        </div>
                        <div className="text-small text-muted mono">v{item.productVersion}</div>
                      </td>
                      <td>
                        <div className="text-strong">{item.issuer || "Chưa khai đơn vị cấp"}</div>
                        <div className="text-small text-muted">Cấp: {formatDateTime(item.issuedAt)}</div>
                        <div className="text-small text-muted">Hết hạn: {formatDateTime(item.expiresAt)}</div>
                        {item.expired ? <StatusBadge value="rejected" tone="danger" label="Đã quá hạn" /> : null}
                      </td>
                      <td>
                        <StatusBadge value={item.status} />
                        {item.reviewNote ? <div className="text-small text-secondary" style={{ marginTop: 4 }}>{item.reviewNote}</div> : null}
                        {item.reviewedAt ? (
                          <div className="text-small text-muted">{formatDateTime(item.reviewedAt)}</div>
                        ) : null}
                      </td>
                      <td>
                        <textarea
                          className="textarea"
                          rows={2}
                          placeholder="Ghi chú duyệt (bắt buộc khi từ chối)"
                          value={notes[item.certId] || ""}
                          onChange={(event) => setNotes((current) => ({ ...current, [item.certId]: event.target.value }))}
                          disabled={!isAdmin}
                          style={{ marginBottom: 8 }}
                        />
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={!isAdmin || state.applying === item.certId}
                            onClick={() => review(item, "verified")}
                          >
                            Xác thực
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            disabled={!isAdmin || state.applying === item.certId}
                            onClick={() => review(item, "rejected")}
                          >
                            Từ chối
                          </button>
                          {item.status !== "pending_review" ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={!isAdmin || state.applying === item.certId}
                              onClick={() => review(item, "pending_review")}
                            >
                              Chờ lại
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Không có chứng nhận nào ở trạng thái này." />
        )}
      </Card>
    </>
  );
}

const kindLabels = {
  ocop: "OCOP",
  vietgap: "VietGAP",
  globalgap: "GlobalGAP",
  organic: "Hữu cơ",
  haccp: "HACCP",
  other: "Chứng nhận khác",
};

function describeKind(kind) {
  return kindLabels[String(kind)] || String(kind || "Chứng nhận khác");
}

function describeReviewError(error) {
  if (error?.status === 409) {
    return "Sản phẩm đã thay đổi từ lúc mở hàng đợi. Hãy tải lại rồi duyệt lại.";
  }
  return error?.message || "Không duyệt được chứng nhận.";
}
