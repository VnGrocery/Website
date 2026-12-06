import { prettyJson } from "../lib/format.js";

export default function JsonViewer({ value }) {
  return <pre className="json-viewer">{prettyJson(value)}</pre>;
}
