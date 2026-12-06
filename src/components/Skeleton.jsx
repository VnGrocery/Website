function repeat(count) {
  return Array.from({ length: count }, (_, index) => index);
}

export function SkeletonBlock({ height = 14, width = "100%", className = "" }) {
  return <div className={`skeleton ${className}`.trim()} style={{ height, width }} aria-hidden="true" />;
}

export function SkeletonTable({ columns = 4, rows = 5 }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {repeat(columns).map((index) => (
              <th key={`head-${index}`}>
                <SkeletonBlock height={11} width={`${70 - (index % 3) * 10}%`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {repeat(rows).map((rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              {repeat(columns).map((columnIndex) => (
                <td key={`cell-${rowIndex}-${columnIndex}`}>
                  <SkeletonBlock height={12} width={`${82 - ((rowIndex + columnIndex) % 3) * 14}%`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonMetricCards({ count = 4 }) {
  return repeat(count).map((index) => (
    <div className="kpi-tile" key={`metric-${index}`}>
      <SkeletonBlock height={12} width="48%" />
      <SkeletonBlock height={28} width="38%" />
      <SkeletonBlock height={11} width="72%" />
    </div>
  ));
}

export function SkeletonBars({ count = 7 }) {
  return (
    <div className="trend-list">
      {repeat(count).map((index) => (
        <div className="trend-row" key={`bar-${index}`}>
          <SkeletonBlock height={11} width="76px" />
          <SkeletonBlock height={8} width={`${80 - (index % 4) * 14}%`} />
          <SkeletonBlock height={11} width="24px" />
        </div>
      ))}
    </div>
  );
}
