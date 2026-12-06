import { useEffect, useMemo, useState } from "react";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import PaginationBar from "../components/PaginationBar.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf } from "../lib/constants.js";
import { formatDateTime, fromDatetimeLocalInput, shortText, toDatetimeLocalInput } from "../lib/format.js";

const defaultFilters = {
  actorUserId: "",
  resourceType: "",
  status: "",
  createdAfter: "",
  createdBefore: "",
  page: "1",
};

export default function ModerationLogsPage() {
  const api = useApi();
  const [filters, setFilters] = useState(defaultFilters);
  const [state, setState] = useState({ loading: true, error: "", items: [], pagination: null });

  const actionByResource = {
    buyer_check: "buyer_check.moderated",
    product_freshness_report: "product_freshness_report.moderated",
    shop: "shop.moderated",
    product: "product.moderated",
  };

  const query = useMemo(
    () => ({
      resourceType: filters.resourceType,
      actorUserId: filters.actorUserId,
      status: filters.status,
      action: actionByResource[filters.resourceType] || "",
      createdAfter: fromDatetimeLocalInput(filters.createdAfter),
      createdBefore: fromDatetimeLocalInput(filters.createdBefore),
      page: Number(filters.page || "1"),
      pageSize: 20,
    }),
    [filters],
  );

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await api.get("/events", query);
        if (!active) return;
        const rawItems = response.items || [];
        const items = filters.resourceType
          ? rawItems
          : rawItems.filter((event) => {
              const action = String(event.action || "").toLowerCase();
              return (
                action.endsWith(".moderated") ||
                action.endsWith(".reviewed") ||
                action === "user.role_updated" ||
                action === "user.status_updated" ||
                action === "pledge.reanchored" ||
                action === "pledge.revoked"
              );
            });
        setState({
          loading: false,
          error: "",
          items,
          pagination: response.pagination || null,
        });
      } catch (error) {
        if (!active) return;
        setState({ loading: false, error: error.message, items: [], pagination: null });
      }
    }
    setState((current) => ({ ...current, loading: true, error: "" }));
    load();
    return () => {
      active = false;
    };
  }, [api, query]);

  return (
    <>
      <PageHeader title="Lịch sử duyệt" subtitle="Theo dõi toàn bộ thao tác kiểm duyệt theo quản trị viên, thời gian và ghi chú" />
      <AlertBanner tone="danger" text={state.error} />

      <Card title="Bộ lọc">
        <div className="field-grid">
          <div className="field">
            <label>Loại đối tượng</label>
            <select
              className="select select-sm"
              value={filters.resourceType}
              onChange={(event) => setFilters((current) => ({ ...current, resourceType: event.target.value, page: "1" }))}
            >
              <option value="">Tất cả</option>
              <option value="buyer_check">Lượt kiểm tra khách</option>
              <option value="product_freshness_report">Báo cáo độ tươi</option>
              <option value="shop">Cửa hàng</option>
              <option value="product">Sản phẩm</option>
            </select>
          </div>
          <div className="field">
            <label>Mã quản trị viên</label>
            <input className="input input-sm" value={filters.actorUserId} onChange={(e) => setFilters((c) => ({ ...c, actorUserId: e.target.value, page: "1" }))} />
          </div>
          <div className="field">
            <label>Từ ngày</label>
            <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdAfter)} onChange={(e) => setFilters((c) => ({ ...c, createdAfter: e.target.value, page: "1" }))} />
          </div>
          <div className="field">
            <label>Đến ngày</label>
            <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdBefore)} onChange={(e) => setFilters((c) => ({ ...c, createdBefore: e.target.value, page: "1" }))} />
          </div>
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilters(defaultFilters)}>
              Đặt lại
            </button>
          </div>
        </div>
      </Card>

      <Card title="Dòng thời gian kiểm duyệt" loading={state.loading} flush>
        {state.loading ? (
          <SkeletonTable columns={5} rows={7} />
        ) : state.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người duyệt</th>
                  <th>Đối tượng</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((event) => {
                  const payload = safeParse(event.payloadJson);
                  const note = payload?.after?.moderationNote || payload?.moderationNote || "";
                  return (
                    <tr key={event.eventId}>
                      <td className="text-small text-muted tabular">{formatDateTime(event.createdAt)}</td>
                      <td className="mono text-small">{shortText(event.actorUserId, 10, 6)}</td>
                      <td>
                        <div className="text-strong">{labelOf(event.resourceType)}</div>
                        <div className="text-small text-muted mono">{shortText(event.resourceId, 10, 6)}</div>
                      </td>
                      <td><StatusBadge value={event.status} /></td>
                      <td>{note || <span className="text-muted">Không có ghi chú</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Không có bản ghi kiểm duyệt nào phù hợp." />
        )}

        <PaginationBar
          page={Number(filters.page || "1")}
          hasNext={Boolean(state.pagination && state.pagination.page < state.pagination.totalPages)}
          onPrevious={() => setFilters((current) => ({ ...current, page: String(Math.max(Number(current.page || "1") - 1, 1)) }))}
          onNext={() => setFilters((current) => ({ ...current, page: String(Number(current.page || "1") + 1) }))}
          summary={state.pagination ? `Trang ${state.pagination.page} / ${state.pagination.totalPages} · Tổng ${state.pagination.totalItems} bản ghi` : ""}
        />
      </Card>
    </>
  );
}

function safeParse(value) {
  if (typeof value !== "string" || !value.trim()) return {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}
