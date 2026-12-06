"use client";

// Minimal request/response wrapper around a Web Worker, with progress and cancel.
// Workers reply with { id, progress } any number of times, then { id, result } or { id, error }.

export type WorkerError = { code: "encrypted" | "password" | "corrupt" | "too_large" | "unsupported" | "cancelled" | "unknown"; message: string };

type Pending = { resolve: (v: unknown) => void; reject: (e: WorkerError) => void; onProgress?: (p: number) => void };

export function createWorkerClient(make: () => Worker) {
  let worker: Worker | null = null;
  let nextId = 1;
  const pending = new Map<number, Pending>();

  function ensure() {
    if (worker) return worker;
    worker = make();
    worker.onmessage = (e: MessageEvent) => {
      const { id, progress, result, error } = e.data as { id: number; progress?: number; result?: unknown; error?: WorkerError };
      const p = pending.get(id);
      if (!p) return;
      if (progress !== undefined) p.onProgress?.(progress);
      else if (error) {
        pending.delete(id);
        p.reject(error);
      } else {
        pending.delete(id);
        p.resolve(result);
      }
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject({ code: "unknown", message: e.message || "The tool stopped unexpectedly." });
      pending.clear();
      worker = null;
    };
    return worker;
  }

  function call<T>(type: string, payload: unknown, opts: { transfer?: Transferable[]; onProgress?: (p: number) => void } = {}) {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject, onProgress: opts.onProgress });
      ensure().postMessage({ id, type, payload }, opts.transfer ?? []);
    });
  }

  /** Stops all work at once. The next call starts a fresh worker. */
  function cancel() {
    worker?.terminate();
    worker = null;
    for (const p of pending.values()) p.reject({ code: "cancelled", message: "Stopped." });
    pending.clear();
  }

  /** Starts the worker now, so its code is loaded while the network is still there. */
  function warm() {
    ensure();
  }

  return { call, cancel, warm };
}
