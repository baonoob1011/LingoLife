const PERF_MARK_PREFIX = "lifelingo";

let nextSpanId = 0;

function isProfilingEnabled(): boolean {
  return (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("profile") === "1"
  );
}

export function markPerformance(name: string): void {
  if (!isProfilingEnabled()) return;

  performance.mark(`${PERF_MARK_PREFIX}:${name}`);
}

export function startPerformanceSpan(name: string): () => void {
  if (!isProfilingEnabled()) return () => {};

  const spanId = ++nextSpanId;
  const startMark = `${PERF_MARK_PREFIX}:${name}:${spanId}:start`;
  const endMark = `${PERF_MARK_PREFIX}:${name}:${spanId}:end`;
  let completed = false;

  performance.mark(startMark);

  return () => {
    if (completed) return;

    completed = true;
    performance.mark(endMark);
    performance.measure(`${PERF_MARK_PREFIX}:${name}`, startMark, endMark);
  };
}
