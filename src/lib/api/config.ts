import { parseBbox } from '#lib/utils/titik.ts';
import {
	PUBLIC_API_BASE,
	PUBLIC_AREA_BBOX,
	PUBLIC_CONFLICT_MINUTES,
	PUBLIC_DUP_RADIUS_M,
	PUBLIC_SMS_REPORT_NUMBER,
	PUBLIC_STALE_MINUTES,
	PUBLIC_TILE_URL,
	PUBLIC_USE_MOCK
} from '$app/env/public';

export const config = {
	useMock: PUBLIC_USE_MOCK,
	apiBase: PUBLIC_API_BASE,
	tileUrl: PUBLIC_TILE_URL,
	staleMinutes: PUBLIC_STALE_MINUTES,
	areaBbox: parseBbox(PUBLIC_AREA_BBOX),
	duplicateRadiusM: PUBLIC_DUP_RADIUS_M,
	conflictMinutes: PUBLIC_CONFLICT_MINUTES,
	smsReportNumber: PUBLIC_SMS_REPORT_NUMBER
};
