export interface OfflineStatus {
    type: 'ASSET_STATUS'; revision: string; cached: string[];
    totalBytes: number; completedBytes: number; totalFiles: number; ready: boolean; storageError: boolean;
    availableRevision?: string;
}

const updateAttempt = 'cislokraj-offline-update-attempt';
const updateInterval = 5 * 60_000;

/** Check existing registrations at startup. First installation still waits for interaction. */
export class OfflineClient {
    private revision?: string;
    private registration?: ServiceWorkerRegistration;
    private starting?: Promise<void>;
    private registering?: Promise<void>;
    private urls: string[] = [];
    private interacted = false;
    private disposed = false;
    private connected = false;
    private timer?: ReturnType<typeof setInterval>;
    private lastChecked = -Infinity;
    private lastInput = -Infinity;
    private update?: { revision: string; controller: ServiceWorker };
    private readonly onMessage = (event: MessageEvent) => {
        if (event.source !== this.worker() || event.data?.revision !== this.revision || event.data?.type !== 'ASSET_STATUS') return;
        this.receive(event.data);
    };
    private readonly controllerChanged = () => {
        this.update = undefined;
        this.connect();
    };
    private readonly foreground = () => {
        if (document.hidden) return;
        this.connect();
        void this.checkForUpdate();
    };
    private readonly online = () => {
        this.prioritize(this.urls, true);
        this.connect();
        void this.checkForUpdate(true);
    };
    private readonly input = () => { this.lastInput = Date.now(); };

    constructor(
        private readonly receive: (status: OfflineStatus) => void,
        private readonly controlled: () => void,
        private readonly canReload: () => boolean,
    ) {}

    start(): Promise<void> {
        if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator) || this.disposed) return Promise.resolve();
        return this.starting ??= this.initialize();
    }

    allowInstallation(): void {
        this.interacted = true;
        void this.start().then(() => this.checkForUpdate());
    }

    private async initialize(): Promise<void> {
        const workers = navigator.serviceWorker;
        workers.addEventListener('message', this.onMessage);
        workers.addEventListener('controllerchange', this.controllerChanged);
        window.addEventListener('online', this.online);
        window.addEventListener('pageshow', this.foreground);
        document.addEventListener('visibilitychange', this.foreground);
        document.addEventListener('pointerdown', this.input, true);
        document.addEventListener('keydown', this.input, true);
        const [registration, page] = await Promise.allSettled([
            workers.getRegistration(),
            fetch('/offline-manifest.json', { cache: 'no-store' }).then(response => response.json()),
        ]);
        if (this.disposed) return;
        this.registration = registration.status === 'fulfilled' ? registration.value : undefined;
        if (page.status === 'fulfilled' && typeof page.value?.revision === 'string'
            && Array.from(document.scripts).some(script => script.src && new URL(script.src).pathname === page.value.entry)) {
            this.revision = page.value.revision;
        }
        // Manifest and worker requests may fail independently. An existing
        // registration still checks for a newer release if either request failed.
        this.timer = setInterval(this.foreground, 10_000);
        this.connect();
        void workers.ready.then(() => this.connect());
        void this.checkForUpdate();
    }

    private async checkForUpdate(force = false): Promise<void> {
        if (!this.starting || this.disposed || !navigator.onLine || document.hidden) return;
        if (this.registration) {
            const now = Date.now();
            if (this.registration.installing || !force && now - this.lastChecked < updateInterval) return;
            this.lastChecked = now;
            try { await this.registration.update(); }
            catch { /* The active release still works while the network is unavailable. */ }
        } else if (this.interacted && this.revision) {
            this.registering ??= this.install().finally(() => { this.registering = undefined; });
            await this.registering;
        }
    }

    private async install(): Promise<void> {
        const scope = location.pathname.startsWith('/hra/') ? '/hra/' : '/';
        try {
            this.registration = await navigator.serviceWorker.register('/offline-sw.js', { scope, updateViaCache: 'none' });
            this.lastChecked = Date.now();
            this.connect();
        } catch { /* Normal online loading and the bounded HTTP prefetch queue stay available. */ }
    }

    prioritize(urls: string[], online = false): void {
        this.urls = urls;
        if (!this.revision || this.disposed || document.hidden) return;
        this.worker()?.postMessage({ type: 'ASSET_PRIORITIZE', revision: this.revision, urls, online });
    }

    safePoint(): void {
        const update = this.update;
        if (!update || this.disposed || document.hidden || !navigator.onLine || !document.hasFocus()
            || Date.now() - this.lastInput < 1000 || update.controller !== this.worker()
            || document.querySelector('dialog[open], [aria-modal="true"]') || !this.canReload()) return;
        try {
            if (sessionStorage.getItem(updateAttempt) === update.revision) return;
            sessionStorage.setItem(updateAttempt, update.revision);
            location.reload();
        } catch { /* Without a persistent attempt marker a reload could loop. */ }
    }

    private worker(): ServiceWorker | null {
        return navigator.serviceWorker.controller ?? this.registration?.active ?? null;
    }

    private connect(): void {
        if (this.disposed || this.connected || !this.revision) return;
        const controller = this.worker();
        if (!controller) return;
        const channel = new MessageChannel();
        this.connected = true;
        const timer = setTimeout(() => finish(), 3000);
        const finish = () => {
            clearTimeout(timer);
            channel.port1.close();
            channel.port2.close();
            this.connected = false;
            if (!this.disposed && this.worker() !== controller) this.connect();
        };
        channel.port1.onmessage = event => {
            finish();
            if (this.disposed || this.worker() !== controller
                || event.data?.revision !== this.revision || event.data?.type !== 'ASSET_STATUS') return;
            this.controlled();
            this.receive(event.data);
            const available = event.data.availableRevision;
            this.update = typeof available === 'string' && available !== this.revision ? { revision: available, controller } : undefined;
            this.safePoint();
            if (!this.update && !event.data.ready && !event.data.storageError) this.prioritize(this.urls);
        };
        try { controller.postMessage({ type: 'ASSET_STATUS', revision: this.revision }, [channel.port2]); }
        catch { finish(); }
    }

    destroy(): void {
        this.disposed = true;
        clearInterval(this.timer);
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.removeEventListener('message', this.onMessage);
            navigator.serviceWorker.removeEventListener('controllerchange', this.controllerChanged);
        }
        window.removeEventListener('online', this.online);
        window.removeEventListener('pageshow', this.foreground);
        document.removeEventListener('visibilitychange', this.foreground);
        document.removeEventListener('pointerdown', this.input, true);
        document.removeEventListener('keydown', this.input, true);
    }
}
