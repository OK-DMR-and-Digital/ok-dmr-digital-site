export type Timing = (name: string, ms: number, desc?: string) => void;

export async function fetchJson(
  url: string,
  options: RequestInit = {},
  timeoutMs = 10_000,
  onPhase?: (phase: 'wait' | 'body', ms: number) => void,
): Promise<unknown> {
  const started = performance.now();
  const response = await fetch(url, {
    ...options,
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(timeoutMs)])
      : AbortSignal.timeout(timeoutMs),
  });
  // Split at the headers so a slow connection can be told apart from a slow payload.
  onPhase?.('wait', performance.now() - started);
  if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
  const bodyStarted = performance.now();
  const body = await response.json();
  onPhase?.('body', performance.now() - bodyStarted);
  return body;
}
