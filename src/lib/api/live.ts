/**
 * Pemberitahuan "ada perubahan". Backend: SSE (`EventSource`) dengan cadangan polling ke server
 * sendiri. Mock: polling saja. Semuanya berhenti saat tab tidak terlihat.
 * TODO(backend): sediakan `GET /stream` (SSE, cookie sesi) yang mengirim pesan setiap data berubah.
 */
export const POLL_MS = 20_000;
export const MAX_BACKOFF_MS = 60_000;

interface Stream {
	onopen: (() => void) | null;
	onmessage: (() => void) | null;
	onerror: (() => void) | null;
	close(): void;
}

export interface LiveOptions {
	onChange: () => void;
	/** Kosong = tanpa SSE (mode mock). */
	streamUrl?: string;
	createStream?: (url: string) => Stream;
	/** Dipanggil sebelum setiap polling; dipakai mock untuk meniru perubahan masuk. */
	beforePoll?: () => void;
	page?: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
}

const browserStream = (url: string): Stream =>
	new EventSource(url, { withCredentials: true }) as unknown as Stream;

/** Mengembalikan fungsi untuk berhenti berlangganan. */
export function subscribe({
	onChange,
	streamUrl,
	createStream = browserStream,
	beforePoll,
	page = document
}: LiveOptions): () => void {
	let stream: Stream | null = null;
	let connected = false;
	let attempt = 0;
	let poll: ReturnType<typeof setInterval> | undefined;
	let retry: ReturnType<typeof setTimeout> | undefined;

	function connect() {
		if (!streamUrl) return;
		const current = createStream(streamUrl);
		stream = current;
		current.onopen = () => {
			connected = true;
			attempt = 0;
			// Perubahan selama terputus diambil sekarang.
			onChange();
		};
		current.onmessage = onChange;
		current.onerror = () => {
			connected = false;
			current.close();
			clearTimeout(retry);
			retry = setTimeout(connect, Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt++));
		};
	}

	function start() {
		poll = setInterval(() => {
			if (connected) return;
			beforePoll?.();
			onChange();
		}, POLL_MS);
		connect();
	}

	function stop() {
		clearInterval(poll);
		clearTimeout(retry);
		stream?.close();
		stream = null;
		connected = false;
		attempt = 0;
	}

	function visibility() {
		stop();
		if (page.visibilityState !== 'visible') return;
		onChange();
		start();
	}

	page.addEventListener('visibilitychange', visibility);
	if (page.visibilityState === 'visible') start();

	return () => {
		page.removeEventListener('visibilitychange', visibility);
		stop();
	};
}
