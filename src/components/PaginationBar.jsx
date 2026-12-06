export default function PaginationBar({ page = 1, hasNext = false, onPrevious, onNext, summary = "" }) {
  return (
    <div className="pagination-bar">
      <div className="text-small text-muted tabular">{summary || `Trang ${page}`}</div>
      <div className="btn-row">
        <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={onPrevious}>
          Trang trước
        </button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!hasNext} onClick={onNext}>
          Trang sau
        </button>
      </div>
    </div>
  );
}
