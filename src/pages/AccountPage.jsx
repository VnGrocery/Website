import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { useSession } from "../lib/session.jsx";

export default function AccountPage() {
  const api = useApi();
  const navigate = useNavigate();
  const { clearSession } = useSession();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const me = await api.get("/me");
        if (active) {
          setProfile(me);
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError.message);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [api]);

  async function handleChangePassword(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/me/password", form);
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.");
      setForm({ currentPassword: "", newPassword: "" });
      clearSession();
      navigate("/login", { replace: true });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Tài khoản quản trị" subtitle="Thông tin phiên đăng nhập hiện tại và cập nhật mật khẩu bảo mật" />
      <AlertBanner tone="danger" text={error} />

      <div className="grid-2">
        <Card title="Hồ sơ đang đăng nhập">
          <div className="field-stack">
            <div className="meta-item">
              <span className="meta-label">Mã tài khoản</span>
              <span className="meta-value mono break-all">{profile?.userId || "Đang tải..."}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Email</span>
              <span className="meta-value">{profile?.email || "—"}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Tên hiển thị</span>
              <span className="meta-value">{profile?.displayName || "—"}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Vai trò</span>
              <span className="meta-value"><StatusBadge value={profile?.role || "admin"} /></span>
            </div>
          </div>
        </Card>

        <Card title="Đổi mật khẩu">
          <form className="field-stack" onSubmit={handleChangePassword}>
            <div className="field">
              <label htmlFor="acc-cur-pw">Mật khẩu hiện tại</label>
              <input
                id="acc-cur-pw"
                className="input"
                type="password"
                value={form.currentPassword}
                onChange={(event) => setForm({ ...form, currentPassword: event.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="acc-new-pw">Mật khẩu mới</label>
              <input
                id="acc-new-pw"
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
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
              </button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
