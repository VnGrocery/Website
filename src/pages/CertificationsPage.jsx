import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { certStatuses, labelOf } from "../lib/constants.js";
import { formatDateTime } from "../lib/format.js";

const REVIEW_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 1, retryUnsafe: true };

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
    // The server refuses a rejection with no reason; catching it here saves a
    // round trip and tells the reviewer which box to fill in.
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
      toast.success(`${describeKind(item.kind)} của "${item.productName}" -> ${labelOf(nextStatus)}`);
      setNotes((current) => ({ ...current, [item.certId]: "" }));
      setState((current) => ({ ...current, applying: "" }));
      // Reload rather than patching the row: the product version moved, so a
      // stale row in the list would fail its next review with a 409.
      await load();
    } catch (error) {
      setState((current) => ({ ...current, applying: "", error: describeReviewError(error) }));
    }
  }

  const counts = useMemo(() => {
    const summary = { expired: 0, ocop: 0 };
    state.items.forEach((item) => {
      if (item.expired) summary.expired += 1;
      if (item.kind === "ocop") summary.ocop += 1;
    });
    return summary;
  }, [state.items]);

  return (
    <>
      <PageHeader
        title="Chứng nhận sản phẩm"
        subtitle="OCOP, VietGAP, GlobalGAP, hữu cơ, HACCP - người bán khai, quản trị viên xác thực."
        actions={
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={load} disabled={state.loading}>
            <i className="fas fa-sync-alt mr-2" />
            Tải lại
          </button>
        }
      />

      {state.error ? <AlertBanner tone="danger" text={state.error} /> : null}
      {!isAdmin ? <AlertBanner tone="info" text="Chỉ quản trị viên mới duyệt được chứng nhận." /> : null}

      <Card
        title={`Hàng đợi (${state.items.length})`}
        loading={state.loading}
        actions={
          <select
            className="form-control form-control-sm"
            value={status}
            onChange={(event) => setSearchParams(event.target.value ? { status: event.target.value } : {})}
          >
            <option value="">Tất cả</option>
            {certStatuses.map((value) => (
              <option key={value} value={value}>
                {labelOf(value)}
              </option>
            ))}
          </select>
        }
      >
        {counts.expired ? (
          <AlertBanner
            tone="danger"
            compact
            text={`${counts.expired} chứng nhận đã quá hạn. Hết hạn không phải là bị từ chối - nhãn vẫn cần được xem lại.`}
          />
        ) : null}

        {state.loading ? (
          <SkeletonTable columns={6} rows={4} />
        ) : state.items.length ? (
          <div className="table-responsive">
            <table className="table table-bordered align-middle">
              <thead>
                <tr>
                  <th>Nhãn</th>
                  <th>Sản phẩm</th>
                  <th>Đơn vị cấp</th>
                  <th>Hiệu lực</th>
                  <th>Trạng thái</th>
                  <th>Quyết định</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((item) => (
                  <tr key={`${item.productId}-${item.certId}`}>
                    <td>
                      <div className="font-weight-bold">{describeKind(item.kind)}</div>
                      {item.kind === "ocop" && item.ocopStars ? (
                        <div className="text-warning small">{"★".repeat(item.ocopStars)}</div>
                      ) : null}
                      {item.name ? <div className="small text-muted">{item.name}</div> : null}
                      {item.certificateNo ? <div className="small text-muted">Số: {item.certificateNo}</div> : null}
                    </td>
                    <td>
                      <div>{item.productName || item.productId}</div>
                      <div className="small text-muted">
                        <Link to={`/shops/${encodeURIComponent(item.shopId)}`}>{item.shopName || item.shopId}</Link>
                      </div>
                      <div className="small text-muted">Phiên bản {item.productVersion}</div>
                    </td>
                    <td>
                      <div>{item.issuer || "Chưa khai"}</div>
                      {item.documentCid ? (
                        <div className="small text-muted">Bản scan: {item.documentCid}</div>
                      ) : (
                        <div className="small text-danger">Không có bản scan</div>
                      )}
                    </td>
                    <td>
                      <div className="small">Cấp: {formatDateTime(item.issuedAt)}</div>
                      <div className="small">Hết hạn: {formatDateTime(item.expiresAt)}</div>
                      {item.expired ? <span className="badge badge-danger">Quá hạn</span> : null}
                    </td>
                    <td>
                      <StatusBadge value={item.status} />
                      {item.reviewNote ? <div className="small text-muted mt-1">{item.reviewNote}</div> : null}
                      {item.reviewedAt ? (
                        <div className="small text-muted">Duyệt lúc {formatDateTime(item.reviewedAt)}</div>
                      ) : null}
                    </td>
                    <td style={{ minWidth: "240px" }}>
                      <textarea
                        className="form-control form-control-sm mb-2"
                        rows={2}
                        placeholder="Ghi chú (bắt buộc khi từ chối)"
                        value={notes[item.certId] || ""}
                        onChange={(event) => setNotes((current) => ({ ...current, [item.certId]: event.target.value }))}
                        disabled={!isAdmin}
                      />
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-success"
                          disabled={!isAdmin || state.applying === item.certId}
                          onClick={() => review(item, "verified")}
                        >
                          Xác thực
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          disabled={!isAdmin || state.applying === item.certId}
                          onClick={() => review(item, "rejected")}
                        >
                          Từ chối
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          disabled={!isAdmin || state.applying === item.certId}
                          onClick={() => review(item, "pending_review")}
                        >
                          Chờ lại
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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
  other: "Khác",
};

function describeKind(kind) {
  return kindLabels[String(kind)] || String(kind || "Khác");
}

function describeReviewError(error) {
  // A 409 here always means the product moved since the queue was drawn, which
  // the reviewer fixes by reloading rather than by retrying.
  if (error?.status === 409) {
    return "Sản phẩm đã thay đổi từ lúc mở hàng đợi. Hãy tải lại rồi duyệt lại.";
  }
  return error?.message || "Không duyệt được chứng nhận";
}
