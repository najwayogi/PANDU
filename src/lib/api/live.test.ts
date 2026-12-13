import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POLL_MS, subscribe } from './live.ts';

function fakePage() {
	let listener = () => {};
	const page = {
		visibilityState: 'visible' as DocumentVisibilityState,
		addEventListener: (_: string, fn: unknown) => (listener = fn as () => void),
		removeEventListener: () => (listener = () => {})
	};
	const show = (state: DocumentVisibilityState) => {
		page.visibilityState = state;
		listener();
	};
	return { page, show };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('subscribe', () => {
	it('polling berhenti saat tab tersembunyi dan lanjut saat terlihat', () => {
		const onChange = vi.fn();
		const { page, show } = fakePage();
		const stop = subscribe({ onChange, page });

		vi.advanceTimersByTime(POLL_MS);
		expect(onChange).toHaveBeenCalledTimes(1);

		show('hidden');
		vi.advanceTimersByTime(POLL_MS * 3);
		expect(onChange).toHaveBeenCalledTimes(1);

		show('visible');
		expect(onChange).toHaveBeenCalledTimes(2);
		stop();
		vi.advanceTimersByTime(POLL_MS * 3);
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it('menyambung ulang SSE dengan jeda yang membesar, polling hanya saat terputus', () => {
		const streams: { onopen: (() => void) | null; onerror: (() => void) | null }[] = [];
		const onChange = vi.fn();
		const stop = subscribe({
			onChange,
			streamUrl: '/api/stream',
			page: fakePage().page,
			createStream: () => {
				const stream = { onopen: null, onmessage: null, onerror: null, close: () => {} };
				streams.push(stream);
				return stream;
			}
		});

		streams[0].onerror!();
		vi.advanceTimersByTime(1000);
		expect(streams).toHaveLength(2);
		streams[1].onerror!();
		vi.advanceTimersByTime(1999);
		expect(streams).toHaveLength(2);
		vi.advanceTimersByTime(1);
		expect(streams).toHaveLength(3);

		streams[2].onopen!();
		onChange.mockClear();
		vi.advanceTimersByTime(POLL_MS * 2);
		expect(onChange).not.toHaveBeenCalled();
		stop();
	});
});
