<!-- Lapis cadangan: buka aplikasi SMS dengan isi laporan. Pengguna sendiri yang mengirim. -->
<script lang="ts">
	import { config } from '#lib/api/config.ts';
	import { smsLink } from '#lib/utils/lapor.ts';
	import { formatSmsReport, type SmsReport } from '#lib/utils/sms.ts';
	import MessageSquare from '~icons/lucide/message-square';

	/** `null` = isian belum lengkap. */
	let { report }: { report: SmsReport | null } = $props();

	const link = $derived(
		report ? smsLink(config.smsReportNumber, formatSmsReport(report), navigator.userAgent) : ''
	);
	const numberMissing = !smsLink(config.smsReportNumber, 'x', '');
</script>

{#if link}
	<a class="btn btn-secondary btn-block" href={link}>
		<MessageSquare width="20" height="20" aria-hidden="true" />
		Kirim lewat SMS
	</a>
{:else}
	<button type="button" class="btn btn-secondary btn-block" disabled>
		<MessageSquare width="20" height="20" aria-hidden="true" />
		Kirim lewat SMS{numberMissing ? ': [nomor belum diisi]' : ''}
	</button>
{/if}
<p class="muted">SMS dapat dikenai biaya operator.</p>
