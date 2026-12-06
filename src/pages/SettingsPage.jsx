import { useEffect, useState } from "react";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import LoadingBlock from "../components/LoadingBlock.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { formatDateTime } from "../lib/format.js";

const FIELDS = [
  {
    key: "freshnessReportPerHour",
    label: "Giới hạn báo cáo độ tươi / người / cửa sổ",
    hint: "Số lần tối đa một người mua được gửi ảnh đánh giá độ tươi trong mỗi cửa sổ thời gian.",
  },
  {
    key: "buyerCheckPerHour",
    label: "Giới hạn lượt kiểm tra QR / người / cửa sổ",
    hint: "Số lần tối đa một người mua được quét QR đối chiếu trong mỗi cửa sổ thời gian.",
  },
  {
    key: "rateLimitWindowMinutes",
    label: "Độ dài cửa sổ giới hạn (phút)",
    hint: "Khoảng thời gian áp dụng cho hai ngưỡng chống spam ở trên.",
  },
  {
    key: "scoreToleranceAi",
    label: "Ngưỡng lệch điểm ONNX cho phép (0 – 10)",
    hint: "Độ chênh lệch tối đa giữa điểm cam kết của sạp và điểm chấm ONNX trên thiết bị người mua trước khi gắn cảnh báo.",
    min: "0.1",
    max: "10",
    step: "0.1",
  },
  {
    key: "priceAlertPercent",
    label: "Ngưỡng cảnh báo lệch giá thị trường (%)",
    hint: "Khi giá niêm yết lệch quá tỷ lệ phần trăm này (1 – 100%) so với trung bình khu vực, hệ thống gắn cờ cảnh báo biến động giá.",
    min: "1",
    max: "100",
    step: "1",
  },
  {
    key: "reviewBatchSize",
    label: "Số lượng bản ghi mỗi lượt xử lý hàng đợi",
    hint: "Giới hạn số lượng báo cáo xử lý trong mỗi chu kỳ nền (chấm độ tươi hiện chạy trực tiếp bằng ONNX trên ứng dụng di động).",
  },
  {
    key: "reviewMaxRetry",
    label: "Số lần thử lại tối đa cho hàng đợi nền",
    hint: "Vượt quá số lần này, bản ghi gặp lỗi sẽ dừng thử lại để quản trị viên rà soát thủ công.",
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
          priceAlertPercent: String(current.priceAlertPercent ?? "30"),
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
        priceAlertPercent: Number(form.priceAlertPercent),
        reviewBatchSize: Number(form.reviewBatchSize),
        reviewMaxRetry: Number(form.reviewMaxRetry),
      });
      setSettings(saved);
      toast.success("Đã lưu cấu hình hệ thống (đã ghi nhật ký ký số).");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Cài đặt hệ thống"
        subtitle="Điều chỉnh ngưỡng chống spam, dung sai đối chiếu ONNX và cảnh báo biến động giá"
      />
      <AlertBanner tone="danger" text={error} />

      <div className="grid-settings">
        <Card title="Tham số vận hành &amp; Kiểm duyệt">
          {form ? (
            <form className="field-stack" onSubmit={handleSubmit}>
              {FIELDS.map((field) => (
                <div className="field" key={field.key}>
                  <label htmlFor={`setting-${field.key}`}>{field.label}</label>
                  <input
                    id={`setting-${field.key}`}
                    className="input tabular"
                    type="number"
                    min={field.min ?? "1"}
                    max={field.max}
                    step={field.step ?? "1"}
                    value={form[field.key]}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    required
                  />
                  <span className="field-hint">{field.hint}</span>
                </div>
              ))}
              <div>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? "Đang lưu cấu hình..." : "Lưu cấu hình"}
                </button>
              </div>
            </form>
          ) : (
            <LoadingBlock />
          )}
        </Card>

        <Card title="Nhật ký cập nhật gần nhất">
          <div className="field-stack">
            <div className="meta-item">
              <span className="meta-label">Phiên bản cấu hình</span>
              <span className="meta-value mono">v{settings?.version ?? 0}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Người cập nhật</span>
              <span className="meta-value mono break-all">{settings?.updatedByUserId || "Giá trị mặc định"}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Thời điểm thay đổi</span>
              <span className="meta-value">
                {settings?.updatedAt ? formatDateTime(settings.updatedAt) : "Chưa từng chỉnh sửa"}
              </span>
            </div>
            <p className="field-hint" style={{ margin: 0 }}>
              Mỗi lần lưu cấu hình sẽ được ký bằng khóa Ed25519 và ghi vào Nhật ký thay đổi để truy vết trách nhiệm quản trị.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
