export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export const text = (value: unknown): string => typeof value === 'string' ? value : '';
