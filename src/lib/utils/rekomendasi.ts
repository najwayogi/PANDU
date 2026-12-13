/**
 * Memecah rekomendasi bernomor ("1. …\n2. …") menjadi langkah. Isinya tidak diubah.
 * Teks tanpa nomor menjadi satu langkah.
 */
export function splitSteps(text: string): { lead: string; steps: string[] } {
	const [lead, ...parts] = text.split(/(?:^|\n)[ \t]*\d{1,2}[.)]\s+/);
	const steps = parts.map((part) => part.trim()).filter(Boolean);
	if (!steps.length) return { lead: '', steps: [text.trim()] };
	// Judul "Rekomendasi" dari MAGMA sudah ada di kartu.
	return { lead: lead.trim().replace(/^rekomendasi\s*:?$/i, ''), steps };
}
