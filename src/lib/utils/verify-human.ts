/**
 * Titik colok verifikasi manusia, dipanggil tepat sebelum laporan dikirim.
 * Bawaan: tidak memberi bukti apa pun.
 * TODO(backend): pasang tantangan open source (mis. proof-of-work) lewat `setHumanVerifier`,
 * catat lisensinya di README, dan periksa buktinya di server.
 */
export type HumanVerifier = () => Promise<string | undefined>;

let verifier: HumanVerifier = async () => undefined;

export const setHumanVerifier = (next: HumanVerifier) => {
	verifier = next;
};
export const verifyHuman: HumanVerifier = () => verifier();
