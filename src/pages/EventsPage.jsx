import { Fragment, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { Icon } from "../components/Icons.jsx";
import JsonViewer from "../components/JsonViewer.jsx";
import PageHeader from "../components/PageHeader.jsx";
import PaginationBar from "../components/PaginationBar.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { buildQuery, useApi } from "../lib/api.jsx";
import { labelOf } from "../lib/constants.js";
import { downloadCsv, downloadJson } from "../lib/export.js";
import { formatDateTime, fromDatetimeLocalInput, shortText, toDatetimeLocalInput } from "../lib/format.js";

const defaultFilters = {
  resourceType: "",
  resourceId: "",
  actorUserId: "",
  action: "",
  status: "",
  minSequence: "",
  maxSequence: "",
  createdAfter: "",
  createdBefore: "",
  page: "1",
  pageSize: "20",
};

export default function EventsPage() {
  const api = useApi();
  const [searchParams, setSearchParams] = useSearchParams();
  const committedFilters = readFilters(searchParams);
  const [filters, setFilters] = useState(committedFilters);
  const [state, setState] = useState({ loading: true, error: "", items: [], pagination: null, expandedEventId: "" });

  const searchKey = searchParams.toString();

  useEffect(() => {
    setFilters(readFilters(searchParams));
  }, [searchKey]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await api.get("/events", serializeFilters(readFilters(searchParams)));
        if (active) {
          setState((current) => ({
            ...current,
            loading: false,
            error: "",
            items: response.items || [],
            pagination: response.pagination || null,
          }));
        }
      } catch (error) {
        if (active) {
          setState((current) => ({ ...current, loading: false, error: error.message, items: [], pagination: null }));
        }
      }
    }
    setState((current) => ({ ...current, loading: true }));
    load();
    return () => {
      active = false;
    };
  }, [api, searchKey]);

  return (
    <>
      <PageHeader
        title="Nhật ký thay đổi & Xác thực chữ ký"
        subtitle="Chuỗi sự kiện liên kết SHA-256 và chữ ký Ed25519 lưu trên hệ thống — kiểm tra toàn vẹn bất kỳ lúc nào"
        actions={
          <div className="btn-row">
            <Link className="btn btn-primary btn-sm" to="/events/verify">
              <Icon name="shield" size={14} />
              <span>Kiểm tra chuỗi theo mục</span>
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                downloadCsv(
                  `events-page-${filters.page}.csv`,
                  ["eventId", "resourceType", "resourceId", "actorUserId", "action", "status", "sequence", "createdAt"],
                  state.items.map((event) => [
                    event.eventId,
                    event.resourceType,
                    event.resourceId,
                    event.actorUserId,
                    event.action,
                    event.status,
                    event.sequence,
                    event.createdAt,
                  ]),
                )
              }
            >
              <Icon name="download" size={14} />
              <span>CSV</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadJson(`events-page-${filters.page}.json`, state.items)}>
              JSON
            </button>
          </div>
        }
      />
      <AlertBanner tone="danger" text={state.error} />

      <Card title="Bộ lọc sự kiện">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSearchParams(serializeFilters({ ...filters, page: "1" }));
          }}
        >
          <div className="field-grid">
            <div className="field">
              <label>Loại mục</label>
              <input className="input input-sm" placeholder="shop, product, pledge..." value={filters.resourceType} onChange={(e) => setFilters((c) => ({ ...c, resourceType: e.target.value }))} />
            </div>
            <div className="field">
              <label>Mã mục</label>
              <input className="input input-sm" value={filters.resourceId} onChange={(e) => setFilters((c) => ({ ...c, resourceId: e.target.value }))} />
            </div>
            <div className="field">
              <label>Hành động</label>
              <input className="input input-sm" placeholder="product.updated..." value={filters.action} onChange={(e) => setFilters((c) => ({ ...c, action: e.target.value }))} />
            </div>
            <div className="field">
              <label>Từ thời điểm</label>
              <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdAfter)} onChange={(e) => setFilters((c) => ({ ...c, createdAfter: e.target.value }))} />
            </div>
            <div className="field">
              <label>Đến thời điểm</label>
              <input className="input input-sm" type="datetime-local" value={toDatetimeLocalInput(filters.createdBefore)} onChange={(e) => setFilters((c) => ({ ...c, createdBefore: e.target.value }))} />
            </div>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary btn-sm">Lọc</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchParams(defaultFilters)}>
                Đặt lại
              </button>
            </div>
          </div>
        </form>
      </Card>

      <Card title="Chuỗi sự kiện đã ký số" loading={state.loading} flush>
        {state.loading ? (
          <SkeletonTable columns={7} rows={7} />
        ) : state.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sự kiện &amp; Đối tượng</th>
                  <th>Người thực hiện</th>
                  <th>Hành động</th>
                  <th>Trạng thái</th>
                  <th>STT</th>
                  <th>Thời gian</th>
                  <th>Xác thực</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((event) => {
                  const expanded = state.expandedEventId === event.eventId;
                  return (
                    <Fragment key={event.eventId}>
                      <tr>
                        <td>
                          <div className="mono text-strong">{shortText(event.eventId, 10, 6)}</div>
                          <div className="text-small text-muted">
                            {labelOf(event.resourceType)} · <span className="mono">{shortText(event.resourceId, 8, 5)}</span>
                          </div>
                        </td>
                        <td className="mono text-small">{shortText(event.actorUserId, 8, 5)}</td>
                        <td className="mono text-small">{event.action}</td>
                        <td><StatusBadge value={event.status} /></td>
                        <td className="mono">#{event.sequence}</td>
                        <td className="text-small text-muted tabular">{formatDateTime(event.createdAt)}</td>
                        <td>
                          <div className="btn-row">
                            <Link className="btn btn-brand-soft btn-sm" to={`/events/${event.eventId}/verify`}>
                              Kiểm tra chữ ký
                            </Link>
                            <Link
                              className="btn btn-secondary btn-sm"
                              to={`/events/verify?${buildQuery({ resourceType: event.resourceType, resourceId: event.resourceId })}`}
                            >
                              Cả chuỗi
                            </Link>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() =>
                                setState((current) => ({
                                  ...current,
                                  expandedEventId: expanded ? "" : event.eventId,
                                }))
                              }
                            >
                              {expanded ? "Ẩn JSON" : "Nội dung"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expanded ? (
                        <tr>
                          <td colSpan={7} style={{ background: "var(--surface-subtle)" }}>
                            <div className="grid-2" style={{ marginBottom: 12 }}>
                              <div>
                                <div className="meta-label">Chữ ký Ed25519</div>
                                <div className="mono break-all text-secondary">{event.signature}</div>
                              </div>
                              <div>
                                <div className="meta-label">Mã băm nội dung (SHA-256)</div>
                                <div className="mono break-all text-secondary">{event.contentSha256}</div>
                              </div>
                            </div>
                            <JsonViewer value={event.payloadJson} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Không có sự kiện nào phù hợp bộ lọc." />
        )}

        <PaginationBar
          page={Number(filters.page || 1)}
          hasNext={Boolean(state.pagination && state.pagination.page < state.pagination.totalPages)}
          onPrevious={() => setSearchParams(serializeFilters({ ...filters, page: String(Math.max(Number(filters.page) - 1, 1)) }))}
          onNext={() => setSearchParams(serializeFilters({ ...filters, page: String(Number(filters.page) + 1) }))}
          summary={
            state.pagination
              ? `Trang ${state.pagination.page} / ${state.pagination.totalPages} · Tổng ${state.pagination.totalItems} sự kiện`
              : ""
          }
        />
      </Card>
    </>
  );
}

function readFilters(searchParams) {
  return { ...defaultFilters, ...Object.fromEntries(searchParams.entries()) };
}

function serializeFilters(filters) {
  return Object.fromEntries(
    Object.entries({
      ...filters,
      createdAfter: fromDatetimeLocalInput(filters.createdAfter),
      createdBefore: fromDatetimeLocalInput(filters.createdBefore),
    }).filter(([, v]) => v !== "" && v !== undefined && v !== null),
  );
}
