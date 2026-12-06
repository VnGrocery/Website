import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import { Icon } from "../components/Icons.jsx";
import MediaThumb from "../components/MediaThumb.jsx";
import PageHeader from "../components/PageHeader.jsx";
import PaginationBar from "../components/PaginationBar.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf, shopStatuses } from "../lib/constants.js";
import { downloadCsv, downloadJson } from "../lib/export.js";
import { roundNumber, shortText } from "../lib/format.js";

export default function ShopsPage() {
  const api = useApi();
  const [searchParams, setSearchParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, error: "", items: [], total: 0, page: 1, hasNext: false });

  const filters = {
    q: searchParams.get("q") || "",
    status: searchParams.get("status") || "",
    page: Number(searchParams.get("page") || "1"),
  };

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await api.get("/admin/shops", {
          page: filters.page,
          pageSize: 12,
          q: filters.q,
          status: filters.status,
        });
        if (active) {
          setState({
            loading: false,
            error: "",
            items: response.items || [],
            total: response.total || 0,
            page: response.page || 1,
            hasNext: Boolean(response.hasNext),
          });
        }
      } catch (error) {
        if (active) {
          setState({ loading: false, error: error.message, items: [], total: 0, page: 1, hasNext: false });
        }
      }
    }
    setState((current) => ({ ...current, loading: true, error: "" }));
    load();
    return () => {
      active = false;
    };
  }, [api, searchParams.toString()]);

  return (
    <>
      <PageHeader
        title="Sạp hàng"
        subtitle="Tìm kiếm, theo dõi độ tin cậy và kiểm duyệt từng sạp hàng trong khu vực"
        actions={
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                downloadCsv(
                  `shops-page-${state.page}.csv`,
                  ["shopId", "name", "address", "phone", "openHours", "ownerUserId", "status", "trustScore", "trustGrade", "highRiskCheckCount"],
                  state.items.map((shop) => [
                    shop.shopId,
                    shop.name,
                    shop.address,
                    shop.phone || "",
                    shop.openHours || "",
                    shop.ownerUserId,
                    shop.status,
                    shop.trustSummary?.score ?? "",
                    shop.trustSummary?.grade ?? "",
                    shop.trustSummary?.highRiskCheckCount ?? 0,
                  ]),
                )
              }
            >
              <Icon name="download" size={14} />
              <span>Xuất CSV</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadJson(`shops-page-${state.page}.json`, state.items)}>
              Xuất JSON
            </button>
          </div>
        }
      />

      <AlertBanner tone="danger" text={state.error} />

      <Card
        title={`Danh sách sạp (${state.total})`}
        loading={state.loading}
        flush
        actions={
          <div className="btn-row">
            <input
              className="input input-sm"
              style={{ width: 220 }}
              value={filters.q}
              onChange={(event) => setSearchParams(compactQuery({ ...filters, q: event.target.value, page: 1 }))}
              placeholder="Tìm tên sạp hoặc địa chỉ..."
            />
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill${filters.status === "" ? " active" : ""}`}
                onClick={() => setSearchParams(compactQuery({ ...filters, status: "", page: 1 }))}
              >
                Tất cả
              </button>
              {shopStatuses.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`filter-pill${filters.status === option ? " active" : ""}`}
                  onClick={() => setSearchParams(compactQuery({ ...filters, status: option, page: 1 }))}
                >
                  {labelOf(option)}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {state.loading ? (
          <SkeletonTable columns={6} rows={6} />
        ) : (
          <DataTable
            columns={["Sạp hàng", "Liên hệ & Giờ mở", "Trạng thái", "Độ tin cậy", "Rủi ro cao", "Thao tác"]}
            rows={state.items.map((shop) => [
              <div key={`${shop.shopId}-info`} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {shop.logoUrl ? (
                  <MediaThumb src={shop.logoUrl} alt={shop.name} size={44} emptyLabel="Logo" />
                ) : (
                  <span
                    className="brand-mark"
                    style={{ width: 42, height: 42, borderRadius: 10, fontSize: 15, fontWeight: 700, flexShrink: 0 }}
                    aria-hidden="true"
                  >
                    {(shop.name || "S").trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <Link className="text-strong" to={`/shops/${shop.shopId}`}>
                    {shop.name}
                  </Link>
                  <div className="text-small text-muted">{shop.address || "Chưa có địa chỉ"}</div>
                  <div className="text-small text-muted mono">Chủ sạp: {shortText(shop.ownerUserId, 8, 5)}</div>
                </div>
              </div>,
              <div key={`${shop.shopId}-contact`} className="text-small">
                <div>{shop.phone || "Chưa có SĐT"}</div>
                <div className="text-muted">{shop.openHours || "Chưa ghi giờ mở"}</div>
              </div>,
              <StatusBadge key={`${shop.shopId}-status`} value={shop.status} />,
              shop.trustSummary?.grade === "new" ? (
                <StatusBadge key={`${shop.shopId}-trust`} value="new" />
              ) : (
                <div key={`${shop.shopId}-trust`}>
                  <strong>{roundNumber(shop.trustSummary?.score, 0)}</strong>/100
                  <div className="text-small text-muted">{labelOf(shop.trustSummary?.grade || "new")}</div>
                </div>
              ),
              <span key={`${shop.shopId}-risk`} className="tabular">
                {shop.trustSummary?.highRiskCheckCount || 0} lượt
              </span>,
              <Link key={`${shop.shopId}-open`} className="btn btn-brand-soft btn-sm" to={`/shops/${shop.shopId}`}>
                Chi tiết &amp; Bằng chứng
              </Link>,
            ])}
            emptyText="Không có cửa hàng phù hợp bộ lọc hiện tại."
          />
        )}

        <PaginationBar
          page={state.page}
          hasNext={state.hasNext}
          onPrevious={() => setSearchParams(compactQuery({ ...filters, page: Math.max(state.page - 1, 1) }))}
          onNext={() => setSearchParams(compactQuery({ ...filters, page: state.page + 1 }))}
          summary={`Trang ${state.page} · Tổng ${state.total} sạp hàng`}
        />
      </Card>
    </>
  );
}

function compactQuery(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== "" && value !== undefined && value !== null));
}
