import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import { useConfirm } from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf, userRoles, userStatuses } from "../lib/constants.js";
import { formatDateTime } from "../lib/format.js";

const USER_MUTATION_OPTIONS = { timeoutMs: 45000 };

export default function UsersPage() {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, error: "", items: [], busyKey: "", keyResult: null });

  const filters = {
    role: searchParams.get("role") || "",
    status: searchParams.get("status") || "",
  };

  async function loadUsers() {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await api.get("/admin/users", filters);
      setState((current) => ({
        ...current,
        loading: false,
        error: "",
        items: response.items || [],
      }));
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message, items: [] }));
    }
  }

  useEffect(() => {
    loadUsers();
  }, [searchParams.toString()]);

  async function mutateUser(user, path, body, successMessage) {
    const allowed = await confirm({
      title: "Xác nhận thay đổi tài khoản",
      message: `Áp dụng thay đổi cho ${user.email}?`,
      confirmLabel: "Áp dụng",
      confirmTone: "primary",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, busyKey: `${user.userId}:${path}`, error: "" }));
    try {
      await api.patch(`/admin/users/${user.userId}/${path}`, body, USER_MUTATION_OPTIONS);
      await loadUsers();
      toast.success(successMessage);
      setState((current) => ({ ...current, busyKey: "" }));
    } catch (error) {
      setState((current) => ({ ...current, busyKey: "", error: error.message }));
    }
  }

  async function runKeyAction(user, mode) {
    const allowed = await confirm({
      title: "Xác nhận thao tác khóa Vault",
      message: `Thực hiện ${labelOf(mode).toLowerCase()} (Ed25519) cho ${user.email}?`,
      confirmLabel: "Thực hiện",
      confirmTone: "warning",
    });
    if (!allowed) return;

    setState((current) => ({ ...current, busyKey: `${user.userId}:${mode}`, error: "" }));
    try {
      const result = await api.post(`/admin/users/${user.userId}/keys/${mode}`, { expectedVersion: user.version }, USER_MUTATION_OPTIONS);
      await loadUsers();
      setState((current) => ({ ...current, busyKey: "", keyResult: result }));
      toast.success(`Đã ${labelOf(mode).toLowerCase()} cho tài khoản.`);
    } catch (error) {
      setState((current) => ({ ...current, busyKey: "", error: error.message }));
    }
  }

  return (
    <>
      <PageHeader
        title="Quản lý người dùng"
        subtitle="Phân quyền người mua / chủ sạp / quản trị viên và quản lý khóa ký số Ed25519 trong Vault"
      />
      <AlertBanner tone="danger" text={state.error} />

      {state.keyResult ? (
        <Card title="Kết quả thao tác khóa Vault gần nhất">
          <div className="meta-grid">
            <div className="meta-item">
              <span className="meta-label">Mã người dùng</span>
              <span className="meta-value mono">{state.keyResult.userId}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Thuật toán</span>
              <span className="meta-value mono">{state.keyResult.keyAlgorithm}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Đường dẫn Vault</span>
              <span className="meta-value mono break-all">{state.keyResult.vaultKeyPath}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Phiên bản</span>
              <span className="meta-value mono">v{state.keyResult.version}</span>
            </div>
          </div>
          <div className="meta-item" style={{ marginTop: 12 }}>
            <span className="meta-label">Khóa công khai (Public Key)</span>
            <span className="mono break-all text-secondary">{state.keyResult.publicKey}</span>
          </div>
        </Card>
      ) : null}

      <Card
        title={`Danh sách tài khoản (${state.items.length})`}
        loading={state.loading}
        flush
        actions={
          <div className="btn-row">
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill${filters.role === "" ? " active" : ""}`}
                onClick={() => setSearchParams(compactQuery({ ...filters, role: "" }))}
              >
                Tất cả vai trò
              </button>
              {userRoles.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`filter-pill${filters.role === option ? " active" : ""}`}
                  onClick={() => setSearchParams(compactQuery({ ...filters, role: option }))}
                >
                  {labelOf(option)}
                </button>
              ))}
            </div>
            <select
              className="select select-sm"
              style={{ width: 150 }}
              value={filters.status}
              onChange={(event) => setSearchParams(compactQuery({ ...filters, status: event.target.value }))}
            >
              <option value="">Mọi trạng thái</option>
              {userStatuses.map((option) => (
                <option key={option} value={option}>{labelOf(option)}</option>
              ))}
            </select>
          </div>
        }
      >
        {state.loading ? (
          <SkeletonTable columns={6} rows={6} />
        ) : state.items.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Phiên bản</th>
                  <th>Cập nhật</th>
                  <th>Khóa ký Vault</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((user) => (
                  <tr key={user.userId}>
                    <td>
                      <div className="text-strong">{user.displayName || user.email}</div>
                      <div className="text-small text-muted">{user.email}</div>
                    </td>
                    <td>
                      <InlineSelectAction
                        value={user.role}
                        options={userRoles}
                        buttonLabel="Lưu"
                        busy={state.busyKey === `${user.userId}:role`}
                        onSubmit={(value) => mutateUser(user, "role", { expectedVersion: user.version, role: value }, "Đã cập nhật vai trò")}
                      />
                    </td>
                    <td>
                      <div style={{ marginBottom: 6 }}>
                        <StatusBadge value={user.status || "active"} />
                      </div>
                      <InlineSelectAction
                        value={user.status || "active"}
                        options={userStatuses}
                        buttonLabel="Lưu"
                        busy={state.busyKey === `${user.userId}:status`}
                        onSubmit={(value) => mutateUser(user, "status", { expectedVersion: user.version, status: value }, "Đã cập nhật trạng thái")}
                      />
                    </td>
                    <td className="mono">v{user.version}</td>
                    <td className="text-small text-muted tabular">{formatDateTime(user.updatedAt)}</td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={Boolean(state.busyKey)}
                          onClick={() => runKeyAction(user, "rotate")}
                        >
                          Đổi khóa
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={Boolean(state.busyKey)}
                          onClick={() => runKeyAction(user, "recover")}
                        >
                          Khôi phục
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={Boolean(state.busyKey)}
                          onClick={() => runKeyAction(user, "backfill")}
                        >
                          Bổ sung
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Không có tài khoản nào phù hợp bộ lọc." />
        )}
      </Card>
    </>
  );
}

function InlineSelectAction({ value, options, buttonLabel, busy, onSubmit }) {
  const [selected, setSelected] = useState(value);

  useEffect(() => {
    setSelected(value);
  }, [value]);

  const changed = selected !== value;

  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", minWidth: 168 }}>
      <select className="select select-sm" value={selected} onChange={(event) => setSelected(event.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>{labelOf(option)}</option>
        ))}
      </select>
      <button
        type="button"
        className={`btn btn-sm ${changed ? "btn-primary" : "btn-secondary"}`}
        disabled={busy || !changed}
        onClick={() => onSubmit(selected)}
      >
        {busy ? "…" : buttonLabel}
      </button>
    </div>
  );
}

function compactQuery(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value));
}
