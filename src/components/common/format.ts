export const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

export const formatRate = (value: number, unit = 'msg/s'): string => {
  if (!value || value <= 0) return unit ? `0 ${unit}` : '0';
  const formatted =
    value >= 1000
      ? `${(value / 1000).toFixed(1)}k`
      : value >= 10
        ? value.toFixed(1)
        : value.toFixed(2);
  return unit ? `${formatted} ${unit}` : formatted;
};

export const formatCompactNumber = (num: number): string => {
  if (!num || num <= 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}k`;
  return num.toLocaleString();
};

export const formatTimestamp = (tsMs: number): string => {
  if (!tsMs) return '-';
  return new Date(tsMs).toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

export const formatShortId = (id: string): string => {
  if (!id) return '—';
  if (id.length <= 12) return id;
  return `${id.slice(0, 4)}…${id.slice(-4)}`;
};

export const formatBrokerLabel = (id: string): string => {
  return `Broker ${formatShortId(id)}`;
};
