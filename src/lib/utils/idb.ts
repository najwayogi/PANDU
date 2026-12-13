/** Pembungkus kecil IndexedDB (object store dengan kunci `id`). */
const DB = 'pandu';
/** `antrean`: aksi tulis petugas. `laporan`: laporan hambatan warga. */
const STORES = ['antrean', 'laporan'] as const;
type StoreName = (typeof STORES)[number];

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB, 2);
		request.onupgradeneeded = () => {
			const db = request.result;
			for (const name of STORES) {
				if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

async function run<T>(
	name: StoreName,
	mode: IDBTransactionMode,
	action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const transaction = db.transaction(name, mode);
			const request = action(transaction.objectStore(name));
			// Tunggu transaksi selesai agar data benar-benar tersimpan.
			transaction.oncomplete = () => resolve(request.result);
			transaction.onerror = transaction.onabort = () => reject(transaction.error);
		});
	} finally {
		db.close();
	}
}

export const idbAll = <T>(name: StoreName = 'antrean') =>
	run<T[]>(name, 'readonly', (store) => store.getAll());
export const idbPut = (value: { id: string }, name: StoreName = 'antrean') =>
	run(name, 'readwrite', (store) => store.put(value));
export const idbDelete = (id: string, name: StoreName = 'antrean') =>
	run(name, 'readwrite', (store) => store.delete(id));
