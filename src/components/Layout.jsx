import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AlertBanner from "./AlertBanner.jsx";
import { Icon } from "./Icons.jsx";
import { useApi } from "../lib/api.jsx";
import { useSession } from "../lib/session.jsx";

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const api = useApi();
  const { session, clearSession } = useSession();
  const [me, setMe] = useState(null);
  const [bootError, setBootError] = useState("");
  const [apiOnline, setApiOnline] = useState(true);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== "undefined" ? window.innerWidth <= 960 : false));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => (typeof window !== "undefined" ? window.innerWidth <= 960 : false));
  const [alerts, setAlerts] = useState({ highRiskChecks: 0, pendingReports: 0, pendingCerts: 0 });

  const navGroups = useMemo(
    () => [
      {
        label: "Vận hành chợ",
        items: [
          { to: "/", label: "Tổng quan", icon: "dashboard", end: true },
          { to: "/shops", label: "Sạp hàng", icon: "store" },
          { to: "/users", label: "Người dùng", icon: "users" },
        ],
      },
      {
        label: "Kiểm duyệt & Minh bạch",
        items: [
          { to: "/certifications", label: "Chứng nhận", icon: "cert", badge: alerts.pendingCerts },
          { to: "/buyer-checks", label: "Kiểm tra khách", icon: "check", badge: alerts.highRiskChecks },
          { to: "/freshness-reports", label: "Báo cáo độ tươi", icon: "freshness", badge: alerts.pendingReports },
          { to: "/moderation-logs", label: "Lịch sử duyệt", icon: "history" },
        ],
      },
      {
        label: "Blockchain & Hệ thống",
        items: [
          { to: "/blockscan", label: "Blockscan", icon: "blocks" },
          { to: "/events", label: "Nhật ký & Xác thực", icon: "chain" },
          { to: "/settings", label: "Cài đặt", icon: "settings" },
          { to: "/account", label: "Tài khoản", icon: "user" },
        ],
      },
    ],
    [alerts.highRiskChecks, alerts.pendingReports, alerts.pendingCerts],
  );

  const flatNav = useMemo(() => navGroups.flatMap((group) => group.items), [navGroups]);
  const currentNavLabel =
    flatNav.find((item) => location.pathname === item.to || (item.to !== "/" && location.pathname.startsWith(item.to)))?.label ||
    (location.pathname.startsWith("/tools") ? "Xử lý kỹ thuật" : "Bảng điều khiển");

  useEffect(() => {
    function syncViewport() {
      const mobile = window.innerWidth <= 960;
      setIsMobile(mobile);
      if (mobile) {
        setSidebarCollapsed(true);
      }
    }
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setSidebarCollapsed(true);
    }
  }, [isMobile, location.pathname]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const profile = await api.get("/me");
        if (!active) return;
        if (String(profile?.role || "").toLowerCase() !== "admin") {
          clearSession();
          navigate("/login", {
            replace: true,
            state: { error: "Tài khoản không có quyền quản trị viên." },
          });
          return;
        }
        setMe(profile);
        setBootError("");
      } catch (error) {
        if (!active) return;
        setBootError(error.message);
        if (error.status === 401 || error.status === 403) {
          clearSession();
          navigate("/login", { replace: true });
        }
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [api, clearSession, navigate]);

  useEffect(() => {
    let active = true;
    async function loadAlerts() {
      try {
        const [health, stats, certs] = await Promise.all([
          api.get("/health", undefined, { retryCount: 0 }),
          api.get("/admin/stats"),
          api.get("/admin/certifications", { status: "pending_review" }),
        ]);
        if (!active) return;
        setApiOnline(Boolean(health?.status));
        const reviewCounts = stats?.freshnessReports?.byReviewStatus || {};
        setAlerts({
          highRiskChecks: stats?.buyerChecks?.byVerdict?.high_risk || 0,
          pendingReports: (reviewCounts.pending_review || 0) + (reviewCounts.disputed || 0),
          pendingCerts: Array.isArray(certs.items) ? certs.items.length : 0,
        });
      } catch {
        if (!active) return;
        setApiOnline(false);
      }
    }
    loadAlerts();
    return () => {
      active = false;
    };
  }, [api, location.pathname]);

  async function logout() {
    try {
      if (session.refreshToken) {
        await api.post("/auth/logout", { refreshToken: session.refreshToken });
      }
    } catch {
      // clear local session regardless
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  }

  const email = me?.email || session.email || "admin";
  const initial = email.trim().charAt(0).toUpperCase() || "A";
  const apiHost = (() => {
    try {
      return new URL(session.apiBaseUrl).host;
    } catch {
      return session.apiBaseUrl;
    }
  })();

  return (
    <div className="app-shell">
      {isMobile && !sidebarCollapsed ? (
        <div className="sidebar-scrim" onClick={() => setSidebarCollapsed(true)} aria-hidden="true" />
      ) : null}

      <aside className={`app-sidebar${sidebarCollapsed ? " collapsed" : ""}`} aria-label="Điều hướng quản trị">
        <button type="button" className="sidebar-brand" onClick={() => navigate("/")}>
          <span className="brand-mark">
            <Icon name="store" size={18} />
          </span>
          <span className="brand-copy">
            <span className="brand-name">VnGrocery</span>
            <span className="brand-sub">Quản trị chợ &amp; Minh bạch</span>
          </span>
        </button>

        <nav className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                  onClick={() => {
                    if (isMobile) setSidebarCollapsed(true);
                  }}
                >
                  <Icon name={item.icon} size={18} />
                  <span className="nav-label">{item.label}</span>
                  {item.badge > 0 ? <span className="nav-count">{item.badge}</span> : null}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot" title={`API: ${session.apiBaseUrl} (${apiOnline ? "Đang kết nối" : "Mất kết nối"})`}>
          <span className="status-dot" style={apiOnline ? undefined : { background: "var(--danger)" }} />
          <span className="sidebar-foot-text truncate">
            {apiOnline ? `Besu + Vault · ${apiHost}` : `Mất kết nối · ${apiHost}`}
          </span>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn-icon"
              onClick={() => setSidebarCollapsed((current) => !current)}
              aria-label="Thu gọn hoặc mở rộng menu"
            >
              <Icon name="menu" size={19} />
            </button>
            <div className="topbar-title">{currentNavLabel}</div>
          </div>

          <div className="topbar-right">
            <div className="api-indicator" title={`${session.apiBaseUrl} (${apiOnline ? "Đang kết nối" : "Mất kết nối"})`}>
              <span className="status-dot" style={apiOnline ? undefined : { background: "var(--danger)" }} />
              <span className="mono">{apiHost}</span>
            </div>

            <div className="user-pill">
              <span className="user-avatar" aria-hidden="true">{initial}</span>
              <div className="user-meta">
                <span className="user-email">{email}</span>
                <span className="user-role">Quản trị viên</span>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
                <Icon name="logout" size={14} />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </header>

        <main className="app-content">
          {bootError ? <AlertBanner tone="danger" text={bootError} /> : null}
          <Outlet context={{ me }} />
        </main>
      </div>
    </div>
  );
}
