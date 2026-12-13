import { createSubscriber } from 'svelte/reactivity';
import { on } from 'svelte/events';

const subscribe = createSubscriber((update) => {
	const offOnline = on(window, 'online', update);
	const offOffline = on(window, 'offline', update);
	return () => {
		offOnline();
		offOffline();
	};
});

export const network = {
	get online(): boolean {
		subscribe();
		return navigator.onLine;
	}
};
