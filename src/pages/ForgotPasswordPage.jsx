import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import { Icon } from "../components/Icons.jsx";
import { requestJson } from "../lib/api.jsx";
import { normalizeApiBase } from "../lib/session.jsx";

export default function ForgotPasswordPage({ session }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState(session?.email || "");
  const [apiBaseUrl, setApiBaseUrl] = useState(session?.apiBaseUrl || "");
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (session?.accessToken && String(session?.role || "").toLowerCase() === "admin") {
      navigate("/", { replace: true });
    }
  }, [navigate, session]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSubmitted(false);
    try {
      await requestJson(`${normalizeApiBase(apiBaseUrl)}/auth/password/forgot`, {
        method: "POST",
        body: { email: email.trim() },
      });
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError.message || "Không thể gửi yêu cầu lúc này.");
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
              <div style={{ fontSize: 12, color: "#9ac2a7" }}>Khôi phục truy cập an toàn</div>
            </div>
          </div>

          <div style={{ marginTop: 48 }}>
            <h2>Đặt lại mật khẩu qua mã xác nhận bảo mật</h2>
            <p>
              Vì lý do bảo mật, mã đặt lại không bao giờ hiển thị trực tiếp trên phản hồi trình duyệt. Vui lòng lấy mã từ hộp thư quản trị hoặc log máy chủ (môi trường phát triển).
            </p>
          </div>
        </div>

        <div className="auth-aside-foot">VnGrocery Security · Zero-leak reset flow</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>Quên mật khẩu</h1>
          <p className="auth-card-sub">Nhập email quản trị để khởi tạo yêu cầu đặt lại mật khẩu.</p>

          <form className="field-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="forgot-email">Email quản trị</label>
              <input
                id="forgot-email"
                className="input"
                type="email"
                placeholder="admin@admin.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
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
                  <label htmlFor="forgot-api">Địa chỉ API gốc</label>
                  <input
                    id="forgot-api"
                    className="input mono"
                    value={apiBaseUrl}
                    onChange={(event) => setApiBaseUrl(event.target.value)}
                    required
                  />
                </div>
              ) : null}
            </div>

            <AlertBanner tone="danger" text={error} compact />
            {submitted ? (
              <AlertBanner
                tone="success"
                compact
                text="Yêu cầu đã được tiếp nhận. Nếu email hợp lệ, mã đặt lại đã được gửi qua kênh bảo mật (hoặc ghi trong server log khi chạy dev)."
              />
            ) : null}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Đang gửi yêu cầu..." : "Gửi yêu cầu đặt lại"}
            </button>
          </form>

          <div className="auth-links">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate("/login")}>
              Quay lại đăng nhập
            </button>
            <button type="button" className="btn btn-brand-soft btn-sm" onClick={() => navigate("/reset-password")}>
              Đã có mã đặt lại
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
