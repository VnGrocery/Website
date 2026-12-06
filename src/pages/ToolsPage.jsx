import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { buyerCheckStatuses, labelOf, reportStatuses } from "../lib/constants.js";

const MODERATION_REQUEST_OPTIONS = { timeoutMs: 45000, retryCount: 0 };

export default function ToolsPage() {
  const api = useApi();
  const toast = useToast();
  const { me } = useOutletContext() || {};
  const isAdmin = String(me?.role || "").toLowerCase() === "admin";
  const [searchParams] = useSearchParams();
  const [buyerForm, setBuyerForm] = useState({ checkId: "", expectedVersion: "", status: "flagged", moderationNote: "" });
  const [reportForm, setReportForm] = useState({ reportId: "", expectedVersion: "", status: "flagged", moderationNote: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    const checkId = searchParams.get("buyerCheckId");
    const expectedVersion = searchParams.get("expectedVersion");
    const status = searchParams.get("status");
    const reportId = searchParams.get("reportId");
    const reportExpectedVersion = searchParams.get("reportExpectedVersion");
    if (!checkId && !expectedVersion && !status && !reportId && !reportExpectedVersion) return;

    setBuyerForm((current) => ({
      ...current,
      checkId: checkId || current.checkId,
      expectedVersion: expectedVersion || current.expectedVersion,
      status: status && buyerCheckStatuses.includes(status) ? status : current.status,
    }));
    setReportForm((current) => ({
      ...current,
      reportId: reportId || current.reportId,
      expectedVersion: reportExpectedVersion || current.expectedVersion,
    }));
  }, [searchParams]);

  async function submitBuyerCheck(event) {
    event.preventDefault();
    setBusy("buyer");
    setError("");
    try {
      const result = await api.patch(`/admin/buyer-checks/${buyerForm.checkId}/moderation`, {
        expectedVersion: Number(buyerForm.expectedVersion),
        status: buyerForm.status,
        moderationNote: buyerForm.moderationNote,
      }, MODERATION_REQUEST_OPTIONS);
      toast.success(`Đã cập nhật lượt kiểm tra ${result.checkId} → ${labelOf(result.status)}`);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy("");
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    setBusy("report");
    setError("");
    try {
      const result = await api.patch(`/admin/product-freshness-reports/${reportForm.reportId}/moderation`, {
        expectedVersion: Number(reportForm.expectedVersion),
        status: reportForm.status,
        moderationNote: reportForm.moderationNote,
      }, MODERATION_REQUEST_OPTIONS);
      toast.success(`Đã cập nhật báo cáo ${result.reportId} → ${labelOf(result.status)}`);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <PageHeader
        title="Công cụ xử lý kỹ thuật"
        subtitle="Cập nhật thủ công theo mã tài nguyên và phiên bản khi cần xử lý xung đột dữ liệu"
        showBack
        backFallback="/"
      />
      <AlertBanner
        tone="info"
        text={
          <>
            Nên thao tác trực tiếp tại <Link to="/buyer-checks">Lượt kiểm tra khách</Link> hoặc{" "}
            <Link to="/freshness-reports">Báo cáo độ tươi</Link>. Chỉ dùng màn này khi cần ghi đè theo mã ID cụ thể.
          </>
        }
      />
      <AlertBanner tone="danger" text={error} />

      <div className="grid-2">
        <Card title="Duyệt lượt kiểm tra theo ID">
          <form className="field-stack" onSubmit={submitBuyerCheck}>
            <div className="field">
              <label>Mã lượt kiểm tra</label>
              <input className="input mono" value={buyerForm.checkId} onChange={(e) => setBuyerForm({ ...buyerForm, checkId: e.target.value })} required />
            </div>
            <div className="field">
              <label>Phiên bản mong muốn</label>
              <input className="input tabular" type="number" min="1" value={buyerForm.expectedVersion} onChange={(e) => setBuyerForm({ ...buyerForm, expectedVersion: e.target.value })} required />
            </div>
            <div className="field">
              <label>Trạng thái</label>
              <select className="select" value={buyerForm.status} onChange={(e) => setBuyerForm({ ...buyerForm, status: e.target.value })}>
                {buyerCheckStatuses.map((option) => <option key={option} value={option}>{labelOf(option)}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Ghi chú</label>
              <textarea className="textarea" rows={3} value={buyerForm.moderationNote} onChange={(e) => setBuyerForm({ ...buyerForm, moderationNote: e.target.value })} />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={!isAdmin || busy === "buyer"}>
                {busy === "buyer" ? "Đang áp dụng..." : "Lưu kết quả"}
              </button>
            </div>
          </form>
        </Card>

        <Card title="Duyệt báo cáo độ tươi theo ID">
          <form className="field-stack" onSubmit={submitReport}>
            <div className="field">
              <label>Mã báo cáo</label>
              <input className="input mono" value={reportForm.reportId} onChange={(e) => setReportForm({ ...reportForm, reportId: e.target.value })} required />
            </div>
            <div className="field">
              <label>Phiên bản mong muốn</label>
              <input className="input tabular" type="number" min="1" value={reportForm.expectedVersion} onChange={(e) => setReportForm({ ...reportForm, expectedVersion: e.target.value })} required />
            </div>
            <div className="field">
              <label>Trạng thái</label>
              <select className="select" value={reportForm.status} onChange={(e) => setReportForm({ ...reportForm, status: e.target.value })}>
                {reportStatuses.map((option) => <option key={option} value={option}>{labelOf(option)}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Ghi chú</label>
              <textarea className="textarea" rows={3} value={reportForm.moderationNote} onChange={(e) => setReportForm({ ...reportForm, moderationNote: e.target.value })} />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={!isAdmin || busy === "report"}>
                {busy === "report" ? "Đang áp dụng..." : "Lưu kết quả"}
              </button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}
