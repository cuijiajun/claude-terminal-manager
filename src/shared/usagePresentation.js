export function formatCurrency(value) {
  if (!Number.isFinite(value)) {
    return "-";
  }

  return `$${value.toFixed(2)}`;
}

export function formatCompactNumber(value) {
  if (!Number.isFinite(value)) {
    return "-";
  }

  const formatUnit = (unitValue, suffix) => `${unitValue.toFixed(1).replace(/\.0$/, "")}${suffix}`;
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000_000) {
    return formatUnit(value / 1_000_000_000, "B");
  }
  if (absolute >= 1_000_000) {
    return formatUnit(value / 1_000_000, "M");
  }
  if (absolute >= 1_000) {
    return formatUnit(value / 1_000, "K");
  }
  return String(value);
}

export function formatMinutes(minutes) {
  if (!Number.isFinite(minutes)) {
    return "";
  }

  const rounded = Math.max(0, Math.round(minutes));
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;

  if (hours <= 0) {
    return `${rest}m left`;
  }

  return `${hours}h ${rest}m left`;
}

function pickCost(record) {
  return record?.totalCost ?? record?.totalCostUSD ?? record?.costUSD;
}

function pickTokens(record) {
  return record?.totalTokens;
}

function pickOutputTokens(record) {
  return record?.outputTokens ?? record?.tokenCounts?.outputTokens;
}

function latestUsageRow(data, key) {
  const rows = data?.[key];
  return Array.isArray(rows) ? rows.at(-1) : null;
}

function hasUsageRows(data, key) {
  if (Array.isArray(data)) {
    return data.length > 0;
  }

  const rows = data?.[key];
  return !Array.isArray(rows) || rows.length > 0;
}

function activeBlock(data) {
  const blocks = Array.isArray(data?.blocks) ? data.blocks : [];
  return blocks.find((block) => block.isActive && !block.isGap) || blocks.filter((block) => !block.isGap).at(-1) || null;
}

function metaForRecord(record) {
  const outputTokens = pickOutputTokens(record);
  return Number.isFinite(outputTokens) ? `${formatCompactNumber(outputTokens)} output` : "";
}

function okDisplay(item) {
  const data = item.data;

  if (item.label === "5-hour block") {
    const block = activeBlock(data);
    const cost = pickCost(block);
    const tokens = pickTokens(block);
    const burnRate = block?.burnRate?.costPerHour;
    const remaining = block?.projection?.remainingMinutes;
    const meta = [Number.isFinite(burnRate) ? `${formatCurrency(burnRate)}/h` : "", formatMinutes(remaining)]
      .filter(Boolean)
      .join(" / ");

    return {
      label: item.label,
      value: Number.isFinite(cost) ? formatCurrency(cost) : "No active block",
      accent: Number.isFinite(tokens) ? `${formatCompactNumber(tokens)} tokens` : "No token data",
      meta,
      state: "ok",
      title: item.command || ""
    };
  }

  const row =
    item.label === "Week"
      ? latestUsageRow(data, "weekly") || data?.totals
      : latestUsageRow(data, "daily") || data?.totals || data;
  const cost = pickCost(row);
  const tokens = pickTokens(row);
  const hasRows = item.label === "Week" ? hasUsageRows(data, "weekly") : hasUsageRows(data, "daily");

  if (typeof data === "string") {
    return {
      label: item.label,
      value: data.slice(0, 32),
      accent: "Text output",
      meta: "",
      state: "ok",
      title: item.command || data
    };
  }

  return {
    label: item.label,
    value: Number.isFinite(cost) ? formatCurrency(cost) : hasRows ? "Updated" : "No usage yet",
    accent: Number.isFinite(tokens) ? `${formatCompactNumber(tokens)} tokens` : "No token data",
    meta: metaForRecord(row),
    state: "ok",
    title: item.command || ""
  };
}

export function getUsageDisplay(item) {
  if (!item) {
    return null;
  }

  if (item.status === "timeout") {
    return {
      label: item.label,
      value: "Timeout",
      accent: "Retry later",
      meta: item.command || "",
      state: "timeout",
      title: item.error || item.command || ""
    };
  }

  if (item.status === "error") {
    return {
      label: item.label,
      value: "Failed",
      accent: "Command error",
      meta: item.command || "",
      state: "error",
      title: item.error || item.command || ""
    };
  }

  return okDisplay(item);
}

export function getUsageRows(items) {
  const order = ["today", "fiveHour", "week", "claudeFiveHour", "claudeWeek"];

  return order
    .map((key) => items?.[key])
    .map(getUsageDisplay)
    .filter(Boolean);
}
