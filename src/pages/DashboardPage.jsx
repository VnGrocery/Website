import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import { Icon } from "../components/Icons.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonBars, SkeletonMetricCards, SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf, userStatuses } from "../lib/constants.js";
import { formatDateTime, formatVnd, roundNumber } from "../lib/format.js";

export default function DashboardPage() {
  const api = useApi();
  const [state, setState] = useState({
    loading: true,
    error: "",
    stats: null,
    users: [],
    shops: [],
    highRiskChecks: [],
    pendingReports: [],
    pendingCerts: 0,
  });

  async function load(silent = false) {
    if (!silent) {
      setState((current) => ({ ...current, loading: true, error: "" }));
    }
    try {
      const [statsResponse, usersResponse, shopsResponse, checksResponse, reportsResponse, certsResponse] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/users"),
        api.get("/admin/shops", { page: 1, pageSize: 8 }),
        api.get("/admin/buyer-checks", { verdict: "high_risk", status: "completed", page: 1, pageSize: 50 }),
        api.get("/admin/product-freshness-reports", { status: "active", page: 1, pageSize: 50 }),
        api.get("/admin/certifications", { status: "pending_review" }),
      ]);
      setState({
        loading: false,
        error: "",
        stats: statsResponse || null,
        users: usersResponse.items || [],
        shops: shopsResponse.items || [],
        highRiskChecks: checksResponse.items || [],
        pendingReports: reportsResponse.items || [],
        pendingCerts: Array.isArray(certsResponse.items) ? certsResponse.items.length : 0,
      });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }

  useEffect(() => {
    load(false);
    const timer = window.setInterval(() => load(true), 30000);
    return () => window.clearInterval(timer);
  }, [api]);

  const stats = state.stats;
  const money = stats?.money;
  const reviewCounts = stats?.freshnessReports?.byReviewStatus || {};
  const highRiskCount = stats?.buyerChecks?.byVerdict?.high_risk ?? state.highRiskChecks.length;
  const attentionTotal =
    state.pendingCerts +
    (reviewCounts.pending_review ?? 0) +
    (reviewCounts.disputed ?? 0) +
    highRiskCount;
  const anchoredPledges = stats?.pledges?.anchored ?? 0;
  const anchoredShops = stats?.shops?.anchored ?? 0;
  const anchoredReports = stats?.freshnessReports?.anchored ?? 0;
  const anchoredTotal = anchoredPledges + anchoredShops + anchoredReports;

  const dailyCheckTrend = aggregateByDate(state.highRiskChecks.map((item) => item.updatedAt || item.createdAt), 7);
  const dailyReportTrend = aggregateByDate(state.pendingReports.map((item) => item.updatedAt || item.createdAt), 7);

  return (
    <>
      <PageHeader
        title="Tổng quan vận hành"
        subtitle="Theo dõi sạp hàng, hàng đợi kiểm duyệt và tình trạng minh bạch dữ liệu trên Besu"
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => load(false)} disabled={state.loading}>
            <Icon name="refresh" size={14} />
            <span>Làm mới</span>
          </button>
        }
      />

      <AlertBanner tone="danger" text={state.error} />
      {stats?.partial?.length ? (
        <AlertBanner
          tone="warning"
          text={`Một phần số liệu chưa tải đủ (${stats.partial.join(", ")}). Các chỉ số liên quan có thể chưa đầy đủ.`}
        />
      ) : null}

      <div className="kpi-grid">
        {state.loading ? (
          <SkeletonMetricCards count={4} />
        ) : (
          <>
            <Link className="kpi-tile" to="/shops">
              <div className="kpi-head">
                <span>Sạp hàng hoạt động</span>
                <span className="kpi-icon">
                  <Icon name="store" size={16} />
                </span>
              </div>
              <div className="kpi-value">{stats?.shops?.byStatus?.active ?? stats?.shops?.total ?? "—"}</div>
              <div className="kpi-hint">
                Tổng {stats?.shops?.total ?? 0} sạp · {stats?.shops?.byStatus?.pending_review ?? 0} chờ duyệt · {stats?.products?.total ?? 0} sản phẩm
              </div>
            </Link>

            <Link className="kpi-tile" to="/buyer-checks?verdict=high_risk">
              <div className="kpi-head">
                <span>Cần kiểm duyệt ngay</span>
                <span className={`kpi-icon ${attentionTotal > 0 ? "danger" : ""}`}>
                  <Icon name="alert" size={16} />
                </span>
              </div>
              <div className="kpi-value">{attentionTotal}</div>
              <div className="kpi-hint">
                {state.pendingCerts} chứng nhận · {highRiskCount} rủi ro cao · {(reviewCounts.pending_review ?? 0) + (reviewCounts.disputed ?? 0)} báo cáo lệch điểm
              </div>
            </Link>

            <Link className="kpi-tile" to="/blockscan">
              <div className="kpi-head">
                <span>Bản ghi đã neo Blockchain</span>
                <span className="kpi-icon">
                  <Icon name="blocks" size={16} />
                </span>
              </div>
              <div className="kpi-value">{anchoredTotal}</div>
              <div className="kpi-hint">
                {anchoredPledges} cam kết lô · {anchoredShops} sạp · {anchoredReports} báo cáo độ tươi
              </div>
            </Link>

            <Link className="kpi-tile" to="/users">
              <div className="kpi-head">
                <span>Thành viên &amp; Chủ sạp</span>
                <span className="kpi-icon">
                  <Icon name="users" size={16} />
                </span>
              </div>
              <div className="kpi-value">{stats?.users?.total ?? "—"}</div>
              <div className="kpi-hint">
                {stats?.users?.byRole?.seller ?? 0} chủ sạp · {stats?.users?.byRole?.admin ?? 0} quản trị · {stats?.comments?.total ?? 0} bình luận
              </div>
            </Link>
          </>
        )}
      </div>

      <div className="grid-2">
        <Card
          title="Sạp hàng gần đây"
          loading={state.loading}
          flush
          actions={
            <Link className="btn btn-ghost btn-sm" to="/shops">
              Xem tất cả
            </Link>
          }
        >
          {state.loading ? (
            <SkeletonTable columns={4} rows={5} />
          ) : (
            <DataTable
              columns={["Sạp hàng", "Trạng thái", "Độ tin cậy", "Rủi ro"]}
              rows={state.shops.slice(0, 6).map((shop) => [
                <div key={`${shop.shopId}-name`}>
                  <Link className="text-strong" to={`/shops/${shop.shopId}`}>
                    {shop.name}
                  </Link>
                  <div className="text-small text-muted truncate" style={{ maxWidth: 220 }}>
                    {shop.address || "Chưa có địa chỉ"}
                  </div>
                </div>,
                <StatusBadge key={`${shop.shopId}-status`} value={shop.status} />,
                shop.trustSummary?.grade === "new" ? (
                  <StatusBadge key={`${shop.shopId}-grade`} value="new" />
                ) : (
                  <span key={`${shop.shopId}-score`} className="tabular">
                    <strong>{roundNumber(shop.trustSummary?.score, 0)}</strong>/100 · {labelOf(shop.trustSummary?.grade || "new")}
                  </span>
                ),
                <span key={`${shop.shopId}-risk`} className="tabular">
                  {shop.trustSummary?.highRiskCheckCount || 0} lượt
                </span>,
              ])}
              emptyText="Chưa có cửa hàng nào."
            />
          )}
        </Card>

        <Card
          title="Tài khoản mới cập nhật"
          loading={state.loading}
          flush
          actions={
            <Link className="btn btn-ghost btn-sm" to="/users">
              Quản lý tài khoản
            </Link>
          }
        >
          {state.loading ? (
            <SkeletonTable columns={4} rows={5} />
          ) : (
            <DataTable
              columns={["Tài khoản", "Vai trò", "Trạng thái", "Cập nhật"]}
              rows={state.users.slice(0, 6).map((user) => [
                <div key={`${user.userId}-email`}>
                  <div className="text-strong">{user.displayName || user.email}</div>
                  <div className="text-small text-muted">{user.email}</div>
                </div>,
                <StatusBadge key={`${user.userId}-role`} value={user.role} tone="neutral" />,
                <StatusBadge key={`${user.userId}-status`} value={normalizeUserStatus(user.status)} />,
                <span key={`${user.userId}-time`} className="text-small text-muted tabular">
                  {formatDateTime(user.updatedAt)}
                </span>,
              ])}
              emptyText="Chưa có tài khoản nào."
            />
          )}
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Lượt kiểm tra rủi ro cao (7 ngày gần nhất)">
          {state.loading ? <SkeletonBars count={7} /> : <TrendBars items={dailyCheckTrend} tone="warn" />}
        </Card>

        <Card title="Báo cáo độ tươi ghi nhận (7 ngày gần nhất)">
          {state.loading ? <SkeletonBars count={7} /> : <TrendBars items={dailyReportTrend} />}
        </Card>
      </div>

      <Card title="Chương trình ưu đãi tại quầy">
        <div className="meta-grid">
          <div className="meta-item">
            <span className="meta-label">Tổng ưu đãi đã phát hành</span>
            <span className="meta-value">{money?.vouchersTotal ?? "—"}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Đang còn hiệu lực</span>
            <span className="meta-value">{money?.vouchersActive ?? "—"}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Lượt khách lưu ưu đãi</span>
            <span className="meta-value">{money?.vouchersClaimed ?? "—"}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Lượt áp dụng tại sạp</span>
            <span className="meta-value">{money?.redeemedTotal ?? "—"}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Tổng mức giảm tiền mặt</span>
            <span className="meta-value price-text">{formatVnd(money?.redeemedFixedValue)}</span>
          </div>
        </div>
      </Card>
    </>
  );
}

function normalizeUserStatus(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return userStatuses.includes(normalized) ? normalized : "active";
}

function TrendBars({ items, tone = "brand" }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div className="trend-list">
      {items.map((item) => (
        <div className="trend-row" key={item.day}>
          <span className="text-muted mono">{item.day.slice(5)}</span>
          <div className="trend-track">
            <div
              className={`trend-fill${tone === "warn" ? " warn" : ""}`}
              style={{ width: `${item.count === 0 ? 0 : Math.max(6, (item.count / max) * 100)}%` }}
            />
          </div>
          <strong style={{ textAlign: "right" }}>{item.count}</strong>
        </div>
      ))}
    </div>
  );
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function aggregateByDate(values, days) {
  const counts = new Map();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);
    counts.set(localDateKey(date), 0);
  }
  for (const value of values) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) continue;
    const key = localDateKey(date);
    if (counts.has(key)) {
      counts.set(key, counts.get(key) + 1);
    }
  }
  return Array.from(counts.entries()).map(([day, count]) => ({ day, count }));
}
