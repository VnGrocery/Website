import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import { Icon } from "../components/Icons.jsx";
import { requestJson } from "../lib/api.jsx";
import { normalizeApiBase, useSession } from "../lib/session.jsx";

export default function LoginPage({ session }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useSession();
  const [form, setForm] = useState({
    apiBaseUrl: session?.apiBaseUrl || "",
    email: session?.email || "",
    password: "",
  });
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(location.state?.error || "");

  useEffect(() => {
    if (session?.accessToken && String(session?.role || "").toLowerCase() === "admin") {
      navigate("/", { replace: true });
    }
  }, [navigate, session]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const apiBaseUrl = normalizeApiBase(form.apiBaseUrl);
      const response = await requestJson(`${apiBaseUrl}/admin/auth/login`, {
        method: "POST",
        body: { email: form.email.trim(), password: form.password },
      });
      if (String(response.role || "").toLowerCase() !== "admin") {
        setError("Tài khoản này không có quyền quản trị viên. Vui lòng dùng tài khoản admin.");
        return;
      }
      setSession({
        apiBaseUrl,
        accessToken: response.accessToken,
        refreshToken: response.refreshToken || "",
        userId: response.userId || "",
        email: response.email || form.email.trim(),
        role: response.role || "admin",
      });
      navigate("/", { replace: true });
    } catch (submitError) {
      setError(submitError.message || "Không thể đăng nhập.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <div>
          <div className="auth-aside-brand">
            <span className="brand-mark">
              <Icon name="store" size={20} />
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17 }}>VnGrocery Admin</div>
              <div style={{ fontSize: 12, color: "#9ac2a7" }}>Hệ thống quản trị chợ &amp; minh bạch</div>
            </div>
          </div>

          <div style={{ marginTop: 48 }}>
            <h2>Giám sát quầy chợ, chứng nhận và bằng chứng Blockchain</h2>
            <p>
              Bảng điều khiển tập trung dành cho quản trị viên để duyệt sạp hàng, xác thực chứng nhận VietGAP/OCOP và đối chiếu mã băm trên mạng Besu.
            </p>

            <ul className="auth-pillars">
              <li>
                <span className="pillar-dot">
                  <Icon name="shield" size={14} />
                </span>
                <span>Đối chiếu dữ liệu MongoDB trực tiếp với bản ghi bất biến trên Besu và chữ ký Ed25519 từ Vault.</span>
              </li>
              <li>
                <span className="pillar-dot">
                  <Icon name="cert" size={14} />
                </span>
                <span>Xem trực tiếp ảnh chứng nhận, ảnh kiểm tra độ tươi qua IPFS proxy để ra quyết định kiểm duyệt chính xác.</span>
              </li>
              <li>
                <span className="pillar-dot">
                  <Icon name="freshness" size={14} />
                </span>
                <span>Theo dõi cảnh báo chênh lệch độ tươi, biến động giá bất thường và độ tin cậy từng sạp quanh chợ.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="auth-aside-foot">VnGrocery · Besu Private Chain · HashiCorp Vault · IPFS</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>Đăng nhập quản trị</h1>
          <p className="auth-card-sub">Sử dụng tài khoản có vai trò quản trị viên để tiếp tục.</p>

          <form className="field-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-email">Email quản trị</label>
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="username"
                placeholder="admin@admin.com"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Mật khẩu</label>
              <input
                id="login-password"
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                required
              />
            </div>

            <div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ paddingLeft: 0 }}
                onClick={() => setShowApiConfig((prev) => !prev)}
              >
                <Icon name="settings" size={14} />
                <span>{showApiConfig ? "Ẩn cấu hình máy chủ API" : "Cấu hình máy chủ API"}</span>
              </button>
              {showApiConfig ? (
                <div className="field" style={{ marginTop: 8 }}>
                  <label htmlFor="login-api">Địa chỉ API gốc</label>
                  <input
                    id="login-api"
                    className="input mono"
                    type="text"
                    value={form.apiBaseUrl}
                    onChange={(event) => setForm({ ...form, apiBaseUrl: event.target.value })}
                    required
                  />
                </div>
              ) : null}
            </div>

            <AlertBanner tone="danger" text={error} compact />

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </form>

          <div className="auth-links">
            <span className="text-muted text-small">Quên thông tin truy cập?</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate("/forgot-password")}>
              Khôi phục mật khẩu
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
