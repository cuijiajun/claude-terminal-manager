import { ChevronDown, ChevronUp, RefreshCw, TimerReset } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getUsageDisplay, getUsageRows } from "../../shared/usagePresentation.js";
import { terminalApi } from "../terminalApi.js";

function DetailRow({ row }) {
  return (
    <div className={`usageRow ${row.state}`} title={row.title}>
      <div className="usageRowTop">
        <span>{row.label}</span>
        <strong>{row.value}</strong>
      </div>
      <div className="usageRowBottom">
        <span>{row.accent}</span>
        {row.meta ? <small>{row.meta}</small> : null}
      </div>
    </div>
  );
}

export default function UsageOverlay({ config }) {
  const [expanded, setExpanded] = useState(false);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const refreshingRef = useRef(false);

  const intervalMs = useMemo(() => (config?.usageRefreshSeconds || 600) * 1000, [config?.usageRefreshSeconds]);

  async function refresh() {
    if (refreshingRef.current) {
      return;
    }

    refreshingRef.current = true;
    setLoading(true);
    try {
      setUsage(await terminalApi.refreshUsage());
    } finally {
      refreshingRef.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!config) {
      return undefined;
    }

    const firstRefresh = window.setTimeout(refresh, 1500);
    const timer = window.setInterval(refresh, intervalMs);
    return () => {
      window.clearTimeout(firstRefresh);
      window.clearInterval(timer);
    };
  }, [config, intervalMs]);

  const items = usage?.items || {};
  const rows = getUsageRows(items);
  const headline = getUsageDisplay(items.today)?.value || "Waiting";

  return (
    <div className={`usageOverlay ${expanded ? "expanded" : ""}`}>
      <button className="usageHeader" onClick={() => setExpanded((value) => !value)}>
        <TimerReset size={16} />
        <span>Usage</span>
        <strong>{headline}</strong>
        {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>
      {expanded ? (
        <div className="usageDetails">
          <div className="usageTools">
            <span>{usage?.generatedAt ? new Date(usage.generatedAt).toLocaleTimeString() : "Not refreshed"}</span>
            <button className="iconButton" onClick={refresh} disabled={loading} title="Refresh usage">
              <RefreshCw size={14} className={loading ? "spin" : ""} />
            </button>
          </div>
          {rows.map((row) => (
            <DetailRow key={row.label} row={row} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
