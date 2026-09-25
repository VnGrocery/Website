import { useEffect, useState } from "react";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useApi } from "../lib/api.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { formatDateTime } from "../lib/format.js";

const FIELDS = [
  {
    key: "freshnessReportPerHour",
    label: "Báo cáo độ tươi / người / cửa sổ",
    hint: "Số lần một người mua được gửi ảnh chấm độ tươi trong mỗi cửa sổ.",
  },
  {
    key: "buyerCheckPerHour",
    label: "Lượt kiểm tra / người / cửa sổ",
    hint: "Số lần một người mua được quét mã kiểm tra trong mỗi cửa sổ.",
  },
  {
    key: "rateLimitWindowMinutes",
    label: "Độ dài cửa sổ (phút)",
    hint: "Khoảng thời gian dùng để đếm cho cả hai giới hạn trên.",
  },
  {
    key: "scoreToleranceAi",
    label: "Ngưỡng lệch điểm cho phép (0-10)",
    hint: "Điểm người gửi lệch quá mức này so với điểm máy đối chứng thì báo cáo bị đánh dấu tranh chấp và không được ghi lên chain.",
    min: "0.1",
    max: "10",
    step: "0.1",
  },
  {
    key: "reviewBatchSize",
    label: "Số báo cáo mỗi lượt đối chứng",
    hint: "Mỗi nhịp của hàng đợi lấy tối đa bấy nhiêu báo cáo để chấm lại trên server.",
  },
  {
    key: "reviewMaxRetry",
    label: "Số lần thử lại khi chấm lỗi",
    hint: "Hết số lần này, báo cáo chuyển sang trạng thái lỗi để quản trị xem, thay vì thử lại mãi.",
  },
];

export default function SettingsPage() {
  const api = useApi();
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const current = await api.get("/admin/settings");
        if (!active) return;
        setSettings(current);
        setForm({
          freshnessReportPerHour: String(current.freshnessReportPerHour ?? ""),
          buyerCheckPerHour: String(current.buyerCheckPerHour ?? ""),
          rateLimitWindowMinutes: String(current.rateLimitWindowMinutes ?? ""),
          scoreToleranceAi: String(current.scoreToleranceAi ?? ""),
          reviewBatchSize: String(current.reviewBatchSize ?? ""),
          reviewMaxRetry: String(current.reviewMaxRetry ?? ""),
        });
        setError("");
      } catch (loadError) {
        if (active) setError(loadError.message);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [api]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = await api.put("/admin/settings", {
        freshnessReportPerHour: Number(form.freshnessReportPerHour),
        buyerCheckPerHour: Number(form.buyerCheckPerHour),
        rateLimitWindowMinutes: Number(form.rateLimitWindowMinutes),
        scoreToleranceAi: Number(form.scoreToleranceAi),
        reviewBatchSize: Number(form.reviewBatchSize),
        reviewMaxRetry: Number(form.reviewMaxRetry),
      });
      setSettings(saved);
      toast.success("Đã lưu cấu hình");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Cài đặt" subtitle="Giới hạn tần suất và cách hàng đợi đối chứng chạy" />
      <AlertBanner tone="danger" text={error} />

      <div className="row">
        <div className="col-lg-7 mb-4">
          <Card title="Giới hạn tần suất và hàng đợi đối chứng">
            {form ? (
              <form onSubmit={handleSubmit}>
                {FIELDS.map((field) => (
                  <div className="form-group" key={field.key}>
                    <label>{field.label}</label>
                    <input
                      className="form-control"
                      type="number"
                      min={field.min ?? "1"}
                      max={field.max}
                      step={field.step ?? "1"}
                      value={form[field.key]}
                      onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                      required
                    />
                    <small className="form-text text-muted">{field.hint}</small>
                  </div>
                ))}
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Đang lưu..." : "Lưu cấu hình"}
                </button>
              </form>
            ) : (
              <div className="text-muted">Đang tải...</div>
            )}
          </Card>
        </div>

        <div className="col-lg-5 mb-4">
          <Card title="Lần sửa gần nhất">
            {/* Every change is signed into the event log, so the person who
                raised a limit can be named here rather than guessed at. */}
            <div className="mb-3">
              <div className="small text-muted">Phiên bản</div>
              <div className="font-weight-bold text-gray-800">{settings?.version ?? "Chưa có"}</div>
            </div>
            <div className="mb-3">
              <div className="small text-muted">Người sửa</div>
              <div className="font-weight-bold text-gray-800">{settings?.updatedByUserId || "Chưa ai sửa"}</div>
            </div>
            <div>
              <div className="small text-muted">Thời điểm</div>
              <div className="font-weight-bold text-gray-800">
                {settings?.updatedAt ? formatDateTime(settings.updatedAt) : "Đang dùng giá trị mặc định"}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
