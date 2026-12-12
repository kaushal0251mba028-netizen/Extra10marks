import type { ColumnDataType } from '../types/analytics.ts';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  if (Number.isInteger(val)) return val.toLocaleString('en-US');
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatDataTypeLabel(type: ColumnDataType): string {
  switch (type) {
    case 'numeric_continuous':
      return 'Numeric (Float)';
    case 'numeric_integer':
      return 'Numeric (Integer)';
    case 'categorical':
      return 'Categorical';
    case 'boolean':
      return 'Boolean';
    case 'datetime':
      return 'Datetime';
    case 'text':
      return 'Free Text';
    case 'constant':
      return 'Constant';
    case 'empty':
      return 'Empty';
  }
}

export function formatCategoryLabel(raw: string): string {
  return raw
    .split('_')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}
