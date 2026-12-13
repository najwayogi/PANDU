import {
	PUBLIC_API_BASE,
	PUBLIC_STALE_MINUTES,
	PUBLIC_TILE_URL,
	PUBLIC_USE_MOCK
} from '$app/env/public';

export const config = {
	useMock: PUBLIC_USE_MOCK,
	apiBase: PUBLIC_API_BASE,
	tileUrl: PUBLIC_TILE_URL,
	staleMinutes: PUBLIC_STALE_MINUTES
};
