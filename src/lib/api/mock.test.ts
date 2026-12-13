/** Perilaku server tiruan yang juga WAJIB dipenuhi backend. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi } from './mock.ts';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
	getItem: (key: string) => store.get(key) ?? null,
	setItem: (key: string, value: string) => store.set(key, value),
	removeItem: (key: string) => store.delete(key)
});

const login = (name: string) => mockApi.login(name, 'kata-sandi-uji');
const posko = (id: string) => ({
	id,
	type: 'posko' as const,
	name: '[Contoh] Posko Uji',
	lat: -8.3,
	lng: 113.2,
	capacity: 50,
	occupancy: 0,
	capturedAt: new Date().toISOString()
});

beforeEach(() => store.clear());

describe('mock server data lapangan', () => {
	it('titik petugas menunggu verifikasi dan tidak tampil ke warga', async () => {
		await login('petugas uji');
		expect((await mockApi.createPoint(posko('p1'))).status).toBe('menunggu');
		const warga = await mockApi.listPoints('warga');
		expect(warga.items.some((p) => p.id === 'p1')).toBe(false);
		expect(warga.items.some((p) => p.type === 'area_kritis' || p.status !== 'aktif')).toBe(false);
		await expect(mockApi.listPoints('operator')).rejects.toMatchObject({ code: 'forbidden' });
		await expect(
			mockApi.verifyPoint('p1', 'approve', { ifVersion: 1 })
		).rejects.toMatchObject({ code: 'forbidden' });
	});

	it('menolak perubahan dengan versi lama, dan menjawab 304 bila tidak berubah', async () => {
		await login('operator uji');
		const point = await mockApi.createPoint(posko('p2'));
		expect(point.status).toBe('aktif');
		await mockApi.updatePoint('p2', { occupancy: 10 }, point.version);
		await expect(
			mockApi.updatePoint('p2', { occupancy: 99 }, point.version)
		).rejects.toMatchObject({ code: 'conflict' });

		const first = await mockApi.listPoints('operator');
		const again = await mockApi.listPoints('operator', { etag: first.etag });
		expect(again.notModified).toBe(true);
	});

	it('menambah evakuasi dari dua petugas, idempoten, dengan waktu server', async () => {
		await login('petugas satu');
		const event = { id: 'e1', locationId: 'desa-x', delta: 5, capturedAt: '2020-01-01T00:00:00Z' };
		const desa = (await mockApi.listPoints('petugas')).items.find((p) => p.type === 'desa')!;
		const first = await mockApi.addEvacuationEvent({ ...event, locationId: desa.id });
		await mockApi.addEvacuationEvent({ ...event, locationId: desa.id });
		await mockApi.setLocationStatus(desa.id, 'sedang_dievakuasi', event.capturedAt);
		await login('petugas dua');
		await mockApi.addEvacuationEvent({ ...event, id: 'e2', locationId: desa.id });
		const status = await mockApi.setLocationStatus(desa.id, 'sudah_kosong', event.capturedAt);

		// Tanpa penugasan, petugas tidak memuat catatan lokasi itu.
		expect((await mockApi.listEvacuationEvents()).items).toEqual([]);
		await login('operator uji');
		const events = (await mockApi.listEvacuationEvents()).items;
		expect(events.map((e) => e.delta)).toEqual([5, 5]);
		expect(first.serverAt! > event.capturedAt).toBe(true);
		expect(status.conflict).toBe(true);
	});

	it('laporan warga idempoten dan diterima setelah disetujui', async () => {
		const report = {
			localId: 'r1',
			hambatanKind: 'lahar_melintas' as const,
			lat: -8.2,
			lng: 113.0,
			capturedAt: new Date().toISOString()
		};
		expect((await mockApi.submitCitizenReport(report)).state).toBe('terkirim');
		expect((await mockApi.submitCitizenReport(report)).state).toBe('terkirim');
		await login('operator uji');
		await mockApi.verifyPoint('r1', 'approve', { ifVersion: 1 });
		const [receipt] = await mockApi.listMyReports(['r1']);
		expect(receipt.state).toBe('diterima');
		expect(receipt.expiresAt).toBeTruthy();
	});
});
