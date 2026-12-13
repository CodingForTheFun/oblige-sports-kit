// Shared by server processing and synchronous browser board helpers.
// Keep timing and yielding free of Node-only module imports.
const yieldToEventLoop = () => new Promise(resolve => {
  if (typeof globalThis.setImmediate === 'function') globalThis.setImmediate(resolve);
  else globalThis.setTimeout(resolve, 0);
});

/** Run the same row operations synchronously for existing callers. */
export function runSteps(steps) {
  let next;
  do { next = steps.next(); } while (!next.done);
  return next.value;
}

/** Share CPU-heavy row processing with requests, timers and webhooks. */
export async function runStepsAsync(steps, { sliceMs = 20, maxSteps = 1024, timing = null } = {}) {
  let started = performance.now(), count = 0;
  let maxSliceMs = 0, yields = 0;
  try {
    while (true) {
      const next = steps.next();
      count += 1;
      if (next.done) return next.value;
      if (count % 64 !== 0) continue;
      const elapsed = performance.now() - started;
      if (count < maxSteps && elapsed < sliceMs) continue;
      maxSliceMs = Math.max(maxSliceMs, elapsed);
      yields += 1;
      await yieldToEventLoop();
      count = 0;
      started = performance.now();
    }
  } finally {
    maxSliceMs = Math.max(maxSliceMs, performance.now() - started);
    if (timing) {
      timing.maxSliceMs = Math.round(maxSliceMs);
      timing.yields = yields;
    }
  }
}

export function* mapRows(rows, fn) {
  const result = [];
  let index = 0;
  for (const row of rows) { yield; result.push(fn(row, index++)); }
  return result;
}

export function* filterRows(rows, fn) {
  const result = [];
  let index = 0;
  for (const row of rows) { yield; if (fn(row, index++)) result.push(row); }
  return result;
}

export function* indexRows(rows, key = row => row.id) {
  const result = new Map();
  for (const row of rows) { yield; if (row) result.set(key(row), row); }
  return result;
}
