import { describe, expect, it } from 'vitest';
import { DEMO_POSITION, simulatedEruption } from './simulasi.ts';

describe('simulasi letusan', () => {
	it('berstatus Awas, ditandai simulasi, dengan estimasi yang masuk akal', () => {
		const at = '2026-12-13T12:00:00.000Z';
		const { status, estimate } = simulatedEruption(at, { lat: -8.108, lng: 112.922 });
		expect(status.level).toBe(4);
		expect(status.name).toContain('SIMULASI');
		expect(status.recommendation.startsWith('SIMULASI')).toBe(true);
		expect(estimate.maxMinutes).toBeGreaterThan(estimate.minMinutes);
		expect(estimate.computedAt).toBe(at);
		expect(DEMO_POSITION.lat).toBeLessThan(0);
	});
});
