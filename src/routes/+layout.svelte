<script lang="ts">
	import { page } from '$app/stores';
</script>

<div class="app">
	{#if $page.url.pathname.startsWith('/dashboard')}
		<nav class="nav">
			<div class="nav-content">
				<a href="/dashboard" class="logo">NDC Validator</a>
				<form method="POST" action="/api/auth/logout">
					<button type="submit" class="nav-button">Log Out</button>
				</form>
			</div>
		</nav>
	{/if}

	<main>
		<slot />
	</main>
</div>

<style>
	:global(body) {
		margin: 0;
		font-family:
			-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
	}

	.app {
		min-height: 100vh;
		background: #fafafa;
	}

	.nav {
		background: white;
		border-bottom: 1px solid #e0e0e0;
		padding: 1rem 2rem;
	}

	.nav-content {
		max-width: 1200px;
		margin: 0 auto;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.logo {
		font-size: 1.25rem;
		font-weight: 600;
		color: #0066cc;
		text-decoration: none;
	}

	.nav-button {
		padding: 0.5rem 1rem;
		background: transparent;
		border: 1px solid #ddd;
		border-radius: 4px;
		cursor: pointer;
		font-size: 0.9rem;
	}

	.nav-button:hover {
		background: #f0f0f0;
	}

	main {
		min-height: calc(100vh - 60px);
	}
</style>
