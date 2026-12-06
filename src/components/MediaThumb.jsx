import { useEffect, useState } from "react";
import { resolveAdminMediaUrl } from "../lib/media.js";
import { useSession } from "../lib/session.jsx";
import { Icon } from "./Icons.jsx";

export default function MediaThumb({ src, alt = "Ảnh minh chứng", size = 56, emptyLabel = "Không có ảnh" }) {
  const { session } = useSession();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  const url = resolveAdminMediaUrl(src, session.apiBaseUrl);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!url || failed) {
    return (
      <span className="media-empty-pill" title={src || emptyLabel}>
        <Icon name="image" size={14} />
        <span>{emptyLabel}</span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="media-thumb-btn"
        style={{ width: size, height: size }}
        onClick={() => setOpen(true)}
        title="Nhấn để phóng to ảnh"
      >
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </button>

      {open ? (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setOpen(false)}
        >
          <div className="lightbox-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="lightbox-head">
              <div className="lightbox-title">{alt}</div>
              <div className="lightbox-actions">
                <a className="btn btn-ghost btn-sm" href={url} target="_blank" rel="noreferrer">
                  <Icon name="external" size={14} />
                  <span>Mở tab mới</span>
                </a>
                <button type="button" className="btn-icon" onClick={() => setOpen(false)} aria-label="Đóng">
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>
            <div className="lightbox-body">
              <img src={url} alt={alt} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
