import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { Icon } from "../components/Icons.jsx";
import MediaThumb from "../components/MediaThumb.jsx";
import PageHeader from "../components/PageHeader.jsx";
import PaginationBar from "../components/PaginationBar.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { buyerCheckStatuses, labelOf, reasonLabelOf } from "../lib/constants.js";
import { downloadCsv, downloadJson } from "../lib/export.js";
import { formatDateTime, fromDatetimeLocalInput, roundNumber, shortText, toDatetimeLocalInput } from "../lib/format.js";

const defaultFilters = {
  checkId: "",
  buyerUserId: "",
  shopId: "",
  bundleId: "",
  productId: "",
  status: "",
  verdict: "",
  createdAfter: "",
  createdBefore: "",
  page: "1",
};
const MODERATION_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 0 };

export default function BuyerChecksPage() {
  const api = useApi();
  const toast = useToast();
  const { me } = useOutletContext() || {};
  const isAdmin = String(me?.role || "").toLowerCase() === "admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => ({ ...defaultFilters, ...Object.fromEntries(searchParams.entries()) }), [searchParams]);
  const [state, setState] = useState({ loading: true, error: "", items: [], pagination: null, selected: [], applyingKey: "" });
  const [bulk, setBulk] = useState({ status: "flagged", note: "" });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await api.get("/admin/buyer-checks", {
          checkId: filters.checkId,
          shopId: filters.shopId,
          bundleId: filters.bundleId,
          productId: filters.productId,
          buyerUserId: filters.buyerUserId,
          status: filters.status,
          verdict: filters.verdict,
          createdAfter: fromDatetimeLocalInput(filters.createdAfter),
          createdBefore: fromDatetimeLocalInput(filters.createdBefore),
          page: Number(filters.page || "1"),
          pageSize: 20,
        });
        if (!active) return;
        setState((current) => ({
          ...current,
          loading: false,
          error: "",
          items: response.items || [],
          pagination: response.pagination || null,
          selected: current.selected.filter((id) => (response.items || []).some((item) => item.checkId === id)),
        }));
      } catch (error) {
        if (!active) return;
        setState((current) => ({ ...current, loading: false, error: describeModerationError(error), items: [], pagination: null, selected: [] }));
      }
    }

    setState((current) => ({ ...current, loading: true, error: "" }));
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [api, filters.checkId, filters.shopId, filters.bundleId, filters.productId, filters.buyerUserId, filters.status, filters.verdict, filters.createdAfter, filters.createdBefore, filters.page]);

  async function moderateOne(item, status, moderationNote) {
    const key = `${item.checkId}:${status}`;
    setState((current) => ({ ...current, applyingKey: key, error: "" }));
    try {
      const updated = await patchBuyerCheckWithRetry(api, item, { status, moderationNote });
      setState((current) => {
        const nextItems = current.items
          .map((row) => (row.checkId === item.checkId ? { ...row, ...updated } : row))
          .filter((row) => matchesActiveFilters(row, filters));
        return {
          ...current,
          applyingKey: "",
          items: nextItems,
          selected: current.selected.filter((id) => nextItems.some((row) => row.checkId === id)),
        };
      });
      toast.success(`Đã cập nhật lượt kiểm tra → ${labelOf(updated.verdict || status)}`);
    } catch (error) {
      setState((current) => ({ ...current, applyingKey: "", error: describeModerationError(error) }));
    }
  }

  async function applyBulkModeration() {
    const targets = state.items.filter((item) => state.selected.includes(item.checkId));
    if (!targets.length) return;
    setState((current) => ({ ...current, applyingKey: "bulk", error: "" }));
    try {
      const updates = await Promise.all(
        targets.map(async (item) => {
          const updated = await patchBuyerCheckWithRetry(api, item, {
            status: bulk.status,
            moderationNote: bulk.note || suggestBuyerNoteForStatus(bulk.status),
          });
          return { checkId: item.checkId, updated };
        }),
      );
      const updateMap = new Map(updates.map((entry) => [entry.checkId, entry.updated]));
      setState((current) => ({
        ...current,
        applyingKey: "",
        selected: [],
        items: current.items
          .map((item) => (updateMap.has(item.checkId) ? { ...item, ...updateMap.get(item.checkId) } : item))
          .filter((row) => matchesActiveFilters(row, filters)),
      }));
      toast.success(`Đã duyệt ${updates.length} lượt kiểm tra`);
    } catch (error) {
      setState((current) => ({ ...current, applyingKey: "", error: describeModerationError(error) }));
    }
  }

  function toggleSelected(checkId) {
    setState((current) => ({
      ...current,
      selected: current.selected.includes(checkId)
        ? current.selected.filter((id) => id !== checkId)
        : [...current.selected, checkId],
    }));
  }

  return (
    <>
      <PageHeader
        title="Lượt kiểm tra của khách"
        subtitle="Xem ảnh chụp đối chiếu tại sạp, chênh lệch điểm AI và duyệt các cảnh báo rủi ro"
        actions={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                downloadCsv(
                  `buyer-checks-page-${filters.page || "1"}.csv`,
                  ["checkId", "shopId", "bundleId", "productId", "buyerUserId", "status", "verdict", "trusted", "actualScore", "pledgedScore", "scoreDeltaAbs", "reasons", "createdAt"],
                  state.items.map((item) => [
                    item.checkId,
                    item.shopId,
                    item.bundleId,
                    item.productId,
                    item.buyerUserId,
                    item.status,
                    item.verdict,
                    item.trusted,
                    item.actualScore,
                    item.pledgedScore,
                    item.scoreDeltaAbs,
                    (item.reasons || []).join("|"),
                    item.createdAt,
                  ]),
                )
              }
            >
              <Icon name="download" size={14} />
              <span>Xuất CSV</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadJson(`buyer-checks-page-${filters.page || "1"}.json`, state.items)}>
              Xuất JSON
            </button>
          </div>
        }
      />

      <AlertBanner tone="danger" text={state.error} />
      {!isAdmin ? <AlertBanner tone="info" text="Tài khoản hiện tại chỉ có quyền xem." /> : null}

      <Card
        title="Bộ lọc nhanh"
        actions={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
            >
              {showAdvancedFilters ? "Ẩn lọc nâng cao" : "Lọc theo mã / thời gian"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchParams({})}>
              Đặt lại
            </button>
          </div>
        }
      >
        <div className="field-grid">
          <div className="field">
            <label>Kết luận đối chiếu</label>
            <div className="filter-pills">
              {[
                { value: "", label: "Tất cả" },
                { value: "pending", label: "Chờ duyệt" },
                { value: "high_risk", label: "Rủi ro cao" },
                { value: "warning", label: "Cần chú ý" },
                { value: "trusted", label: "Đáng tin cậy" },
                { value: "no_pledge", label: "Chưa có cam kết" },
              ].map((option) => (
                <button
                  key={option.value || "all"}
                  type="button"
                  className={`filter-pill${filters.verdict === option.value ? " active" : ""}`}
                  onClick={() => setSearchParams(compactQuery({ ...filters, verdict: option.value, page: "1" }))}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field" style={{ maxWidth: 220 }}>
            <label>Trạng thái duyệt</label>
            <select
              className="select select-sm"
              value={filters.status}
              onChange={(event) => setSearchParams(compactQuery({ ...filters, status: event.target.value, page: "1" }))}
            >
              <option value="">Tất cả</option>
              <option value="pending_review">Chờ duyệt</option>
              {buyerCheckStatuses.map((option) => (
                <option key={option} value={option}>{labelOf(option)}</option>
              ))}
            </select>
          </div>
        </div>

        {showAdvancedFilters ? (
          <div className="field-grid" style={{ marginTop: 14 }}>
            <div className="field">
              <label>Mã kiểm tra</label>
              <input className="input input-sm" value={filters.checkId} onChange={(e) => setSearchParams(compactQuery({ ...filters, checkId: e.target.value, page: "1" }))} />
            </div>
            <div className="field">
              <label>Mã cửa hàng</label>
              <input className="input input-sm" value={filters.shopId} onChange={(e) => setSearchParams(compactQuery({ ...filters, shopId: e.target.value, page: "1" }))} />
            </div>
            <div className="field">
              <label>Mã sản phẩm</label>
              <input className="input input-sm" value={filters.productId} onChange={(e) => setSearchParams(compactQuery({ ...filters, productId: e.target.value, page: "1" }))} />
            </div>
            <div className="field">
              <label>Mã lô (Bundle)</label>
              <input className="input input-sm" value={filters.bundleId} onChange={(e) => setSearchParams(compactQuery({ ...filters, bundleId: e.target.value, page: "1" }))} />
            </div>
            <div className="field">
              <label>Từ ngày</label>
              <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdAfter)} onChange={(e) => setSearchParams(compactQuery({ ...filters, createdAfter: e.target.value, page: "1" }))} />
            </div>
            <div className="field">
              <label>Đến ngày</label>
              <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdBefore)} onChange={(e) => setSearchParams(compactQuery({ ...filters, createdBefore: e.target.value, page: "1" }))} />
            </div>
          </div>
        ) : null}
      </Card>

      {state.selected.length > 0 ? (
        <div className="bulk-bar">
          <span className="bulk-count">Đã chọn {state.selected.length} mục</span>
          <select
            className="select select-sm"
            style={{ width: 160 }}
            value={bulk.status}
            onChange={(event) => setBulk((current) => ({ ...current, status: event.target.value }))}
          >
            {buyerCheckStatuses.map((option) => (
              <option key={option} value={option}>{labelOf(option)}</option>
            ))}
          </select>
          <input
            className="input input-sm"
            style={{ flex: 1, minWidth: 220 }}
            value={bulk.note}
            onChange={(event) => setBulk((current) => ({ ...current, note: event.target.value }))}
            placeholder={suggestBuyerNoteForStatus(bulk.status)}
          />
          <button type="button" className="btn btn-primary btn-sm" disabled={!isAdmin || Boolean(state.applyingKey)} onClick={applyBulkModeration}>
            {state.applyingKey === "bulk" ? "Đang áp dụng..." : "Áp dụng hàng loạt"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState((current) => ({ ...current, selected: [] }))}>
            Bỏ chọn
          </button>
        </div>
      ) : null}

      <Card title="Danh sách lượt kiểm tra" loading={state.loading} flush>
        {state.loading ? (
          <SkeletonTable columns={8} rows={6} />
        ) : state.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả"
                      checked={state.items.length > 0 && state.selected.length === state.items.length}
                      onChange={(event) =>
                        setState((current) => ({ ...current, selected: event.target.checked ? current.items.map((item) => item.checkId) : [] }))
                      }
                    />
                  </th>
                  <th>Ảnh chụp</th>
                  <th>Mã check &amp; Sạp</th>
                  <th>Kết luận</th>
                  <th>Điểm thực / Cam kết</th>
                  <th>Chi tiết cảnh báo</th>
                  <th>Thời gian</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((item) => (
                  <tr key={item.checkId}>
                    <td>
                      <input type="checkbox" checked={state.selected.includes(item.checkId)} onChange={() => toggleSelected(item.checkId)} />
                    </td>
                    <td>
                      <MediaThumb
                        src={item.imageUrl || item.imageCid}
                        alt={`Ảnh kiểm tra ${item.checkId}`}
                        size={52}
                        emptyLabel="Không có ảnh"
                      />
                    </td>
                    <td>
                      <div className="mono text-strong">{shortText(item.checkId, 10, 6)}</div>
                      <div className="text-small">
                        {item.shopId ? <Link to={`/shops/${item.shopId}`}>Mở sạp</Link> : "—"}
                        {item.pledgeId && item.shopId ? (
                          <>
                            {" · "}
                            <Link to={`/shops/${item.shopId}?focusPledgeId=${encodeURIComponent(item.pledgeId)}`}>Xem bằng chứng</Link>
                          </>
                        ) : null}
                      </div>
                      {item.bundleId ? <div className="text-small text-muted mono">Lô: {shortText(item.bundleId, 8, 5)}</div> : null}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                        <StatusBadge value={item.verdict || (item.trusted ? "trusted" : "warning")} />
                        <StatusBadge value={item.status || "completed"} />
                      </div>
                    </td>
                    <td className="tabular">
                      <strong>{roundNumber(item.actualScore)}</strong>
                      {item.pledgeId ? ` / ${roundNumber(item.pledgedScore)}` : ""}
                      <div className="text-small text-muted">Lệch Δ {roundNumber(item.scoreDeltaAbs)}</div>
                    </td>
                    <td className="text-small" style={{ maxWidth: 240 }}>
                      {(item.reasons || []).length ? (
                        (item.reasons || []).map((code) => <div key={code}>• {reasonLabelOf(code)}</div>)
                      ) : (
                        <span className="text-muted">Không có cảnh báo</span>
                      )}
                      {item.moderationNote ? (
                        <div className="text-muted" style={{ marginTop: 4 }}>
                          Duyệt: {item.moderationNote}
                        </div>
                      ) : null}
                    </td>
                    <td className="text-small text-muted tabular">{formatDateTime(item.updatedAt || item.createdAt)}</td>
                    <td>
                      {(() => {
                        const busy = Boolean(state.applyingKey);
                        const isConfirmed = item.status === "completed" && item.verdict !== "pending";
                        const isFlagged = item.status === "flagged";
                        const isRejected = item.status === "rejected";
                        return (
                          <div className="btn-row">
                            <button
                              type="button"
                              className="btn btn-brand-soft btn-sm"
                              disabled={!isAdmin || busy || isConfirmed}
                              onClick={() => moderateOne(item, "completed", "Đã xác nhận sau khi quản trị kiểm tra")}
                            >
                              {state.applyingKey === `${item.checkId}:completed`
                                ? "Đang duyệt…"
                                : isConfirmed
                                  ? "Đã xác nhận"
                                  : "Xác nhận"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-warn-soft btn-sm"
                              disabled={!isAdmin || busy || isFlagged}
                              onClick={() => moderateOne(item, "flagged", "Gắn cờ theo dõi do có tín hiệu rủi ro")}
                            >
                              {state.applyingKey === `${item.checkId}:flagged`
                                ? "Đang lưu…"
                                : isFlagged
                                  ? "Đã gắn cờ"
                                  : "Gắn cờ"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-soft btn-sm"
                              disabled={!isAdmin || busy || isRejected}
                              onClick={() => moderateOne(item, "rejected", "Từ chối do dữ liệu kiểm tra không hợp lệ")}
                            >
                              {state.applyingKey === `${item.checkId}:rejected`
                                ? "Đang lưu…"
                                : isRejected
                                  ? "Đã từ chối"
                                  : "Từ chối"}
                            </button>
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Chưa có lượt kiểm tra nào phù hợp bộ lọc." />
        )}

        <PaginationBar
          page={Number(filters.page || "1")}
          hasNext={Boolean(state.pagination && state.pagination.page < state.pagination.totalPages)}
          onPrevious={() => setSearchParams(compactQuery({ ...filters, page: String(Math.max(Number(filters.page || "1") - 1, 1)) }))}
          onNext={() => setSearchParams(compactQuery({ ...filters, page: String(Number(filters.page || "1") + 1) }))}
          summary={state.pagination ? `Trang ${state.pagination.page} / ${state.pagination.totalPages} · Tổng ${state.pagination.totalItems} lượt` : ""}
        />
      </Card>
    </>
  );
}

async function patchBuyerCheckWithRetry(api, item, input) {
  try {
    return await api.patch(`/admin/buyer-checks/${item.checkId}/moderation`, {
      expectedVersion: Number(item.version || 1),
      status: input.status,
      moderationNote: input.moderationNote || "",
    }, MODERATION_REQUEST_OPTIONS);
  } catch (error) {
    if (!String(error.message || "").toLowerCase().includes("version conflict")) throw error;
    const latest = await api.get("/admin/buyer-checks", { checkId: item.checkId, page: 1, pageSize: 1 }, { timeoutMs: 45000, retryCount: 1 });
    const latestVersion = latest.items?.[0]?.version || item.version || 1;
    return api.patch(`/admin/buyer-checks/${item.checkId}/moderation`, {
      expectedVersion: Number(latestVersion),
      status: input.status,
      moderationNote: input.moderationNote || "",
    }, MODERATION_REQUEST_OPTIONS);
  }
}

function matchesActiveFilters(row, filters) {
  if (filters.status && row.status !== filters.status) return false;
  if (filters.verdict && row.verdict !== filters.verdict) return false;
  return true;
}

function compactQuery(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== "" && value !== undefined && value !== null));
}

function suggestBuyerNoteForStatus(status) {
  if (status === "flagged") return "Gắn cờ theo dõi do có tín hiệu rủi ro";
  if (status === "rejected") return "Từ chối sau khi quản trị viên rà soát";
  return "Đã xác nhận sau khi quản trị viên kiểm tra";
}

function describeModerationError(error) {
  if (error?.status === 403) return "Tài khoản hiện tại không có quyền duyệt các mục này.";
  if (error?.name === "TimeoutError") return "Không nhận được phản hồi từ máy chủ trong thời gian cho phép.";
  return error?.message || "Không thể xử lý yêu cầu.";
}
