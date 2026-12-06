export default function Card({ title, loading = false, actions = null, flush = false, children }) {
  return (
    <section className="panel">
      {title || actions || loading ? (
        <div className="panel-head">
          <h2 className="panel-title">
            <span>{title}</span>
            {loading ? <span className="loading-chip">Đang tải…</span> : null}
          </h2>
          {actions ? <div className="panel-head-actions">{actions}</div> : null}
        </div>
      ) : null}
      <div className={`panel-body${flush ? " flush" : ""}`}>{children}</div>
    </section>
  );
}
