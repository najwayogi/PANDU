<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { isMock } from '#lib/api/client.ts';
	import { ApiError } from '#lib/api/types.ts';
	import IconBox from '#lib/components/IconBox.svelte';
	import { session } from '#lib/stores/session.svelte.ts';
	import Lock from '~icons/lucide/lock';

	let username = $state('');
	let password = $state('');
	let usernameError = $state('');
	let passwordError = $state('');
	let formError = $state('');
	let pendingApproval = $state(false);
	let loading = $state(false);
	let usernameInput: HTMLInputElement;
	let passwordInput: HTMLInputElement;

	const expired = $derived(page.url.searchParams.get('sesi') === 'habis');

	onMount(() => {
		if (session.isValid()) void goto('/petugas/peta', { replace: true });
	});

	// Saat guard mengalihkan lewat tombol Kembali, alamat masih menunjuk halaman petugas.
	afterNavigate(() => {
		if (!session.current && location.pathname !== '/petugas/login') {
			void goto('/petugas/login', { replace: true });
		}
	});

	function validate(): boolean {
		const name = username.trim();
		usernameError = !name
			? 'Nama pengguna wajib diisi.'
			: /^[A-Za-z0-9._-]{3,32}$/.test(name)
				? ''
				: 'Gunakan 3–32 huruf, angka, titik, garis bawah, atau tanda hubung.';
		passwordError = !password
			? 'Kata sandi wajib diisi.'
			: password.length < 8 || password.length > 128
				? 'Kata sandi harus 8–128 karakter.'
				: '';
		if (usernameError) usernameInput.focus();
		else if (passwordError) passwordInput.focus();
		return !usernameError && !passwordError;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		formError = '';
		pendingApproval = false;
		if (loading || !validate()) return;

		loading = true;
		try {
			await session.signIn(username.trim(), password);
			password = '';
			await goto('/petugas/peta', { replace: true });
		} catch (error) {
			if (error instanceof ApiError && error.code === 'pending-approval') pendingApproval = true;
			else formError = error instanceof ApiError ? error.message : 'Gagal masuk. Coba lagi.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Masuk petugas — PANDU</title>
</svelte:head>

<main>
	<div class="intro">
		<IconBox icon={Lock} size="lg" />
		<h1>Masuk petugas</h1>
		<p class="muted">Khusus petugas evakuasi. Warga tidak perlu masuk.</p>
	</div>

	{#if expired}
		<p class="notice" role="alert"><strong>Sesi habis.</strong> Silakan masuk lagi.</p>
	{/if}
	{#if pendingApproval}
		<p class="notice" role="alert">
			<strong>Akun menunggu persetujuan.</strong> Hubungi koordinator Anda, lalu coba lagi.
		</p>
	{/if}
	{#if formError}
		<p class="notice" role="alert"><strong>Gagal masuk.</strong> {formError}</p>
	{/if}

	<form class="card" onsubmit={submit} novalidate>
		<label for="username">Nama pengguna</label>
		<input
			id="username"
			bind:this={usernameInput}
			bind:value={username}
			autocomplete="username"
			autocapitalize="none"
			spellcheck="false"
			maxlength="32"
			aria-invalid={!!usernameError}
			aria-describedby={usernameError ? 'username-error' : undefined}
		/>
		{#if usernameError}<p class="field-error" id="username-error">{usernameError}</p>{/if}

		<label for="password">Kata sandi</label>
		<input
			id="password"
			type="password"
			bind:this={passwordInput}
			bind:value={password}
			autocomplete="current-password"
			maxlength="128"
			aria-invalid={!!passwordError}
			aria-describedby={passwordError ? 'password-error' : undefined}
		/>
		{#if passwordError}<p class="field-error" id="password-error">{passwordError}</p>{/if}

		<button type="submit" class="btn btn-block" disabled={loading}>
			{loading ? 'Memeriksa…' : 'Masuk'}
		</button>
	</form>

	<a class="btn btn-secondary btn-block" href="/beranda">Kembali ke Beranda</a>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
		max-width: calc(var(--column) + 32px);
		margin: 0 auto;
		padding: 24px 16px calc(24px + env(safe-area-inset-bottom));
	}
	.intro {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		text-align: center;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	label {
		font-weight: 700;
	}
	input {
		width: 100%;
	}
	input[aria-invalid='true'] {
		border: 2px solid var(--text);
	}
	.field-error {
		font-size: 0.875rem;
		font-weight: 700;
	}
	button {
		margin-top: 10px;
	}
	.notice {
		padding: 12px 14px;
		border: 2px solid var(--text);
		border-radius: var(--radius-inner);
	}
</style>
