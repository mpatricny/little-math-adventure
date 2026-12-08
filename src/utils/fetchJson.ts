export type JsonResponse<T> =
    | { ok: true; status: number; data: T }
    | { ok: false; status: number };

/** One deadline covers both response headers and JSON body. Never retries writes. */
export async function fetchJson<T>(
    url: string,
    init: RequestInit = {},
    timeoutMs = 10_000,
): Promise<JsonResponse<T>> {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Invalid request timeout');
    const controller = new AbortController();
    const abort = () => controller.abort();
    const parentSignal = init.signal;
    if (parentSignal?.aborted) abort();
    else parentSignal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(abort, timeoutMs);
    try {
        const response = await fetch(url, { ...init, signal: controller.signal });
        // Authentication and conflict decisions depend on status, not on an
        // optional error body that may itself stall indefinitely.
        if (!response.ok) return { ok: false, status: response.status };
        const data = await response.json() as T;
        return { ok: true, status: response.status, data };
    } finally {
        clearTimeout(timer);
        parentSignal?.removeEventListener('abort', abort);
        // Release unfinished error/malformed bodies as well as timed-out ones.
        controller.abort();
    }
}
