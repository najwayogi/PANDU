import { createSubscriber } from 'svelte/reactivity';

/** Waktu reaktif untuk hitung mundur dan penanda kedaluwarsa. */
const subscribe = createSubscriber((update) => {
	const timer = setInterval(update, 15_000);
	return () => clearInterval(timer);
});

export const clock = {
	get now(): number {
		subscribe();
		return Date.now();
	}
};
