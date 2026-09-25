import { useEffect, useState } from "react";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonBars, SkeletonMetricCards, SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { userStatuses } from "../lib/constants.js";
import { formatDateTime, roundNumber } from "../lib/format.js";

export default function DashboardPage() {
  const api = useApi();
  const [state, setState] = useState({ loading: true, error: "", stats: null, users: [], shops: [], highRiskChecks: [], pendingReports: [] });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsResponse, usersResponse, shopsResponse, checksResponse, reportsResponse] = await Promise.all([
          // The cards below used to count the rows of a paginated list, so
          // "cửa hàng" read 8 no matter how many there were. This endpoint
          // counts the whole collection server-side.
          api.get("/admin/stats"),
          api.get("/admin/users"),
          api.get("/admin/shops", { page: 1, pageSize: 8 }),
          api.get("/admin/buyer-checks", { verdict: "high_risk", status: "completed", page: 1, pageSize: 50 }),
          api.get("/admin/product-freshness-reports", { status: "active", page: 1, pageSize: 50 }),
        ]);
        if (active) {
          setState({
            loading: false,
            error: "",
            stats: statsResponse || null,
            users: usersResponse.items || [],
            shops: shopsResponse.items || [],
            highRiskChecks: checksResponse.items || [],
            pendingReports: reportsResponse.items || [],
          });
        }
      } catch (error) {
        if (active) {
          setState({ loading: false, error: error.message, stats: null, users: [], shops: [], highRiskChecks: [], pendingReports: [] });
        }
      }
    }
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api]);

  const stats = state.stats;
  const money = stats?.money;
  const reviewCounts = stats?.freshnessReports?.byReviewStatus || {};
  const riskFlags = state.shops.filter((item) => (item.trustSummary?.highRiskCheckCount || 0) > 0).length;
  const dailyCheckTrend = aggregateByDate(state.highRiskChecks.map((event) => event.updatedAt || event.createdAt), 7);
  const dailyReportTrend = aggregateByDate(state.pendingReports.map((event) => event.updatedAt || event.createdAt), 7);

  return (
    <>
      <PageHeader title="Tổng quan" subtitle="Nhìn nhanh tình hình chung của hệ thống" />
      <AlertBanner tone="danger" text={state.error} />

      <div className="row">
        {state.loading ? (
          <SkeletonMetricCards count={6} />
        ) : (
          <>
            <MetricCard
              color="primary"
              title="Người dùng"
              value={stats?.users?.total ?? "—"}
              hint={`${stats?.users?.byRole?.seller ?? 0} người bán · ${stats?.users?.byRole?.admin ?? 0} quản trị`}
              icon="users"
            />
            <MetricCard
              color="success"
              title="Cửa hàng"
              value={stats?.shops?.total ?? "—"}
              hint={`${stats?.shops?.byStatus?.pending ?? 0} chờ duyệt · ${stats?.shops?.byStatus?.active ?? 0} đang hoạt động`}
              icon="store"
            />
            <MetricCard
              color="info"
              title="Sản phẩm"
              value={stats?.products?.total ?? "—"}
              hint={`${stats?.products?.byStatus?.published ?? 0} đang bán · ${stats?.products?.byStatus?.draft ?? 0} bản nháp`}
              icon="box-open"
            />
            <MetricCard
              color="secondary"
              title="Báo cáo độ tươi"
              value={stats?.freshnessReports?.total ?? "—"}
              hint={`${reviewCounts.verified ?? 0} đã đối chứng · ${stats?.freshnessReports?.anchored ?? 0} đã lên chain`}
              icon="vial"
            />
            <MetricCard
              color="warning"
              title="Chờ / lệch điểm"
              value={(reviewCounts.pending_review ?? 0) + (reviewCounts.disputed ?? 0)}
              hint={`${reviewCounts.pending_review ?? 0} chờ chấm lại · ${reviewCounts.disputed ?? 0} tranh chấp · ${reviewCounts.failed ?? 0} lỗi`}
              icon="balance-scale"
            />
            <MetricCard
              color="danger"
              title="Buyer check rủi ro cao"
              value={stats?.buyerChecks?.byVerdict?.high_risk ?? state.highRiskChecks.length}
              hint={`Tổng ${stats?.buyerChecks?.total ?? 0} lượt kiểm tra · ${riskFlags} cửa hàng bị gắn cờ`}
              icon="shield-alt"
            />
            <MetricCard
              color="info"
              title="Bình luận"
              value={stats?.comments?.total ?? "—"}
              hint={`${stats?.comments?.byStatus?.pending ?? 0} chờ kiểm duyệt · ${stats?.comments?.byStatus?.rejected ?? 0} bị ẩn`}
              icon="comments"
            />
            <MetricCard
              color="success"
              title="Ưu đãi đã dùng"
              value={money?.redeemedTotal ?? "—"}
              hint={`${formatVnd(money?.redeemedFixedValue)} giá trị cố định · ${money?.redeemedPercentCount ?? 0} lượt % không quy ra tiền`}
              icon="ticket-alt"
            />
          </>
        )}
      </div>

      {stats?.partial?.length ? (
        <AlertBanner
          tone="warning"
          text={`Số liệu thiếu phần: ${stats.partial.join(", ")}. Các ô trên đang đếm thiếu đúng những mục này.`}
        />
      ) : null}

      <div className="row">
        <div className="col-12 mb-4">
          <Card title="Doanh thu">
            {/* Stated rather than shown as 0: this system records traceability
                evidence, not sales. There is no cart, no order and no payment
                anywhere in it, so a revenue figure here would be invented. */}
            <div className="mb-2 font-weight-bold text-gray-800">
              {money?.hasCheckout ? "Có đơn hàng" : "Chưa có doanh thu để tính"}
            </div>
            <p className="text-muted mb-3">{money?.revenueNote || "Đang tải..."}</p>
            <div className="row">
              <MoneyFact label="Ưu đãi đã phát hành" value={money?.vouchersTotal} />
              <MoneyFact label="Đang còn hiệu lực" value={money?.vouchersActive} />
              <MoneyFact label="Lượt nhận ưu đãi" value={money?.vouchersClaimed} />
              <MoneyFact label="Lượt đã dùng" value={money?.redeemedTotal} />
              <MoneyFact label="Giá trị cố định đã dùng" value={formatVnd(money?.redeemedFixedValue)} />
              <MoneyFact label="Lượt giảm theo % (không quy ra tiền)" value={money?.redeemedPercentCount} />
            </div>
          </Card>
        </div>
        <div className="col-lg-6 mb-4">
          <Card title="Người dùng gần đây" loading={state.loading}>
            {state.loading ? (
              <SkeletonTable columns={4} rows={6} />
            ) : (
              <DataTable
                columns={["Email", "Vai trò", "Trạng thái", "Cập nhật"]}
                rows={state.users.slice(0, 6).map((user) => [
                  user.email,
                  <StatusBadge key={`${user.userId}-role`} value={user.role} tone="secondary" />,
                  <StatusBadge key={`${user.userId}-status`} value={normalizeUserStatus(user.status)} />,
                  formatDateTime(user.updatedAt),
                ])}
                emptyText="Không tìm thấy người dùng"
              />
            )}
          </Card>
        </div>
        <div className="col-lg-6 mb-4">
          <Card title="Cửa hàng cần chú ý" loading={state.loading}>
            {state.loading ? (
              <SkeletonTable columns={4} rows={6} />
            ) : (
              <DataTable
                columns={["Cửa hàng", "Trạng thái", "Mức tin cậy", "Rủi ro"]}
                rows={state.shops.slice(0, 6).map((shop) => [
                  shop.name,
                  <StatusBadge key={`${shop.shopId}-status`} value={shop.status} />,
                  `${roundNumber(shop.trustSummary?.score)} / ${shop.trustSummary?.grade || "Chưa có"}`,
                  `${shop.trustSummary?.highRiskCheckCount || 0} lượt`,
                ])}
                emptyText="Không tìm thấy cửa hàng"
              />
            )}
          </Card>
        </div>
        <div className="col-lg-6 mb-4">
          <Card title="Xu hướng buyer check rủi ro cao (7 ngày)">
            {state.loading ? <SkeletonBars count={7} /> : <TrendBars items={dailyCheckTrend} />}
          </Card>
        </div>
        <div className="col-lg-6 mb-4">
          <Card title="Xu hướng freshness report chờ duyệt (7 ngày)">
            {state.loading ? <SkeletonBars count={7} /> : <TrendBars items={dailyReportTrend} />}
          </Card>
        </div>
      </div>
    </>
  );
}

function normalizeUserStatus(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (userStatuses.includes(normalized)) {
    return normalized;
  }
  return "active";
}

function MoneyFact({ label, value }) {
  return (
    <div className="col-md-4 mb-3">
      <div className="small text-muted">{label}</div>
      <div className="font-weight-bold text-gray-800">{value ?? "—"}</div>
    </div>
  );
}

// Undefined stays "—" rather than becoming 0 đ: a figure that has not loaded is
// not a figure of zero.
function formatVnd(amount) {
  if (amount === null || amount === undefined) return "—";
  return `${Number(amount).toLocaleString("vi-VN")} đ`;
}

function MetricCard({ color, title, value, hint, icon }) {
  return (
    <div className="col-xl-3 col-md-6 mb-4">
      <div className={`card border-left-${color} shadow h-100 py-2`}>
        <div className="card-body">
          <div className="row no-gutters align-items-center">
            <div className="col mr-2">
              <div className={`text-xs font-weight-bold text-${color} text-uppercase mb-1`}>{title}</div>
              <div className="h5 mb-0 font-weight-bold text-gray-800">{value}</div>
              <div className="small text-muted mt-2">{hint}</div>
            </div>
            <div className="col-auto">
              <i className={`fas fa-${icon} fa-2x text-gray-300`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TrendBars({ items }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div>
      {items.map((item) => (
        <div className="mb-2" key={item.day}>
          <div className="small d-flex justify-content-between">
            <span>{item.day}</span>
            <strong>{item.count}</strong>
          </div>
          <div className="progress">
            <div className="progress-bar bg-info" role="progressbar" style={{ width: `${(item.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function aggregateByDate(values, days) {
  const counts = new Map();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    counts.set(key, 0);
  }
  for (const value of values) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) continue;
    const key = date.toISOString().slice(0, 10);
    if (counts.has(key)) {
      counts.set(key, counts.get(key) + 1);
    }
  }
  return Array.from(counts.entries()).map(([day, count]) => ({ day, count }));
}
