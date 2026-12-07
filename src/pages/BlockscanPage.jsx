import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AlertBanner from "../components/AlertBanner.jsx";
import Card from "../components/Card.jsx";
import DataTable from "../components/DataTable.jsx";
import { Icon } from "../components/Icons.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { SkeletonMetricCards, SkeletonTable } from "../components/Skeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastStack.jsx";
import { useApi } from "../lib/api.jsx";
import { labelOf, reasonLabelOf } from "../lib/constants.js";
import { formatDateTime, shortText } from "../lib/format.js";

const LEDGER_PAGE_SIZE = 15;

const RECORD_TYPE_FILTERS = [
  { key: "all", label: "Tất cả" },
  { key: "pledge", label: "Cam kết lô" },
  { key: "shop", label: "Sạp hàng" },
  { key: "freshness_report", label: "Báo cáo độ tươi" },
];

export default function BlockscanPage() {
  const api = useApi();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const inspectorRef = useRef(null);

  const [livePolling, setLivePolling] = useState(true);
  const [overview, setOverview] = useState({
    loading: true,
    refreshing: false,
    error: "",
    data: null,
  });

  const [searchInput, setSearchInput] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");
  const [searchMatches, setSearchMatches] = useState([]);

  const [inspector, setInspector] = useState({
    loading: false,
    error: "",
    kind: "",
    data: null,
  });

  const [ledgerType, setLedgerType] = useState("all");
  const [ledgerQuery, setLedgerQuery] = useState("");
  const [ledgerPage, setLedgerPage] = useState(1);

  const activeBlock = searchParams.get("block") || "";
  const activeTx = searchParams.get("tx") || "";
  const activeRecord = searchParams.get("record") || "";

  const loadOverview = useCallback(
    async (silent = false) => {
      setOverview((current) => ({
        ...current,
        loading: silent ? current.loading : !current.data,
        refreshing: true,
        error: silent ? current.error : "",
      }));
      try {
        const res = await api.get("/admin/blockscan/overview", { blocks: 10, limit: 200 });
        setOverview({
          loading: false,
          refreshing: false,
          error: "",
          data: res || null,
        });
      } catch (error) {
        setOverview((current) => ({
          ...current,
          loading: false,
          refreshing: false,
          error: error.message || "Không tải được dữ liệu Blockscan.",
        }));
      }
    },
    [api],
  );

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    if (!livePolling) return undefined;
    const timer = window.setInterval(() => loadOverview(true), 5000);
    return () => window.clearInterval(timer);
  }, [livePolling, loadOverview]);

  useEffect(() => {
    let active = true;

    async function loadSelection() {
      if (!activeBlock && !activeTx && !activeRecord) {
        setInspector({ loading: false, error: "", kind: "", data: null });
        return;
      }

      setSearchMatches([]);
      setSearchMessage("");
      setInspector((current) => ({ ...current, loading: true, error: "" }));

      try {
        if (activeTx) {
          const data = await api.get(`/admin/blockscan/tx/${encodeURIComponent(activeTx)}`);
          if (!active) return;
          setInspector({ loading: false, error: "", kind: "tx", data });
          return;
        }
        if (activeBlock) {
          const data = await api.get(`/admin/blockscan/blocks/${encodeURIComponent(activeBlock)}`);
          if (!active) return;
          setInspector({ loading: false, error: "", kind: "block", data });
          return;
        }
        if (activeRecord) {
          const data = await api.get(`/admin/blockscan/records/${encodeURIComponent(activeRecord)}`);
          if (!active) return;
          setInspector({ loading: false, error: "", kind: "record", data });
        }
      } catch (error) {
        if (!active) return;
        setInspector({
          loading: false,
          error: error.message || "Không thể tra cứu dữ liệu từ Besu.",
          kind: activeTx ? "tx" : activeBlock ? "block" : "record",
          data: null,
        });
      }
    }

    loadSelection();
    return () => {
      active = false;
    };
  }, [api, activeBlock, activeTx, activeRecord]);

  function scrollToInspector() {
    window.requestAnimationFrame(() => {
      inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  function inspectBlock(ref) {
    if (ref === undefined || ref === null || ref === "") return;
    setSearchParams({ block: String(ref) });
    scrollToInspector();
  }

  function inspectTx(txHash) {
    if (!txHash) return;
    setSearchParams({ tx: txHash });
    scrollToInspector();
  }

  function inspectRecord(recordId) {
    if (!recordId) return;
    setSearchParams({ record: recordId });
    scrollToInspector();
  }

  function closeInspector() {
    setSearchParams({});
    setSearchMatches([]);
    setSearchMessage("");
  }

  async function copyText(value, label = "giá trị") {
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(value));
      } else {
        const el = document.createElement("textarea");
        el.value = String(value);
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      toast.success(`Đã sao chép ${label}.`);
    } catch {
      toast.error("Không thể sao chép vào khay nhớ tạm.");
    }
  }

  async function handleSearchSubmit(event) {
    event.preventDefault();
    const q = searchInput.trim();
    if (!q) return;

    setSearching(true);
    setSearchMessage("");
    setSearchMatches([]);

    try {
      const result = await api.get("/admin/blockscan/search", { q });
      if (result.kind === "tx" && result.transaction?.transaction?.hash) {
        setSearchParams({ tx: result.transaction.transaction.hash });
        scrollToInspector();
      } else if (result.kind === "block" && result.block?.block) {
        setSearchParams({ block: String(result.block.block.number) });
        scrollToInspector();
      } else if (result.kind === "record" && result.record?.recordId) {
        setSearchParams({ record: result.record.recordId });
        scrollToInspector();
      } else if (result.kind === "matches" && Array.isArray(result.matches)) {
        setSearchParams({});
        setSearchMatches(result.matches);
        scrollToInspector();
      } else {
        setSearchMessage(`Không tìm thấy khối, giao dịch hay bản ghi nào khớp với "${q}".`);
      }
    } catch (error) {
      setSearchMessage(error.message || "Tra cứu thất bại.");
    } finally {
      setSearching(false);
    }
  }

  const data = overview.data;
  const node = data?.node || {};
  const summary = data?.summary || {};
  const latestBlocks = Array.isArray(data?.latestBlocks) ? data.latestBlocks : [];
  const latestAnchors = Array.isArray(data?.latestAnchors) ? data.latestAnchors : [];

  const filteredAnchors = useMemo(() => {
    const q = ledgerQuery.trim().toLowerCase();
    return latestAnchors.filter((item) => {
      if (ledgerType !== "all" && item.recordType !== ledgerType) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.title || "").toLowerCase().includes(q) ||
        String(item.shopName || "").toLowerCase().includes(q) ||
        String(item.bundleId || "").toLowerCase().includes(q) ||
        String(item.recordId || "").toLowerCase().includes(q) ||
        String(item.chainTxHash || "").toLowerCase().includes(q) ||
        String(item.dataHash || "").toLowerCase().includes(q) ||
        String(item.chainBlockNumber || "").includes(q)
      );
    });
  }, [latestAnchors, ledgerType, ledgerQuery]);

  const totalLedgerPages = Math.max(1, Math.ceil(filteredAnchors.length / LEDGER_PAGE_SIZE));
  const safeLedgerPage = Math.min(ledgerPage, totalLedgerPages);
  const pagedAnchors = filteredAnchors.slice(
    (safeLedgerPage - 1) * LEDGER_PAGE_SIZE,
    safeLedgerPage * LEDGER_PAGE_SIZE,
  );

  const issueCount = (summary.totalMismatch || 0) + (summary.totalRevoked || 0);
  const hasInspector = Boolean(activeBlock || activeTx || activeRecord || searchMatches.length > 0);

  return (
    <>
      <PageHeader
        title="VnGrocery Blockscan"
        subtitle="Trình khám phá khối, giao dịch và đối chiếu mã băm trực tiếp trên mạng Hyperledger Besu"
        actions={
          <>
            <button
              type="button"
              className={`btn btn-sm ${livePolling ? "btn-brand-soft" : "btn-secondary"}`}
              onClick={() => setLivePolling((current) => !current)}
              title="Tự động đồng bộ chiều cao khối Besu mỗi 5 giây"
            >
              <span
                className={`status-dot${livePolling && node.reachable ? " scan-live-dot" : ""}`}
                style={
                  !livePolling
                    ? { background: "var(--ink-muted)" }
                    : !node.reachable && data
                      ? { background: "var(--danger)" }
                      : undefined
                }
              />
              <span>{livePolling ? "Theo dõi trực tiếp (5s)" : "Tạm dừng tự cập nhật"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => loadOverview(false)}
              disabled={overview.refreshing}
            >
              <Icon name="refresh" size={14} />
              <span>Làm mới</span>
            </button>
          </>
        }
      />

      <AlertBanner tone="danger" text={overview.error} />
      {data && !node.reachable ? (
        <AlertBanner
          tone="warning"
          text={`Nút Hyperledger Besu hiện không phản hồi RPC${node.error ? ` (${node.error})` : ""}. Danh sách bản ghi đã neo từ cơ sở dữ liệu vẫn hiển thị bên dưới.`}
        />
      ) : null}

      <section className="panel">
        <div className="panel-body">
          <form className="scan-search-bar" onSubmit={handleSearchSubmit}>
            <div className="scan-search-input-wrap">
              <span className="scan-search-icon">
                <Icon name="search" size={16} />
              </span>
              <input
                type="search"
                className="input scan-search-input"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tra cứu số khối (#501622), mã giao dịch (0x...), mã lô (LO-...), tên sạp hoặc mã băm SHA-256..."
                aria-label="Tra cứu khối, giao dịch hoặc bản ghi trên Besu"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={searching || !searchInput.trim()}>
              <Icon name="search" size={15} />
              <span>{searching ? "Đang tra…" : "Tra cứu"}</span>
            </button>
          </form>
          {searchMessage ? (
            <div className="scan-search-feedback text-small text-secondary">{searchMessage}</div>
          ) : null}
        </div>
      </section>

      <div className="kpi-grid">
        {overview.loading ? (
          <SkeletonMetricCards count={4} />
        ) : (
          <>
            <div className="kpi-tile">
              <div className="kpi-head">
                <span>Chiều cao khối Besu</span>
                <span className={`kpi-icon${node.reachable ? "" : " danger"}`}>
                  <Icon name="blocks" size={16} />
                </span>
              </div>
              <div className="kpi-value tabular">
                {node.reachable ? `#${formatInt(node.blockNumber)}` : "Ngoại tuyến"}
              </div>
              <div className="kpi-hint">
                Chain ID {node.chainId || 1337} · {node.consensus || "QBFT"} ·{" "}
                {node.syncing ? "Đang đồng bộ" : shortClientVersion(node.clientVersion)}
              </div>
            </div>

            <div className="kpi-tile">
              <div className="kpi-head">
                <span>Bản ghi đã neo on-chain</span>
                <span className="kpi-icon">
                  <Icon name="chain" size={16} />
                </span>
              </div>
              <div className="kpi-value tabular">{formatInt(summary.totalAnchored)}</div>
              <div className="kpi-hint">
                {formatInt(summary.pledgesAnchored)} cam kết lô · {formatInt(summary.shopsAnchored)} sạp ·{" "}
                {formatInt(summary.freshnessAnchored)} báo cáo độ tươi
              </div>
            </div>

            <div className="kpi-tile">
              <div className="kpi-head">
                <span>Hợp đồng IntegrityRegistry</span>
                <span className="kpi-icon">
                  <Icon name="shield" size={16} />
                </span>
              </div>
              <div className="scan-contract-row">
                <span className="mono scan-contract-addr" title={node.contractAddress || ""}>
                  {node.contractAddress ? shortText(node.contractAddress, 10, 8) : "Chưa cấu hình"}
                </span>
                {node.contractAddress ? (
                  <button
                    type="button"
                    className="scan-copy-btn"
                    onClick={() => copyText(node.contractAddress, "địa chỉ hợp đồng")}
                    title="Sao chép địa chỉ hợp đồng"
                    aria-label="Sao chép địa chỉ hợp đồng IntegrityRegistry"
                  >
                    <Icon name="copy" size={14} />
                  </button>
                ) : null}
              </div>
              <div className="kpi-hint mono">
                {node.signerAddress ? `Người ký: ${shortText(node.signerAddress, 8, 6)}` : "Chưa có địa chỉ ký"}
              </div>
            </div>

            <div className="kpi-tile">
              <div className="kpi-head">
                <span>Toàn vẹn sổ cái</span>
                <span className={`kpi-icon ${issueCount > 0 ? "danger" : summary.totalPending > 0 ? "warn" : ""}`}>
                  <Icon name={issueCount > 0 ? "alert" : "shield"} size={16} />
                </span>
              </div>
              <div className="kpi-value tabular">
                {issueCount === 0 ? "An toàn" : `${issueCount} cảnh báo`}
              </div>
              <div className="kpi-hint">
                {formatInt(summary.totalMismatch)} sai lệch · {formatInt(summary.totalRevoked)} thu hồi ·{" "}
                {formatInt(summary.totalPending)} chờ neo
              </div>
            </div>
          </>
        )}
      </div>

      <div ref={inspectorRef}>
        {hasInspector ? (
          <Card
            title={inspectorTitle(inspector, activeBlock, activeTx, activeRecord, searchMatches)}
            loading={inspector.loading}
            actions={
              <div className="btn-row">
                {inspector.kind === "block" && inspector.data?.block ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={inspector.data.block.number <= 0}
                      onClick={() => inspectBlock(inspector.data.block.number - 1)}
                    >
                      Khối trước
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={node.blockNumber > 0 && inspector.data.block.number >= node.blockNumber}
                      onClick={() => inspectBlock(inspector.data.block.number + 1)}
                    >
                      Khối sau
                    </button>
                  </>
                ) : null}
                <button type="button" className="btn btn-ghost btn-sm" onClick={closeInspector}>
                  <Icon name="close" size={14} />
                  <span>Đóng</span>
                </button>
              </div>
            }
          >
            {inspector.error ? <AlertBanner tone="danger" text={inspector.error} /> : null}

            {!inspector.loading && searchMatches.length > 0 ? (
              <SearchMatchesView
                matches={searchMatches}
                onInspectRecord={inspectRecord}
                onInspectTx={inspectTx}
                onInspectBlock={inspectBlock}
              />
            ) : null}

            {!inspector.loading && inspector.kind === "tx" && inspector.data?.transaction ? (
              <TransactionInspectorView
                response={inspector.data}
                onInspectBlock={inspectBlock}
                onInspectRecord={inspectRecord}
                onCopy={copyText}
              />
            ) : null}

            {!inspector.loading && inspector.kind === "block" && inspector.data?.block ? (
              <BlockInspectorView
                response={inspector.data}
                onInspectBlock={inspectBlock}
                onInspectTx={inspectTx}
                onInspectRecord={inspectRecord}
                onCopy={copyText}
              />
            ) : null}

            {!inspector.loading && inspector.kind === "record" && inspector.data ? (
              <RecordInspectorView
                verification={inspector.data}
                onInspectBlock={inspectBlock}
                onInspectTx={inspectTx}
                onCopy={copyText}
              />
            ) : null}
          </Card>
        ) : null}
      </div>

      <div className="grid-2">
        <Card
          title="Khối Besu mới nhất"
          loading={overview.loading}
          flush
          actions={
            node.reachable ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => inspectBlock("latest")}>
                Xem khối mới nhất
              </button>
            ) : null
          }
        >
          {overview.loading ? (
            <SkeletonTable columns={3} rows={6} />
          ) : latestBlocks.length === 0 ? (
            <div className="empty-state">Chưa lấy được danh sách khối từ nút Besu.</div>
          ) : (
            <div className="scan-feed-list">
              {latestBlocks.map((blk) => (
                <div className="scan-feed-row" key={blk.hash || blk.number}>
                  <div className="scan-feed-main">
                    <div className="scan-feed-top">
                      <button
                        type="button"
                        className="scan-block-chip mono"
                        onClick={() => inspectBlock(blk.number)}
                      >
                        #{formatInt(blk.number)}
                      </button>
                      <span className="text-small text-muted" title={formatDateTime(blk.timestamp)}>
                        {formatRelativeTime(blk.timestamp)}
                      </span>
                    </div>
                    <div className="text-small text-muted mono truncate">
                      Validator: {shortText(blk.miner, 10, 8)}
                    </div>
                  </div>
                  <div className="scan-feed-meta">
                    <span className={`badge ${blk.txCount > 0 ? "badge-success" : "badge-neutral"}`}>
                      {blk.txCount} giao dịch
                    </span>
                    <span className="text-small text-muted mono">
                      {formatInt(blk.gasUsed)} gas · {formatInt(blk.size)} B
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Giao dịch neo mới nhất"
          loading={overview.loading}
          flush
          actions={
            <span className="text-small text-muted tabular">
              {formatInt(latestAnchors.length)} bản ghi
            </span>
          }
        >
          {overview.loading ? (
            <SkeletonTable columns={3} rows={6} />
          ) : latestAnchors.length === 0 ? (
            <div className="empty-state">Chưa có bản ghi nào được neo lên Hyperledger Besu.</div>
          ) : (
            <div className="scan-feed-list">
              {latestAnchors.slice(0, 10).map((item) => (
                <div className="scan-feed-row" key={item.recordId}>
                  <div className="scan-feed-main">
                    <div className="scan-feed-top">
                      {item.chainTxHash ? (
                        <button
                          type="button"
                          className="scan-link-btn mono"
                          onClick={() => inspectTx(item.chainTxHash)}
                          title={item.chainTxHash}
                        >
                          {shortText(item.chainTxHash, 12, 8)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="scan-link-btn"
                          onClick={() => inspectRecord(item.recordId)}
                        >
                          {shortText(item.recordId, 12, 6)}
                        </button>
                      )}
                      <span className="badge badge-info">{recordTypeShortLabel(item.recordType)}</span>
                    </div>
                    <div className="text-small text-secondary truncate">
                      <span className="text-strong">{item.title}</span>
                      {item.subtitle ? <span className="text-muted"> · {item.subtitle}</span> : null}
                    </div>
                  </div>
                  <div className="scan-feed-meta">
                    {item.chainBlockNumber > 0 ? (
                      <button
                        type="button"
                        className="scan-link-btn mono"
                        onClick={() => inspectBlock(item.chainBlockNumber)}
                      >
                        #{formatInt(item.chainBlockNumber)}
                      </button>
                    ) : (
                      <StatusBadge value={item.chainAnchorStatus || "pending_anchor"} />
                    )}
                    <span className="text-small text-muted tabular">
                      {formatDateTime(item.chainAnchorTime || item.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Sổ cái bản ghi đã neo trên Besu"
        loading={overview.loading}
        flush
        actions={
          <div className="scan-ledger-controls">
            <div className="filter-pills" role="tablist" aria-label="Lọc theo loại bản ghi">
              {RECORD_TYPE_FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  role="tab"
                  aria-selected={ledgerType === filter.key}
                  className={`filter-pill${ledgerType === filter.key ? " active" : ""}`}
                  onClick={() => {
                    setLedgerType(filter.key);
                    setLedgerPage(1);
                  }}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="input input-sm scan-ledger-search"
              value={ledgerQuery}
              onChange={(event) => {
                setLedgerQuery(event.target.value);
                setLedgerPage(1);
              }}
              placeholder="Lọc nhanh theo tên, lô, tx..."
              aria-label="Lọc nhanh sổ cái bản ghi"
            />
          </div>
        }
      >
        {overview.loading ? (
          <SkeletonTable columns={6} rows={6} />
        ) : (
          <>
            <DataTable
              columns={["Bản ghi", "Khối", "Giao dịch (Tx Hash)", "Mã băm SHA-256", "Trạng thái", "Thao tác"]}
              rows={pagedAnchors.map((item) => [
                <div key={`${item.recordId}-title`} className="scan-cell-stack">
                  <div className="btn-row">
                    <span className="badge badge-neutral">{recordTypeShortLabel(item.recordType)}</span>
                    <span className="text-strong">{item.title}</span>
                  </div>
                  <div className="text-small text-muted">
                    {item.subtitle || item.recordId}
                    {item.bundleId ? <span className="mono"> · {item.bundleId}</span> : null}
                  </div>
                </div>,
                item.chainBlockNumber > 0 ? (
                  <button
                    key={`${item.recordId}-block`}
                    type="button"
                    className="scan-block-chip mono"
                    onClick={() => inspectBlock(item.chainBlockNumber)}
                  >
                    #{formatInt(item.chainBlockNumber)}
                  </button>
                ) : (
                  <span key={`${item.recordId}-block`} className="text-muted">—</span>
                ),
                item.chainTxHash ? (
                  <div key={`${item.recordId}-tx`} className="scan-inline-copy">
                    <button
                      type="button"
                      className="scan-link-btn mono scan-nowrap"
                      onClick={() => inspectTx(item.chainTxHash)}
                      title={item.chainTxHash}
                    >
                      {shortText(item.chainTxHash, 8, 6)}
                    </button>
                    <button
                      type="button"
                      className="scan-copy-btn"
                      onClick={() => copyText(item.chainTxHash, "mã giao dịch")}
                      aria-label="Sao chép mã giao dịch"
                    >
                      <Icon name="copy" size={13} />
                    </button>
                  </div>
                ) : (
                  <span key={`${item.recordId}-tx`} className="text-muted">Chưa có</span>
                ),
                item.dataHash ? (
                  <div key={`${item.recordId}-hash`} className="scan-inline-copy">
                    <span className="mono text-secondary scan-nowrap" title={item.dataHash}>
                      {shortText(item.dataHash, 8, 6)}
                    </span>
                    <button
                      type="button"
                      className="scan-copy-btn"
                      onClick={() => copyText(item.dataHash, "mã băm SHA-256")}
                      aria-label="Sao chép mã băm"
                    >
                      <Icon name="copy" size={13} />
                    </button>
                  </div>
                ) : (
                  <span key={`${item.recordId}-hash`} className="text-muted">—</span>
                ),
                <div key={`${item.recordId}-status`} className="scan-cell-stack">
                  <StatusBadge value={item.integrityStatus || item.chainAnchorStatus || "pending_anchor"} />
                  <span className="text-small text-muted tabular">
                    v{item.version || 1} · {formatDateTime(item.chainAnchorTime || item.createdAt)}
                  </span>
                </div>,
                <div key={`${item.recordId}-actions`} className="btn-row">
                  <button
                    type="button"
                    className="btn btn-brand-soft btn-sm"
                    onClick={() => inspectRecord(item.recordId)}
                  >
                    <Icon name="shield" size={13} />
                    <span>Kiểm chứng</span>
                  </button>
                </div>,
              ])}
              emptyText="Không có bản ghi nào phù hợp bộ lọc."
            />

            {filteredAnchors.length > LEDGER_PAGE_SIZE ? (
              <div className="pagination-bar">
                <span className="text-small text-muted tabular">
                  Hiển thị {(safeLedgerPage - 1) * LEDGER_PAGE_SIZE + 1}–
                  {Math.min(safeLedgerPage * LEDGER_PAGE_SIZE, filteredAnchors.length)} trên{" "}
                  {filteredAnchors.length} bản ghi
                </span>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={safeLedgerPage <= 1}
                    onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                  >
                    Trang trước
                  </button>
                  <span className="text-small tabular">
                    Trang {safeLedgerPage}/{totalLedgerPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={safeLedgerPage >= totalLedgerPages}
                    onClick={() => setLedgerPage((p) => Math.min(totalLedgerPages, p + 1))}
                  >
                    Trang sau
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </Card>
    </>
  );
}

function TransactionInspectorView({ response, onInspectBlock, onInspectRecord, onCopy }) {
  const tx = response.transaction;
  const record = response.record;

  return (
    <div className="scan-inspector-body">
      <div className="scan-kv-table">
        <div className="scan-kv-label">Mã giao dịch</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{tx.hash}</span>
          <button type="button" className="scan-copy-btn" onClick={() => onCopy(tx.hash, "mã giao dịch")}>
            <Icon name="copy" size={13} />
          </button>
        </div>

        <div className="scan-kv-label">Trạng thái</div>
        <div className="scan-kv-val btn-row">
          <StatusBadge value={tx.status} />
          {tx.decoded?.method ? <span className="badge badge-info mono">{tx.decoded.method}()</span> : null}
        </div>

        <div className="scan-kv-label">Thuộc khối</div>
        <div className="scan-kv-val btn-row">
          {tx.blockNumber > 0 ? (
            <button type="button" className="scan-block-chip mono" onClick={() => onInspectBlock(tx.blockNumber)}>
              #{formatInt(tx.blockNumber)}
            </button>
          ) : (
            <span className="text-muted">Đang chờ đào</span>
          )}
          <span className="text-small text-muted tabular">
            Vị trí #{tx.transactionIndex} · {formatDateTime(tx.timestamp)}
          </span>
        </div>

        <div className="scan-kv-label">Người gửi (From)</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{tx.from || "—"}</span>
          {tx.from ? (
            <button type="button" className="scan-copy-btn" onClick={() => onCopy(tx.from, "địa chỉ gửi")}>
              <Icon name="copy" size={13} />
            </button>
          ) : null}
        </div>

        <div className="scan-kv-label">Hợp đồng đích (To)</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{tx.to || "Triển khai hợp đồng"}</span>
          {tx.to ? (
            <button type="button" className="scan-copy-btn" onClick={() => onCopy(tx.to, "địa chỉ đích")}>
              <Icon name="copy" size={13} />
            </button>
          ) : null}
        </div>

        <div className="scan-kv-label">Gas &amp; Nonce</div>
        <div className="scan-kv-val mono">
          Gas dùng: {formatInt(tx.gasUsed)} / {formatInt(tx.gas)} · Nonce: {tx.nonce} · Gas Price: {tx.gasPrice || "0"} wei
        </div>
      </div>

      {tx.decoded ? (
        <>
          <div className="section-divider" />
          <h3 className="scan-subhead">Giải mã lệnh Smart Contract</h3>
          <div className="scan-kv-table">
            <div className="scan-kv-label">Hàm gọi</div>
            <div className="scan-kv-val mono">{tx.decoded.signature}</div>

            <div className="scan-kv-label">recordId</div>
            <div className="scan-kv-val btn-row">
              <button
                type="button"
                className="scan-link-btn mono break-all"
                onClick={() => onInspectRecord(tx.decoded.recordId)}
              >
                {tx.decoded.recordId}
              </button>
            </div>

            {tx.decoded.dataHash ? (
              <>
                <div className="scan-kv-label">dataHash (bytes32)</div>
                <div className="scan-kv-val scan-inline-copy">
                  <span className="mono break-all">{tx.decoded.dataHash}</span>
                  <button
                    type="button"
                    className="scan-copy-btn"
                    onClick={() => onCopy(tx.decoded.dataHash, "dataHash")}
                  >
                    <Icon name="copy" size={13} />
                  </button>
                </div>
              </>
            ) : null}

            <div className="scan-kv-label">Phiên bản &amp; Thời gian ký</div>
            <div className="scan-kv-val tabular">
              v{tx.decoded.version || 1}
              {tx.decoded.timestamp ? ` · ${formatDateTime(tx.decoded.timestamp)}` : ""}
            </div>
          </div>
        </>
      ) : null}

      {record ? (
        <>
          <div className="section-divider" />
          <h3 className="scan-subhead">Đối chiếu trực tiếp MongoDB ↔ Hyperledger Besu</h3>
          <VerificationBanner verification={record} />
          <div className="btn-row">
            <button type="button" className="btn btn-brand-soft btn-sm" onClick={() => onInspectRecord(record.recordId)}>
              <Icon name="shield" size={14} />
              <span>Xem bằng chứng chi tiết</span>
            </button>
            {record.item?.shopId ? (
              <Link className="btn btn-secondary btn-sm" to={`/shops/${record.item.shopId}`}>
                Mở trang sạp hàng
              </Link>
            ) : null}
          </div>
        </>
      ) : null}

      {Array.isArray(tx.logs) && tx.logs.length > 0 ? (
        <>
          <div className="section-divider" />
          <h3 className="scan-subhead">Sự kiện phát ra (Event Logs · {tx.logs.length})</h3>
          <div className="scan-log-list">
            {tx.logs.map((entry) => (
              <div className="scan-log-item" key={`${entry.logIndex}-${entry.address}`}>
                <div className="btn-row" style={{ marginBottom: 6 }}>
                  <span className="badge badge-info mono">Log #{entry.logIndex}</span>
                  <span className="text-strong mono">{entry.event || "Raw Event"}</span>
                  {entry.version ? <span className="text-small text-muted">v{entry.version}</span> : null}
                </div>
                {entry.dataHash ? (
                  <div className="text-small mono break-all text-secondary">dataHash: {entry.dataHash}</div>
                ) : null}
                {entry.recordIdHash ? (
                  <div className="text-small mono break-all text-muted">topic[1] keccak(recordId): {entry.recordIdHash}</div>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : null}

      {tx.input && tx.input !== "0x" ? (
        <details className="scan-details">
          <summary>Xem dữ liệu Input thô ({Math.floor(tx.input.replace(/^0x/, "").length / 2)} bytes)</summary>
          <pre className="scan-code-block">{tx.input}</pre>
        </details>
      ) : null}
    </div>
  );
}

function BlockInspectorView({ response, onInspectBlock, onInspectTx, onInspectRecord, onCopy }) {
  const block = response.block;
  const anchors = Array.isArray(response.anchors) ? response.anchors : [];

  return (
    <div className="scan-inspector-body">
      <div className="scan-kv-table">
        <div className="scan-kv-label">Số khối</div>
        <div className="scan-kv-val mono text-strong">#{formatInt(block.number)}</div>

        <div className="scan-kv-label">Thời gian tạo khối</div>
        <div className="scan-kv-val tabular">
          {formatDateTime(block.timestamp)} ({formatRelativeTime(block.timestamp)})
        </div>

        <div className="scan-kv-label">Mã băm khối (Hash)</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{block.hash}</span>
          <button type="button" className="scan-copy-btn" onClick={() => onCopy(block.hash, "mã băm khối")}>
            <Icon name="copy" size={13} />
          </button>
        </div>

        <div className="scan-kv-label">Khối cha (Parent Hash)</div>
        <div className="scan-kv-val">
          {block.number > 0 ? (
            <button
              type="button"
              className="scan-link-btn mono break-all"
              onClick={() => onInspectBlock(block.parentHash)}
            >
              {block.parentHash}
            </button>
          ) : (
            <span className="mono text-muted">{block.parentHash}</span>
          )}
        </div>

        <div className="scan-kv-label">Nút xác thực (Validator)</div>
        <div className="scan-kv-val mono break-all">{block.miner || "—"}</div>

        <div className="scan-kv-label">Giao dịch &amp; Gas</div>
        <div className="scan-kv-val mono">
          {block.txCount} giao dịch · Gas dùng: {formatInt(block.gasUsed)} / {formatInt(block.gasLimit)} · Kích thước:{" "}
          {formatInt(block.size)} bytes
        </div>

        <div className="scan-kv-label">State Root</div>
        <div className="scan-kv-val mono break-all text-secondary">{block.stateRoot}</div>

        <div className="scan-kv-label">Transactions Root</div>
        <div className="scan-kv-val mono break-all text-secondary">{block.transactionsRoot}</div>
      </div>

      {Array.isArray(block.transactions) && block.transactions.length > 0 ? (
        <>
          <div className="section-divider" />
          <h3 className="scan-subhead">Giao dịch trong khối ({block.transactions.length})</h3>
          <DataTable
            columns={["Mã giao dịch", "Hàm gọi", "Bản ghi", "Từ địa chỉ"]}
            rows={block.transactions.map((tx) => [
              <button
                key={`${tx.hash}-h`}
                type="button"
                className="scan-link-btn mono"
                onClick={() => onInspectTx(tx.hash)}
              >
                {shortText(tx.hash, 12, 8)}
              </button>,
              <span key={`${tx.hash}-m`} className="badge badge-info mono">
                {tx.method || "tx"}
              </span>,
              tx.decoded?.recordId ? (
                <button
                  key={`${tx.hash}-r`}
                  type="button"
                  className="scan-link-btn mono"
                  onClick={() => onInspectRecord(tx.decoded.recordId)}
                >
                  {shortText(tx.decoded.recordId, 16, 8)}
                </button>
              ) : (
                <span key={`${tx.hash}-r`} className="text-muted">—</span>
              ),
              <span key={`${tx.hash}-f`} className="mono text-secondary">
                {shortText(tx.from, 10, 6)}
              </span>,
            ])}
            emptyText="Khối này không chứa giao dịch nào."
          />
        </>
      ) : (
        <div className="scan-empty-inline text-small text-muted">
          Khối QBFT rỗng (0 giao dịch) — mạng vẫn duy trì tạo khối định kỳ để giữ đồng thuận.
        </div>
      )}

      {anchors.length > 0 ? (
        <>
          <div className="section-divider" />
          <h3 className="scan-subhead">Bản ghi VnGrocery được neo trong khối này ({anchors.length})</h3>
          <div className="btn-row">
            {anchors.map((a) => (
              <button
                key={a.recordId}
                type="button"
                className="btn btn-brand-soft btn-sm"
                onClick={() => onInspectRecord(a.recordId)}
              >
                <span>{recordTypeShortLabel(a.recordType)}: {a.title}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function RecordInspectorView({ verification, onInspectBlock, onInspectTx, onCopy }) {
  const item = verification.item;
  const meta = verification.metadata || {};

  return (
    <div className="scan-inspector-body">
      <VerificationBanner verification={verification} />

      <div className="scan-kv-table">
        <div className="scan-kv-label">On-chain recordId</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono text-strong break-all">{verification.recordId}</span>
          <button
            type="button"
            className="scan-copy-btn"
            onClick={() => onCopy(verification.recordId, "recordId")}
          >
            <Icon name="copy" size={13} />
          </button>
        </div>

        <div className="scan-kv-label">Loại bản ghi</div>
        <div className="scan-kv-val btn-row">
          <span className="badge badge-info">{recordTypeShortLabel(verification.recordType)}</span>
          {item?.title ? <span className="text-strong">{item.title}</span> : null}
          {item?.shopId ? (
            <Link className="btn btn-ghost btn-sm" to={`/shops/${item.shopId}`}>
              Mở sạp hàng
            </Link>
          ) : null}
        </div>

        <div className="scan-kv-label">Mã băm tính lại từ DB</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{verification.computedDataHash || "Không có trong DB"}</span>
          {verification.computedDataHash ? (
            <button
              type="button"
              className="scan-copy-btn"
              onClick={() => onCopy(verification.computedDataHash, "mã băm tính lại")}
            >
              <Icon name="copy" size={13} />
            </button>
          ) : null}
        </div>

        <div className="scan-kv-label">Mã băm trên Besu getLatest()</div>
        <div className="scan-kv-val scan-inline-copy">
          <span className="mono break-all">{verification.onChainDataHash || "Chưa có trên chuỗi"}</span>
          {verification.onChainDataHash ? (
            <button
              type="button"
              className="scan-copy-btn"
              onClick={() => onCopy(verification.onChainDataHash, "mã băm on-chain")}
            >
              <Icon name="copy" size={13} />
            </button>
          ) : null}
        </div>

        <div className="scan-kv-label">Phiên bản &amp; Thời điểm neo</div>
        <div className="scan-kv-val tabular">
          On-chain v{verification.onChainVersion || 0}
          {verification.onChainTimestamp ? ` · ${formatDateTime(verification.onChainTimestamp)}` : ""}
          {verification.onChainRevoked ? " · Đã thu hồi" : ""}
        </div>

        {item?.chainTxHash ? (
          <>
            <div className="scan-kv-label">Giao dịch neo gần nhất</div>
            <div className="scan-kv-val btn-row">
              <button type="button" className="scan-link-btn mono break-all" onClick={() => onInspectTx(item.chainTxHash)}>
                {item.chainTxHash}
              </button>
              {item.chainBlockNumber > 0 ? (
                <button
                  type="button"
                  className="scan-block-chip mono"
                  onClick={() => onInspectBlock(item.chainBlockNumber)}
                >
                  #{formatInt(item.chainBlockNumber)}
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {meta.bundleId ? (
          <>
            <div className="scan-kv-label">Mã lô hàng (QR)</div>
            <div className="scan-kv-val mono">{meta.bundleId}</div>
          </>
        ) : null}

        {meta.score !== undefined ? (
          <>
            <div className="scan-kv-label">Điểm độ tươi</div>
            <div className="scan-kv-val tabular">
              <strong>{Number(meta.score).toFixed(1)}</strong>/10
              {meta.category ? ` · ${meta.category}` : ""}
              {meta.scoreSource ? ` · Nguồn: ${meta.scoreSource}` : ""}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function VerificationBanner({ verification }) {
  const toneClass = verification.onChainMatch
    ? "verified"
    : verification.onChainRevoked || verification.statusReason === "db_payload_modified" || verification.statusReason === "hash_mismatch"
      ? "tampered"
      : "pending";
  const headline = verification.onChainMatch
    ? "Toàn vẹn khớp 100% giữa MongoDB và Hyperledger Besu"
    : verification.onChainRevoked
      ? "Bản ghi đã bị thu hồi trên hợp đồng IntegrityRegistry"
      : verification.foundOnChain
        ? "Phát hiện sai lệch giữa dữ liệu DB và mã băm trên Besu"
        : "Bản ghi chưa có bằng chứng trên Besu";

  return (
    <div className={`proof-banner ${toneClass}`}>
      <div className="text-strong">{headline}</div>
      <div className="text-small text-secondary" style={{ marginTop: 2 }}>
        {reasonLabelOf(verification.statusReason) || verification.statusReason}
      </div>
    </div>
  );
}

function SearchMatchesView({ matches, onInspectRecord, onInspectTx, onInspectBlock }) {
  return (
    <DataTable
      columns={["Bản ghi", "Khối", "Giao dịch", "Thao tác"]}
      rows={matches.map((item) => [
        <div key={`${item.recordId}-t`}>
          <span className="badge badge-neutral" style={{ marginRight: 6 }}>
            {recordTypeShortLabel(item.recordType)}
          </span>
          <span className="text-strong">{item.title}</span>
          <div className="text-small text-muted">{item.subtitle || item.recordId}</div>
        </div>,
        item.chainBlockNumber > 0 ? (
          <button
            key={`${item.recordId}-b`}
            type="button"
            className="scan-block-chip mono"
            onClick={() => onInspectBlock(item.chainBlockNumber)}
          >
            #{formatInt(item.chainBlockNumber)}
          </button>
        ) : (
          "—"
        ),
        item.chainTxHash ? (
          <button
            key={`${item.recordId}-tx`}
            type="button"
            className="scan-link-btn mono"
            onClick={() => onInspectTx(item.chainTxHash)}
          >
            {shortText(item.chainTxHash, 10, 8)}
          </button>
        ) : (
          "—"
        ),
        <button
          key={`${item.recordId}-go`}
          type="button"
          className="btn btn-brand-soft btn-sm"
          onClick={() => onInspectRecord(item.recordId)}
        >
          Kiểm chứng
        </button>,
      ])}
      emptyText="Không có kết quả trùng khớp."
    />
  );
}

function inspectorTitle(inspector, activeBlock, activeTx, activeRecord, searchMatches) {
  if (searchMatches.length > 0) {
    return `Kết quả tra cứu (${searchMatches.length} bản ghi khớp)`;
  }
  if (activeTx || inspector.kind === "tx") {
    return `Chi tiết giao dịch ${shortText(activeTx, 10, 8)}`;
  }
  if (activeBlock || inspector.kind === "block") {
    const num = inspector.data?.block?.number;
    return num !== undefined ? `Chi tiết khối #${formatInt(num)}` : `Chi tiết khối ${activeBlock}`;
  }
  if (activeRecord || inspector.kind === "record") {
    return `Đối chiếu toàn vẹn on-chain`;
  }
  return "Trình kiểm tra Besu";
}

function recordTypeShortLabel(type) {
  if (type === "pledge") return "Cam kết lô";
  if (type === "shop") return "Sạp hàng";
  if (type === "freshness_report") return "Độ tươi";
  return labelOf(type);
}

function formatInt(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? n.toLocaleString("vi-VN") : "0";
}

function shortClientVersion(version) {
  if (!version) return "Đã đồng bộ";
  const parts = String(version).split("/");
  if (parts.length >= 3) {
    return `${parts[0]} ${parts[2]}`;
  }
  return version;
}

function formatRelativeTime(value) {
  if (!value) return "Chưa rõ";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa rõ";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 5) return "vừa xong";
  if (diffSec < 60) return `${diffSec} giây trước`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  return `${Math.floor(diffHr / 24)} ngày trước`;
}
