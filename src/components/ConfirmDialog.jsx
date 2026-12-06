import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Icon } from "./Icons.jsx";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);

  const value = useMemo(
    () => ({
      confirm(options) {
        return new Promise((resolve) => {
          setDialog({ ...options, resolve });
        });
      },
    }),
    [],
  );

  function close(answer) {
    if (!dialog) return;
    dialog.resolve(answer);
    setDialog(null);
  }

  useEffect(() => {
    if (!dialog) return undefined;
    function onKey(event) {
      if (event.key === "Escape") close(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  const confirmClass =
    dialog?.confirmTone === "danger"
      ? "btn btn-danger"
      : dialog?.confirmTone === "warning"
        ? "btn btn-warn-soft"
        : "btn btn-primary";

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {dialog ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => close(false)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <h3 className="modal-title">{dialog.title || "Xác nhận thao tác"}</h3>
              <button type="button" className="btn-icon" onClick={() => close(false)} aria-label="Đóng">
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0 }}>{dialog.message || "Bạn có chắc muốn tiếp tục không?"}</p>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => close(false)}>
                Hủy
              </button>
              <button type="button" className={`${confirmClass} btn-sm`} onClick={() => close(true)}>
                {dialog.confirmLabel || "Xác nhận"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used inside ConfirmProvider");
  }
  return context.confirm;
}
