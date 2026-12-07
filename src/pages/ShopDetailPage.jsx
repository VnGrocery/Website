import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import { useConfirm } from "../components/ConfirmDialog.jsx";
import DataTable from "../components/DataTable.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { Icon } from "../components/Icons.jsx";
import MediaThumb from "../components/MediaThumb.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf, productStatuses, reasonLabelOf, reportStatuses, shopStatuses } from "../lib/constants.js";
import { formatDateTime, formatVnd, roundNumber, shortText } from "../lib/format.js";
import { localizeProofAction, localizeProofHeadline, localizeProofSummary } from "../lib/proofI18n.js";

const MODERATION_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 0 };
const PROOF_REQUEST_OPTIONS = { timeoutMs: 30000, retryCount: 1 };
const PROOF_AUTO_REFRESH_INTERVAL_MS = 5000;
const PROOF_AUTO_REFRESH_WINDOW_MS = 90000;

export default function ShopDetailPage() {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const { me } = useOutletContext() || {};
  const isAdmin = String(me?.role || "").toLowerCase() === "admin";
  const { shopId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState({
    loading: true,
    error: "",
    shop: null,
    products: [],
    pledges: [],
    pledgeProof: null,
    reportsByProduct: {},
    reviews: [],
    saving: "",
    proofAutoRefreshPledgeId: "",
    proofAutoRefreshUntil: 0,
  });

  async function loadShopDetail() {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const [shop, productsResponse, pledgesResponse, reviewsResponse] = await Promise.all([
        api.get(`/admin/shops/${shopId}`),
        api.get(`/shops/${shopId}/products`).catch(() => ({ items: [] })),
        api.get(`/shops/${shopId}/pledges`).catch(() => ({ items: [] })),
        api.get(`/shops/${shopId}/reviews`).catch(() => []),
      ]);

      const reportEntries = await Promise.all(
        (productsResponse.items || []).map(async (product) => {
          try {
            const reportsResponse = await api.get(`/shops/${shopId}/products/${product.productId}/freshness-reports`);
            return [product.productId, reportsResponse.items || []];
          } catch {
            return [product.productId, []];
          }
        }),
      );

      setState((current) => ({
        ...current,
        loading: false,
        error: "",
        shop,
        products: productsResponse.items || [],
        pledges: pledgesResponse.items || [],
        pledgeProof: current.pledgeProof,
        reportsByProduct: Object.fromEntries(reportEntries),
        reviews: Array.isArray(reviewsResponse) ? reviewsResponse : [],
      }));
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }

  useEffect(() => {
    loadShopDetail();
  }, [shopId]);

  const focusPledgeId = searchParams.get("focusPledgeId") || "";

  useEffect(() => {
    if (!focusPledgeId || !state.pledges.length) return;
    if (!state.pledges.some((item) => item.pledgeId === focusPledgeId)) return;
    if (state.pledgeProof?.pledgeId === focusPledgeId) return;
    viewProof(focusPledgeId);
  }, [focusPledgeId, state.pledges, state.pledgeProof?.pledgeId]);

  async function moderateShop(status, moderationNote) {
    if (!state.shop?.version) {
      setState((current) => ({ ...current, error: "Chưa có phiên bản cửa hàng nên chưa thể duyệt an toàn." }));
      return;
    }
    const allowed = await confirm({
      title: "Xác nhận kiểm duyệt cửa hàng",
      message: `Chuyển trạng thái cửa hàng "${state.shop.name}" sang ${labelOf(status)}?`,
      confirmLabel: "Áp dụng",
      confirmTone: "warning",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, saving: "shop", error: "" }));
    try {
      const shop = await api.patch(`/admin/shops/${shopId}/moderation`, {
        expectedVersion: state.shop.version,
        status,
        moderationNote,
      }, MODERATION_REQUEST_OPTIONS);
      setState((current) => ({
        ...current,
        saving: "",
        shop: {
          ...current.shop,
          ...shop,
          trustSummary: shop.trustSummary?.formulaVersion ? shop.trustSummary : current.shop?.trustSummary,
          ratingSummary: shop.ratingSummary ?? current.shop?.ratingSummary,
        },
      }));
      toast.success("Đã cập nhật trạng thái cửa hàng.");
    } catch (error) {
      setState((current) => ({ ...current, saving: "", error: error.message }));
    }
  }

  async function moderateProduct(product, status, moderationNote) {
    const allowed = await confirm({
      title: "Xác nhận kiểm duyệt sản phẩm",
      message: `Chuyển "${product.name}" sang ${labelOf(status)}?`,
      confirmLabel: "Áp dụng",
      confirmTone: "warning",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, saving: product.productId, error: "" }));
    try {
      const updated = await api.patch(`/admin/products/${product.productId}/moderation`, {
        expectedVersion: product.version,
        status,
        moderationNote,
      }, MODERATION_REQUEST_OPTIONS);
      setState((current) => ({
        ...current,
        saving: "",
        products: current.products.map((item) => (item.productId === updated.productId ? updated : item)),
      }));
      toast.success("Đã cập nhật trạng thái sản phẩm.");
    } catch (error) {
      setState((current) => ({ ...current, saving: "", error: error.message }));
    }
  }

  async function moderateReport(report, status, moderationNote) {
    const allowed = await confirm({
      title: "Xác nhận duyệt báo cáo độ tươi",
      message: `Chuyển báo cáo ${shortText(report.reportId)} sang ${labelOf(status)}?`,
      confirmLabel: "Áp dụng",
      confirmTone: "warning",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, saving: report.reportId, error: "" }));
    try {
      const updated = await api.patch(`/admin/product-freshness-reports/${report.reportId}/moderation`, {
        expectedVersion: report.version,
        status,
        moderationNote,
      }, MODERATION_REQUEST_OPTIONS);
      setState((current) => ({
        ...current,
        saving: "",
        reportsByProduct: {
          ...current.reportsByProduct,
          [updated.productId]: (current.reportsByProduct[updated.productId] || []).map((item) =>
            item.reportId === updated.reportId ? updated : item,
          ),
        },
      }));
      toast.success("Đã cập nhật báo cáo độ tươi.");
    } catch (error) {
      setState((current) => ({ ...current, saving: "", error: error.message }));
    }
  }

  async function viewProof(pledgeId, silent = false) {
    if (!silent) {
      setState((current) => ({ ...current, saving: `proof:${pledgeId}`, error: "" }));
    }
    try {
      const pledgeProof = await api.get(`/shops/${shopId}/pledges/${pledgeId}/proof`, undefined, PROOF_REQUEST_OPTIONS);
      setState((current) => ({
        ...current,
        saving: silent ? current.saving : "",
        pledgeProof,
      }));
    } catch (error) {
      setState((current) => ({
        ...current,
        saving: silent ? current.saving : "",
        error: silent ? current.error : error.message,
      }));
    }
  }

  useEffect(() => {
    const pledgeId = state.proofAutoRefreshPledgeId;
    const until = Number(state.proofAutoRefreshUntil || 0);
    if (!pledgeId || !until || Date.now() >= until) return;
    const proof = state.pledgeProof;
    if (!proof || proof.pledgeId !== pledgeId) return;
    const status = String(proof.proofStatus || "").toLowerCase();
    if (!["unknown", "pending"].includes(status)) return;

    const timer = window.setTimeout(() => {
      viewProof(pledgeId, true);
    }, PROOF_AUTO_REFRESH_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [state.proofAutoRefreshPledgeId, state.proofAutoRefreshUntil, state.pledgeProof?.pledgeId, state.pledgeProof?.proofStatus]);

  async function runIntegrityAction(pledge, mode) {
    const allowed = await confirm({
      title: `Xác nhận ${labelOf(mode).toLowerCase()}`,
      message: `${labelOf(mode)} cho cam kết ${shortText(pledge.pledgeId)}?`,
      confirmLabel: "Xác nhận",
      confirmTone: mode === "revoke" ? "danger" : "primary",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, saving: `${mode}:${pledge.pledgeId}`, error: "" }));
    try {
      const endpoint =
        mode === "reanchor"
          ? `/admin/shops/${shopId}/pledges/${pledge.pledgeId}/reanchor`
          : `/admin/shops/${shopId}/pledges/${pledge.pledgeId}/revoke`;
      const updated = await api.post(endpoint, { expectedVersion: pledge.version });
      setState((current) => ({
        ...current,
        saving: "",
        pledges: current.pledges.map((item) => (item.pledgeId === updated.pledgeId ? updated : item)),
        proofAutoRefreshPledgeId: mode === "reanchor" ? updated.pledgeId : current.proofAutoRefreshPledgeId,
        proofAutoRefreshUntil: mode === "reanchor" ? Date.now() + PROOF_AUTO_REFRESH_WINDOW_MS : current.proofAutoRefreshUntil,
      }));
      toast.success(`Đã ${labelOf(mode).toLowerCase()} cho cam kết.`);
      viewProof(updated.pledgeId, true);
    } catch (error) {
      setState((current) => ({ ...current, saving: "", error: error.message }));
    }
  }

  function copyValue(value, label) {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    toast.info(`Đã sao chép ${label}`);
  }

  const proof = state.pledgeProof;
  const proofStatus = String(proof?.proofStatus || "").toLowerCase();
  const proofBannerClass =
    proofStatus === "verified" ? "verified" : proofStatus === "warning" || proofStatus === "revoked" ? "tampered" : "pending";

  return (
    <>
      <PageHeader
        title={state.shop?.name || shopId}
        subtitle={state.shop?.address || "Chi tiết sạp hàng, sản phẩm và đối chiếu Blockchain Besu"}
        showBack
        backTo="/shops"
        backLabel="Danh sách sạp"
        actions={
          state.shop ? <StatusBadge value={state.shop.status} /> : null
        }
      />

      {!isAdmin ? <AlertBanner tone="info" text="Tài khoản hiện tại chỉ có quyền xem." /> : null}
      <AlertBanner tone="danger" text={state.error} />

      <Card title="Thông tin &amp; Kiểm duyệt sạp hàng" loading={state.loading}>
        {state.shop ? (
          <ActionForm
            currentValue={state.shop.status}
            options={shopStatuses}
            buttonLabel={state.saving === "shop" ? "Đang lưu..." : "Cập nhật trạng thái"}
            disabled={!isAdmin || state.saving === "shop" || !state.shop.version}
            summary={[
              ["Chủ sở hữu", <span key="o" className="mono">{shortText(state.shop.ownerUserId, 10, 6)}</span>],
              ["Điện thoại / Zalo", `${state.shop.phone || "Chưa có"}${state.shop.zalo ? ` · Zalo: ${state.shop.zalo}` : ""}`],
              ["Giờ mở cửa", state.shop.openHours || "Chưa khai báo"],
              [
                "Độ tin cậy",
                state.shop.trustSummary?.grade === "new"
                  ? "Sạp mới mở"
                  : `${roundNumber(state.shop.trustSummary?.score, 0)}/100 · ${labelOf(state.shop.trustSummary?.grade || "new")}`,
              ],
            ]}
            onSubmit={({ value, note }) => moderateShop(value, note)}
          />
        ) : null}
      </Card>

      <Card title={`Cam kết lô hàng & Bằng chứng Blockchain (${state.pledges.length})`} loading={state.loading}>
        <div className="grid-split">
          <div>
            {state.pledges.map((pledge) => {
              const selected = proof?.pledgeId === pledge.pledgeId;
              return (
                <div className={`pledge-row${selected ? " selected" : ""}`} key={pledge.pledgeId}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="mono text-strong break-all">{pledge.pledgeId}</div>
                      <div className="text-small text-muted mono">SHA-256: {shortText(pledge.dataHash, 14, 10)}</div>
                    </div>
                    <StatusBadge value={pledge.integrityStatus || "pending_anchor"} />
                  </div>

                  <div className="meta-grid" style={{ marginBottom: 12 }}>
                    <div className="meta-item">
                      <span className="meta-label">Danh mục</span>
                      <span className="meta-value">{pledge.category || "—"}</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Điểm cam kết</span>
                      <span className="meta-value">{roundNumber(pledge.score)}/10</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Trạng thái Besu</span>
                      <span className="meta-value">{labelOf(pledge.chainAnchorStatus || "pending_anchor")}</span>
                    </div>
                  </div>

                  <div className="btn-row">
                    <button
                      type="button"
                      className={`btn btn-sm ${selected ? "btn-primary" : "btn-brand-soft"}`}
                      onClick={() => viewProof(pledge.pledgeId)}
                    >
                      <Icon name="shield" size={14} />
                      <span>{selected ? "Đang đối chiếu" : "Đối chiếu Blockchain"}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!isAdmin || state.saving === `reanchor:${pledge.pledgeId}`}
                      onClick={() => runIntegrityAction(pledge, "reanchor")}
                    >
                      {state.saving === `reanchor:${pledge.pledgeId}` ? "Đang ghi..." : "Ghi lại lên Besu"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      disabled={!isAdmin || state.saving === `revoke:${pledge.pledgeId}`}
                      onClick={() => runIntegrityAction(pledge, "revoke")}
                    >
                      {state.saving === `revoke:${pledge.pledgeId}` ? "Đang hủy..." : "Thu hồi"}
                    </button>
                  </div>
                </div>
              );
            })}
            {!state.loading && !state.pledges.length ? <EmptyState text="Sạp hàng này chưa có cam kết lô hàng nào." /> : null}
          </div>

          <div className="proof-side-panel">
            {proof ? (
              <div>
                <div className={`proof-banner ${proofBannerClass}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <strong style={{ fontSize: 15 }}>{localizeProofHeadline(proof)}</strong>
                    <StatusBadge value={proof.integrity?.onChainMatch ? "true" : "false"} label={proof.integrity?.onChainMatch ? "Khớp Besu" : "Chưa khớp"} />
                  </div>
                  <p style={{ margin: 0, fontSize: 13 }}>{localizeProofSummary(proof)}</p>
                </div>

                <div className="proof-kv">
                  <ProofRow label="Trạng thái toàn vẹn" value={labelOf(proof.integrity?.integrityStatus || "pending_anchor")} />
                  <ProofRow label="Trạng thái neo chuỗi" value={labelOf(proof.integrity?.chainAnchorStatus || "pending_anchor")} />
                  {proof.integrity?.mismatchReason ? (
                    <ProofRow label="Lý do lệch dữ liệu" value={reasonLabelOf(proof.integrity.mismatchReason)} danger />
                  ) : null}
                  <ProofRow
                    label="Mã băm dữ liệu (SHA-256)"
                    value={proof.integrity?.dataHash || "—"}
                    mono
                    onCopy={() => copyValue(proof.integrity?.dataHash, "SHA-256")}
                  />
                  <ProofRow
                    label="Mã giao dịch Besu (TxHash)"
                    value={proof.integrity?.chainTxHash || "Chưa có giao dịch"}
                    mono
                    onCopy={proof.integrity?.chainTxHash ? () => copyValue(proof.integrity?.chainTxHash, "TxHash") : null}
                  />
                  <ProofRow
                    label="Số khối (Block #)"
                    value={proof.integrity?.chainBlockNumber ? `#${proof.integrity.chainBlockNumber}` : "—"}
                    mono
                  />
                </div>

                <div className="btn-row" style={{ marginBottom: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={state.saving === `proof:${proof.pledgeId}`}
                    onClick={() => viewProof(proof.pledgeId)}
                  >
                    <Icon name="refresh" size={14} />
                    <span>{state.saving === `proof:${proof.pledgeId}` ? "Đang đối chiếu..." : "Kiểm tra lại trên Besu"}</span>
                  </button>
                  <Link
                    className="btn btn-secondary btn-sm"
                    to={
                      proof.integrity?.chainTxHash
                        ? `/blockscan?tx=${encodeURIComponent(proof.integrity.chainTxHash)}`
                        : `/blockscan?record=${encodeURIComponent(proof.pledgeId)}`
                    }
                  >
                    <Icon name="blocks" size={14} />
                    <span>Mở trên Blockscan</span>
                  </Link>
                </div>

                {(proof.recommendedActions || []).length ? (
                  <div className="btn-row">
                    {proof.recommendedActions.map((item) => (
                      <span className="badge badge-neutral" key={item}>{localizeProofAction(item)}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="alert">
                <Icon name="chain" size={18} />
                <div>Chọn một cam kết ở cột bên trái để đối chiếu trực tiếp mã băm MongoDB với bản ghi trên mạng Blockchain Besu.</div>
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card title={`Sản phẩm của sạp (${state.products.length})`} loading={state.loading}>
        {state.products.map((product, idx) => (
          <div key={product.productId}>
            {idx > 0 ? <div className="section-divider" /> : null}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <MediaThumb src={(product.imageUrls || [])[0]} alt={product.name} size={52} emptyLabel="Ảnh SP" />
                <div>
                  <div className="text-strong" style={{ fontSize: 15 }}>{product.name}</div>
                  <div className="text-small text-muted">
                    {product.category || "Chưa phân loại"} ·{" "}
                    <span className="price-text">
                      {formatVnd(product.price)}/{product.unit || "kg"}
                    </span>{" "}
                    · Độ tươi: {roundNumber(product.freshnessScore)}/10
                  </div>
                </div>
              </div>
              <StatusBadge value={product.status} />
            </div>

            <ActionForm
              currentValue={product.status}
              options={productStatuses}
              buttonLabel={state.saving === product.productId ? "Đang lưu..." : "Lưu duyệt SP"}
              disabled={!isAdmin || state.saving === product.productId}
              summary={[]}
              onSubmit={({ value, note }) => moderateProduct(product, value, note)}
            />

            {(state.reportsByProduct[product.productId] || []).length > 0 ? (
              <div style={{ marginTop: 14, paddingLeft: 14, borderLeft: "2px solid var(--border)" }}>
                <div className="text-small text-strong" style={{ marginBottom: 8 }}>
                  Báo cáo độ tươi ({(state.reportsByProduct[product.productId] || []).length})
                </div>
                {(state.reportsByProduct[product.productId] || []).map((report) => (
                  <div key={report.reportId} style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <MediaThumb src={report.imageUrl || report.imageCid} alt={report.reportId} size={40} emptyLabel="Ảnh" />
                        <div>
                          <span className="mono text-strong">{shortText(report.reportId)}</span>{" "}
                          <span className="text-small text-muted">· {roundNumber(report.score)}/10 · {formatDateTime(report.updatedAt)}</span>
                          <div className="text-small text-secondary">{report.comment || "Không có ghi chú"}</div>
                        </div>
                      </div>
                      <StatusBadge value={report.status} />
                    </div>
                    <ActionForm
                      currentValue={report.status}
                      options={reportStatuses}
                      buttonLabel={state.saving === report.reportId ? "Đang lưu..." : "Duyệt báo cáo"}
                      disabled={!isAdmin || state.saving === report.reportId}
                      summary={[]}
                      onSubmit={({ value, note }) => moderateReport(report, value, note)}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {!state.loading && !state.products.length ? <EmptyState text="Sạp hàng này chưa có sản phẩm nào." /> : null}
      </Card>

      <Card title={`Đánh giá từ khách hàng (${state.reviews.length})`} loading={state.loading} flush>
        <DataTable
          columns={["Người đánh giá", "Số sao", "Trạng thái", "Thời gian", "Nhận xét"]}
          rows={state.reviews.map((review) => [
            <div key={`${review.reviewId}-u`}>
              <div className="text-strong">{review.reviewerName || shortText(review.reviewerUserId, 10, 6)}</div>
              {review.reviewerName ? (
                <div className="text-small text-muted mono">{shortText(review.reviewerUserId, 10, 6)}</div>
              ) : null}
            </div>,
            <strong key={`${review.reviewId}-r`}>{review.rating}/5</strong>,
            <StatusBadge key={`${review.reviewId}-s`} value={review.status} />,
            <span key={`${review.reviewId}-t`} className="text-small text-muted">{formatDateTime(review.updatedAt)}</span>,
            review.comment || <span className="text-muted">Không có nhận xét</span>,
          ])}
          emptyText="Chưa có đánh giá nào cho sạp hàng này."
        />
      </Card>
    </>
  );
}

function ProofRow({ label, value, mono = false, danger = false, onCopy = null }) {
  return (
    <div className="proof-kv-row">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span className="meta-label">{label}</span>
        {onCopy ? (
          <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 24, padding: "0 6px" }} onClick={onCopy}>
            <Icon name="copy" size={13} />
            <span>Chép</span>
          </button>
        ) : null}
      </div>
      <div
        className={`${mono ? "mono" : "text-strong"} break-all`}
        style={danger ? { color: "var(--danger)", fontWeight: 600 } : undefined}
      >
        {value}
      </div>
    </div>
  );
}

function ActionForm({ currentValue, options, buttonLabel, disabled, summary, onSubmit }) {
  const effectiveOptions = currentValue && !options.includes(currentValue) ? [currentValue, ...options] : options;
  const [value, setValue] = useState(currentValue || effectiveOptions[0] || "");
  const [note, setNote] = useState("");

  useEffect(() => {
    setValue(currentValue || effectiveOptions[0] || "");
  }, [currentValue, options]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ value, note });
      }}
    >
      {summary.length > 0 ? (
        <div className="meta-grid" style={{ marginBottom: 14 }}>
          {summary.map(([label, content]) => (
            <div className="meta-item" key={label}>
              <span className="meta-label">{label}</span>
              <span className="meta-value">{content}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="field-grid">
        <div className="field" style={{ maxWidth: 200 }}>
          <label>Trạng thái mới</label>
          <select className="select select-sm" value={value} onChange={(event) => setValue(event.target.value)}>
            {effectiveOptions.map((option) => (
              <option key={option} value={option}>{labelOf(option)}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Ghi chú kiểm duyệt</label>
          <input
            className="input input-sm"
            placeholder="Nhập lý do thay đổi trạng thái..."
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={disabled}>
            {buttonLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
