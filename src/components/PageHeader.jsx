import { useNavigate } from "react-router-dom";
import { Icon } from "./Icons.jsx";

export default function PageHeader({
  title,
  subtitle,
  actions = null,
  showBack = false,
  backTo = "",
  backFallback = "/",
  backLabel = "Quay lại",
}) {
  const navigate = useNavigate();

  function goBack() {
    if (backTo) {
      navigate(backTo);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(backFallback);
  }

  return (
    <div className="page-header">
      <div className="page-header-left">
        {showBack ? (
          <div style={{ marginBottom: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={goBack}>
              <Icon name="back" size={14} />
              <span>{backLabel}</span>
            </button>
          </div>
        ) : null}
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}
