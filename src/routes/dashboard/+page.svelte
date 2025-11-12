<script lang="ts">
	import type { PageData } from './$types';

	export let data: PageData;
</script>

<div class="container">
	<header>
		<h1>Dashboard</h1>
		<p>Welcome, {data.user.name}!</p>
	</header>

	<div class="content">
		<div class="card">
			<h2>Prescription Queue</h2>
			<p>No prescriptions loaded yet.</p>
			<button disabled>Load Demo Data</button>
			<p class="note">Demo data will be available in Phase 1</p>
		</div>

		<div class="card">
			<h2>Archive</h2>
			<p>No archived prescriptions yet.</p>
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

	.content {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 2rem;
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

	button {
		padding: 0.75rem 1.5rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 1rem;
	}

	button:disabled {
		background: #ccc;
		cursor: not-allowed;
	}

	button:hover:not(:disabled) {
		background: #0052a3;
	}

	.logout {
		background: #d32f2f;
		margin-top: 2rem;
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
