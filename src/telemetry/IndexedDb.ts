export function idbResult<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/** Work may await requests on this transaction only. An aborted request and
 * the transaction itself can both fail. Observe both from the outset so the
 * second rejection never escapes to the game's global error handler. */
export async function writeTransaction<T>(
    db: IDBDatabase,
    stores: string | string[],
    write: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
    const tx = db.transaction(stores, 'readwrite');
    const committed = new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? new DOMException('Storage transaction aborted', 'AbortError'));
    });
    const writing = (async () => {
        try {
            return await write(tx);
        } catch (error) {
            // A synchronous put failure (e.g. DataCloneError) must roll back
            // earlier writes too. The browser may already have aborted.
            try { tx.abort(); } catch { /* inactive */ }
            throw error;
        }
    })();
    const [value] = await Promise.all([writing, committed]);
    return value;
}
