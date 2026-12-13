import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/types.ts';
import { describeResult, flushQueue, type QueueItem } from './antrean.ts';

const item = (id: string): QueueItem => ({
	id,
	owner: 'uji',
	createdAt: `2026-12-13T0${id}:00:00Z`,
	action: { kind: 'ubah', pointId: id, patch: {}, ifVersion: 1 }
});

describe('flushQueue', () => {
	it('memisahkan terkirim dan konflik, lalu berhenti saat jaringan putus', async () => {
		const order: string[] = [];
		const result = await flushQueue([item('4'), item('2'), item('1'), item('3')], async (action) => {
			const id = action.kind === 'ubah' ? action.pointId : '';
			order.push(id);
			if (id === '2') throw new ApiError('conflict', 'Data sudah berubah, muat ulang.');
			if (id === '3') throw new ApiError('network', 'putus');
		});
		expect(order).toEqual(['1', '2', '3']);
		expect(result.sent).toEqual(['1']);
		expect(result.failed.map((i) => i.id)).toEqual(['2']);
		expect(describeResult(result)).toBe('1 terkirim, 1 konflik');
	});

	it('tidak mengirim ulang catatan yang sudah ditolak', async () => {
		const rejected = { ...item('1'), error: { code: 'conflict' as const, message: '' } };
		const result = await flushQueue([rejected], async () => {
			throw new Error('tidak boleh dipanggil');
		});
		expect(result).toEqual({ sent: [], failed: [] });
	});
});
