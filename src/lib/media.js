import { normalizeApiBase } from "./session.jsx";

/**
 * Resolves any stored media reference (CID, ipfs://CID, localhost IPFS URL, or
 * external HTTP URL) to a browser-loadable URL routed through the API proxy
 * when hosted on IPFS.
 */
export function resolveAdminMediaUrl(raw, apiBaseUrl) {
  const value = String(raw || "").trim();
  if (!value || value.startsWith("sha256:")) {
    return "";
  }
  const base = normalizeApiBase(apiBaseUrl);

  if (value.startsWith("ipfs://")) {
    const cidPath = value.slice("ipfs://".length).replace(/^\/+/, "");
    return cidPath ? `${base}/media/ipfs/${cidPath}` : "";
  }

  if (looksLikeCid(value)) {
    return `${base}/media/ipfs/${value}`;
  }

  if (value.startsWith("/v1/")) {
    return `${base.replace(/\/v1$/, "")}${value}`;
  }

  if (value.startsWith("http://") || value.startsWith("https://")) {
    try {
      const parsed = new URL(value);
      const isLocal =
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "localhost" ||
        parsed.hostname === "10.0.2.2";
      if (isLocal && parsed.pathname.startsWith("/ipfs/")) {
        const cidPath = parsed.pathname.slice("/ipfs/".length);
        if (cidPath) {
          return `${base}/media/ipfs/${cidPath}`;
        }
      }
      return value;
    } catch {
      return "";
    }
  }

  return "";
}

function looksLikeCid(value) {
  if (value.includes(" ") || value.includes("://")) return false;
  const head = value.split("/")[0];
  if (head.startsWith("Qm") && head.length >= 46) return true;
  if ((head.startsWith("bafy") || head.startsWith("bafk")) && head.length >= 40) return true;
  return false;
}
