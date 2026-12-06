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
import { labelOf, reportStatuses } from "../lib/constants.js";
import { downloadCsv, downloadJson } from "../lib/export.js";
import { formatDateTime, fromDatetimeLocalInput, roundNumber, shortText, toDatetimeLocalInput } from "../lib/format.js";

const defaultFilters = {
  reportId: "",
  reporterUserId: "",
  shopId: "",
  productId: "",
  status: "",
  createdAfter: "",
  createdBefore: "",
  page: "1",
};
const MODERATION_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 0 };

export default function FreshnessReportsPage() {
  const api = useApi();
  const toast = useToast();
  const { me } = useOutletContext() || {};
  const isAdmin = String(me?.role || "").toLowerCase() === "admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => ({ ...defaultFilters, ...Object.fromEntries(searchParams.entries()) }), [searchParams]);
  const [state, setState] = useState({ loading: true, error: "", items: [], pagination: null, selected: [], applying: false });
  const [bulk, setBulk] = useState({ status: "flagged", note: "" });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await api.get("/admin/product-freshness-reports", {
          reportId: filters.reportId,
          shopId: filters.shopId,
          productId: filters.productId,
          reporterUserId: filters.reporterUserId,
          status: filters.status,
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
          selected: current.selected.filter((id) => (response.items || []).some((item) => item.reportId === id)),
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
  }, [api, filters.reportId, filters.reporterUserId, filters.shopId, filters.productId, filters.status, filters.createdAfter, filters.createdBefore, filters.page]);

  async function moderateOne(item, status, moderationNote) {
    setState((current) => ({ ...current, applying: true, error: "" }));
    try {
      const updated = await patchReportWithRetry(api, item, { status, moderationNote });
      setState((current) => ({
        ...current,
        applying: false,
        items: current.items.map((row) => (row.reportId === item.reportId ? { ...row, ...updated } : row)),
      }));
      toast.success(`Đã cập nhật báo cáo → ${labelOf(status)}`);
    } catch (error) {
      setState((current) => ({ ...current, applying: false, error: describeModerationError(error) }));
    }
  }

  async function applyBulkModeration() {
    const targets = state.items.filter((item) => state.selected.includes(item.reportId));
    if (!targets.length) return;
    setState((current) => ({ ...current, applying: true, error: "" }));
    try {
      const updates = await Promise.all(
        targets.map(async (item) => {
          const updated = await patchReportWithRetry(api, item, {
            status: bulk.status,
            moderationNote: bulk.note || suggestReportNoteForStatus(bulk.status),
          });
          return { reportId: item.reportId, updated };
        }),
      );
      const updateMap = new Map(updates.map((entry) => [entry.reportId, entry.updated]));
      setState((current) => ({
        ...current,
        applying: false,
        selected: [],
        items: current.items.map((item) => (updateMap.has(item.reportId) ? { ...item, ...updateMap.get(item.reportId) } : item)),
      }));
      toast.success(`Đã duyệt ${updates.length} báo cáo độ tươi`);
    } catch (error) {
      setState((current) => ({ ...current, applying: false, error: describeModerationError(error) }));
    }
  }

  function toggleSelected(reportId) {
    setState((current) => ({
      ...current,
      selected: current.selected.includes(reportId)
        ? current.selected.filter((id) => id !== reportId)
        : [...current.selected, reportId],
    }));
  }

  return (
    <>
      <PageHeader
        title="Báo cáo độ tươi"
        subtitle="Rà soát ảnh và điểm chấm ONNX trên thiết bị hoặc tự đánh giá trước khi hiển thị công khai"
        actions={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                downloadCsv(
                  `freshness-reports-page-${filters.page || "1"}.csv`,
                  ["reportId", "shopId", "productId", "reporterUserId", "status", "reviewStatus", "score", "category", "confidence", "comment", "createdAt"],
                  state.items.map((item) => [
                    item.reportId,
                    item.shopId,
                    item.productId,
                    item.reporterUserId,
                    item.status,
                    item.reviewStatus,
                    item.score,
                    item.category,
                    item.confidence,
                    item.comment,
                    item.createdAt,
                  ]),
                )
              }
            >
              <Icon name="download" size={14} />
              <span>Xuất CSV</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadJson(`freshness-reports-page-${filters.page || "1"}.json`, state.items)}>
              Xuất JSON
            </button>
          </div>
        }
      />

      <AlertBanner tone="danger" text={state.error} />
      {!isAdmin ? <AlertBanner tone="info" text="Tài khoản hiện tại chỉ có quyền xem." /> : null}

      <Card
        title="Bộ lọc"
        actions={
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdvancedFilters((prev) => !prev)}>
              {showAdvancedFilters ? "Ẩn lọc nâng cao" : "Lọc theo mã / thời gian"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchParams({})}>
              Đặt lại
            </button>
          </div>
        }
      >
        <div className="filter-pills">
          <button
            type="button"
            className={`filter-pill${filters.status === "" ? " active" : ""}`}
            onClick={() => setSearchParams(compactQuery({ ...filters, status: "", page: "1" }))}
          >
            Tất cả
          </button>
          {reportStatuses.map((option) => (
            <button
              key={option}
              type="button"
              className={`filter-pill${filters.status === option ? " active" : ""}`}
              onClick={() => setSearchParams(compactQuery({ ...filters, status: option, page: "1" }))}
            >
              {labelOf(option)}
            </button>
          ))}
        </div>

        {showAdvancedFilters ? (
          <div className="field-grid" style={{ marginTop: 14 }}>
            <div className="field">
              <label>Mã báo cáo</label>
              <input className="input input-sm" value={filters.reportId} onChange={(e) => setSearchParams(compactQuery({ ...filters, reportId: e.target.value, page: "1" }))} />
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
            {reportStatuses.map((option) => (
              <option key={option} value={option}>{labelOf(option)}</option>
            ))}
          </select>
          <input
            className="input input-sm"
            style={{ flex: 1, minWidth: 220 }}
            value={bulk.note}
            onChange={(event) => setBulk((current) => ({ ...current, note: event.target.value }))}
            placeholder={suggestReportNoteForStatus(bulk.status)}
          />
          <button type="button" className="btn btn-primary btn-sm" disabled={!isAdmin || state.applying} onClick={applyBulkModeration}>
            {state.applying ? "Đang áp dụng..." : "Áp dụng hàng loạt"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState((current) => ({ ...current, selected: [] }))}>
            Bỏ chọn
          </button>
        </div>
      ) : null}

      <Card title="Danh sách báo cáo độ tươi" loading={state.loading} flush>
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
                        setState((current) => ({ ...current, selected: event.target.checked ? current.items.map((item) => item.reportId) : [] }))
                      }
                    />
                  </th>
                  <th>Ảnh chụp</th>
                  <th>Mã báo cáo &amp; Sạp</th>
                  <th>Trạng thái</th>
                  <th>Điểm &amp; Đối chứng</th>
                  <th>Nhận xét</th>
                  <th>Thời gian</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((item) => (
                  <tr key={item.reportId}>
                    <td>
                      <input type="checkbox" checked={state.selected.includes(item.reportId)} onChange={() => toggleSelected(item.reportId)} />
                    </td>
                    <td>
                      <MediaThumb
                        src={item.imageUrl || item.imageCid}
                        alt={`Báo cáo độ tươi ${item.reportId}`}
                        size={52}
                        emptyLabel="Không có ảnh"
                      />
                    </td>
                    <td>
                      <div className="mono text-strong">{shortText(item.reportId, 10, 6)}</div>
                      <div className="text-small">
                        {item.shopId ? <Link to={`/shops/${item.shopId}`}>Mở sạp</Link> : "—"}
                      </div>
                      <div className="text-small text-muted mono">SP: {shortText(item.productId, 8, 5)}</div>
                    </td>
                    <td>
                      <StatusBadge value={item.status || "active"} />
                    </td>
                    <td className="tabular">
                      <strong>{roundNumber(item.score)}/10</strong>
                      <div className="text-small text-muted">
                        {item.category || "—"} · tin cậy {roundNumber((item.confidence || 0) * 100, 0)}%
                      </div>
                      <div className="text-small text-secondary">{reviewStatusLabel(item.reviewStatus)}</div>
                    </td>
                    <td style={{ maxWidth: 240 }}>{item.comment || <span className="text-muted">Không có ghi chú</span>}</td>
                    <td className="text-small text-muted tabular">{formatDateTime(item.updatedAt || item.createdAt)}</td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-brand-soft btn-sm"
                          disabled={!isAdmin || state.applying}
                          onClick={() => moderateOne(item, "active", "Kích hoạt lại sau khi xác minh")}
                        >
                          Duyệt hiển thị
                        </button>
                        <button
                          type="button"
                          className="btn btn-warn-soft btn-sm"
                          disabled={!isAdmin || state.applying}
                          onClick={() => moderateOne(item, "flagged", "Gắn cờ theo dõi sau khi quản trị xem xét")}
                        >
                          Gắn cờ
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-sm"
                          disabled={!isAdmin || state.applying}
                          onClick={() => moderateOne(item, "rejected", "Từ chối do báo cáo không hợp lệ")}
                        >
                          Từ chối
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Chưa có báo cáo độ tươi nào phù hợp bộ lọc." />
        )}

        <PaginationBar
          page={Number(filters.page || "1")}
          hasNext={Boolean(state.pagination && state.pagination.page < state.pagination.totalPages)}
          onPrevious={() => setSearchParams(compactQuery({ ...filters, page: String(Math.max(Number(filters.page || "1") - 1, 1)) }))}
          onNext={() => setSearchParams(compactQuery({ ...filters, page: String(Number(filters.page || "1") + 1) }))}
          summary={state.pagination ? `Trang ${state.pagination.page} / ${state.pagination.totalPages} · Tổng ${state.pagination.totalItems} báo cáo` : ""}
        />
      </Card>
    </>
  );
}

async function patchReportWithRetry(api, item, input) {
  try {
    return await api.patch(`/admin/product-freshness-reports/${item.reportId}/moderation`, {
      expectedVersion: Number(item.version || 1),
      status: input.status,
      moderationNote: input.moderationNote || "",
    }, MODERATION_REQUEST_OPTIONS);
  } catch (error) {
    if (!String(error.message || "").toLowerCase().includes("version conflict")) throw error;
    const latest = await api.get("/admin/product-freshness-reports", { reportId: item.reportId, page: 1, pageSize: 1 }, { timeoutMs: 45000, retryCount: 1 });
    const latestVersion = latest.items?.[0]?.version || item.version || 1;
    return api.patch(`/admin/product-freshness-reports/${item.reportId}/moderation`, {
      expectedVersion: Number(latestVersion),
      status: input.status,
      moderationNote: input.moderationNote || "",
    }, MODERATION_REQUEST_OPTIONS);
  }
}

function reviewStatusLabel(reviewStatus) {
  switch (reviewStatus) {
    case "pending_review":
      return "Chờ quản trị duyệt";
    case "verified":
      return "Đã xác thực (ONNX/Quản trị)";
    case "disputed":
      return "Lệch điểm — tranh chấp";
    case "failed":
      return "Lỗi xử lý";
    case "self_reported":
      return "Khách tự chấm";
    default:
      return reviewStatus || "Không rõ nguồn";
  }
}

function suggestReportNoteForStatus(status) {
  if (status === "flagged") return "Gắn cờ theo dõi sau khi quản trị xem xét";
  if (status === "rejected") return "Từ chối do báo cáo không hợp lệ";
  return "Kích hoạt lại sau khi xác minh";
}

function compactQuery(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== "" && value !== undefined && value !== null));
}

function describeModerationError(error) {
  if (error?.status === 403) return "Tài khoản hiện tại không có quyền duyệt các mục này.";
  if (error?.name === "TimeoutError") return "Không nhận được phản hồi từ máy chủ trong thời gian cho phép.";
  return error?.message || "Không thể xử lý yêu cầu.";
}
