import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import { Icon } from "../components/Icons.jsx";
import { requestJson } from "../lib/api.jsx";
import { normalizeApiBase } from "../lib/session.jsx";

export default function ResetPasswordPage({ session }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    apiBaseUrl: session?.apiBaseUrl || "",
    resetToken: searchParams.get("token") || "",
    newPassword: "",
  });
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (session?.accessToken && String(session?.role || "").toLowerCase() === "admin") {
      navigate("/", { replace: true });
    }
  }, [navigate, session]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await requestJson(`${normalizeApiBase(form.apiBaseUrl)}/auth/password/reset`, {
        method: "POST",
        body: {
          resetToken: form.resetToken.trim(),
          newPassword: form.newPassword,
        },
      });
      setDone(true);
    } catch (submitError) {
      setError(submitError.message || "Không thể đặt lại mật khẩu.");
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
              <div style={{ fontSize: 12, color: "#9ac2a7" }}>Thiết lập mật khẩu mới</div>
            </div>
          </div>
          <div style={{ marginTop: 48 }}>
            <h2>Cập nhật mật khẩu quản trị</h2>
            <p>Sau khi đặt lại mật khẩu thành công, toàn bộ phiên đăng nhập cũ sẽ tự động bị thu hồi để bảo vệ tài khoản.</p>
          </div>
        </div>
        <div className="auth-aside-foot">VnGrocery Security · Automatic session revocation</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>Đặt lại mật khẩu</h1>
          <p className="auth-card-sub">Nhập mã xác nhận đã nhận và đặt mật khẩu mới (tối thiểu 8 ký tự).</p>

          <form className="field-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reset-token">Mã đặt lại mật khẩu</label>
              <input
                id="reset-token"
                className="input mono"
                placeholder="Nhập mã xác nhận"
                value={form.resetToken}
                onChange={(event) => setForm({ ...form, resetToken: event.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reset-pass">Mật khẩu mới</label>
              <input
                id="reset-pass"
                className="input"
                type="password"
                minLength={8}
                placeholder="Tối thiểu 8 ký tự"
                value={form.newPassword}
                onChange={(event) => setForm({ ...form, newPassword: event.target.value })}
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
                <span>{showApiConfig ? "Ẩn cấu hình API" : "Cấu hình máy chủ API"}</span>
              </button>
              {showApiConfig ? (
                <div className="field" style={{ marginTop: 8 }}>
                  <label htmlFor="reset-api">Địa chỉ API gốc</label>
                  <input
                    id="reset-api"
                    className="input mono"
                    value={form.apiBaseUrl}
                    onChange={(event) => setForm({ ...form, apiBaseUrl: event.target.value })}
                    required
                  />
                </div>
              ) : null}
            </div>

            <AlertBanner tone="danger" text={error} compact />
            {done ? (
              <AlertBanner tone="success" compact text="Đã đổi mật khẩu thành công. Bạn có thể đăng nhập ngay." />
            ) : null}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Đang cập nhật..." : "Xác nhận đổi mật khẩu"}
            </button>
          </form>

          <div className="auth-links">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate("/login")}>
              Quay lại đăng nhập
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
