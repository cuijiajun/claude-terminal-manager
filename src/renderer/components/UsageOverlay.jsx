import { ChevronDown, ChevronUp, RefreshCw, TimerReset } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getUsageDisplay, getUsageRows } from "../../shared/usagePresentation.js";
import { terminalApi } from "../terminalApi.js";

export const USAGE_REFRESH_OPTIONS = [
  { value: 60, label: "1分钟" },
  { value: 300, label: "5分钟" },
  { value: 600, label: "10分钟" },
  { value: 1200, label: "20分钟" },
  { value: 1800, label: "30分钟" }
];

function getRefreshSeconds(config) {
  const seconds = Number(config?.usageRefreshSeconds) || 600;
  return USAGE_REFRESH_OPTIONS.some((option) => option.value === seconds) ? seconds : 600;
}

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

export default function UsageOverlay({ config, onUpdateConfig }) {
  const [expanded, setExpanded] = useState(false);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savingInterval, setSavingInterval] = useState(false);
  const refreshingRef = useRef(false);

  const refreshSeconds = useMemo(() => getRefreshSeconds(config), [config]);
  const intervalMs = useMemo(() => refreshSeconds * 1000, [refreshSeconds]);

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

  async function updateRefreshInterval(event) {
    if (!onUpdateConfig) {
      return;
    }

    setSavingInterval(true);
    try {
      await onUpdateConfig({ usageRefreshSeconds: Number(event.target.value) });
    } finally {
      setSavingInterval(false);
    }
  }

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
            <div className="usageControls">
              <select
                className="usageRefreshSelect"
                value={refreshSeconds}
                onChange={updateRefreshInterval}
                disabled={savingInterval}
                title="刷新频率"
              >
                {USAGE_REFRESH_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button className="iconButton" onClick={refresh} disabled={loading} title="Refresh usage">
                <RefreshCw size={14} className={loading ? "spin" : ""} />
              </button>
            </div>
          </div>
          {rows.map((row) => (
            <DetailRow key={row.label} row={row} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
