<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import type { PageData } from './$types';

	export let data: PageData;

	let loading = false;
	let clearing = false;
	let error = '';

	async function loadDemoData() {
		loading = true;
		error = '';
		try {
			const response = await fetch('/api/demo/load', {
				method: 'POST',
			});

			const result = await response.json();

			if (result.error) {
				error = result.error;
			} else {
				// Reload page data to show updated counts
				await invalidateAll();
			}
		} catch (e) {
			error = 'Failed to load demo data';
			console.error(e);
		} finally {
			loading = false;
		}
	}

	async function clearAllData() {
		if (!confirm('Are you sure you want to delete all prescriptions? This cannot be undone.')) {
			return;
		}

		clearing = true;
		error = '';
		try {
			const response = await fetch('/api/prescriptions/clear', {
				method: 'POST',
			});

			const result = await response.json();

			if (result.error) {
				error = result.error;
			} else {
				// Reload page data to show updated counts
				await invalidateAll();
			}
		} catch (e) {
			error = 'Failed to clear prescriptions';
			console.error(e);
		} finally {
			clearing = false;
		}
	}

	function goToQueue() {
		goto('/queue');
	}

	function goToArchive() {
		goto('/archive');
	}
</script>

<div class="container">
	<header>
		<h1>Dashboard</h1>
		<p>Welcome, {data.user.name}!</p>
	</header>

	{#if error}
		<div class="error">{error}</div>
	{/if}

	<div class="content">
		<div class="card">
			<h2>Prescription Queue</h2>
			<div class="stat-line">
				<span class="stat-label">Needs Review:</span>
				<span class="stat-value">{data.stats.pending}</span>
			</div>
			<div class="stat-line">
				<span class="stat-label">Auto-Approved:</span>
				<span class="stat-value">{data.stats.autoApproved}</span>
			</div>

			<div class="button-group">
				{#if data.stats.pending + data.stats.autoApproved === 0}
					<button on:click={loadDemoData} disabled={loading}>
						{loading ? 'Loading...' : 'Load Demo Data'}
					</button>
				{:else}
					<button on:click={goToQueue} class="primary"> Review Queue </button>
					<button on:click={clearAllData} disabled={clearing} class="danger">
						{clearing ? 'Clearing...' : 'Clear All Data'}
					</button>
				{/if}
			</div>
		</div>

		<div class="card">
			<h2>Archive</h2>
			<div class="stat-line">
				<span class="stat-label">Archived Prescriptions:</span>
				<span class="stat-value">{data.stats.archived}</span>
			</div>

			{#if data.stats.archived > 0}
				<button on:click={goToArchive}>View Archive</button>
			{:else}
				<p class="note">No archived prescriptions yet.</p>
			{/if}
		</div>
	</div>

	<form method="POST" action="/api/auth/logout">
		<button type="submit" class="logout">Log Out</button>
	</form>
</div>

<style>
	.container {
		max-width: 1200px;
		margin: 2rem auto;
		padding: 2rem;
	}

	header {
		margin-bottom: 2rem;
	}

	header p {
		color: #666;
		font-size: 1.1rem;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 1rem;
		border-radius: 4px;
		margin-bottom: 1rem;
	}

	.content {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 2rem;
		margin-bottom: 2rem;
	}

	.card {
		border: 1px solid #ddd;
		border-radius: 8px;
		padding: 1.5rem;
		background: white;
	}

	.card h2 {
		margin-top: 0;
		margin-bottom: 1rem;
		font-size: 1.25rem;
	}

	.stat-line {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5rem 0;
		border-bottom: 1px solid #eee;
	}

	.stat-line:last-of-type {
		border-bottom: none;
		margin-bottom: 1rem;
	}

	.stat-label {
		font-weight: 500;
		color: #333;
	}

	.stat-value {
		font-size: 1.5rem;
		font-weight: 600;
		color: #0066cc;
	}

	button {
		padding: 0.75rem 1.5rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 1rem;
		margin-top: 1rem;
		width: 100%;
	}

	button:disabled {
		background: #ccc;
		cursor: not-allowed;
	}

	button:hover:not(:disabled) {
		background: #0052a3;
	}

	button.primary {
		background: #00b894;
	}

	button.primary:hover {
		background: #00a885;
	}

	button.danger {
		background: #ff6b6b;
	}

	button.danger:hover:not(:disabled) {
		background: #ee5a52;
	}

	.button-group {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	.button-group button {
		margin-top: 0;
	}

	.logout {
		background: #d32f2f;
		margin-top: 2rem;
		width: auto;
		display: block;
	}

	.logout:hover {
		background: #b71c1c;
	}

	.note {
		font-size: 0.875rem;
		color: #666;
		margin-top: 0.5rem;
		font-style: italic;
	}
</style>
