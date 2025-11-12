<div class="container">
	<h1>NDC Validation & Quantity Calculator</h1>
	<p class="subtitle">Pharmacy prescription validation tool</p>

	<div class="actions">
		<a href="/login" class="button primary">Log In</a>
		<a href="/signup" class="button secondary">Sign Up</a>
	</div>

	<div class="info">
		<h2>What This Tool Does</h2>
		<ul>
			<li>Validates NDC codes from e-prescriptions</li>
			<li>Identifies mismatches and obsolete NDCs</li>
			<li>Handles controlled substances and compounds</li>
			<li>Maintains complete audit trail</li>
		</ul>
	</div>
</div>

<style>
	.container {
		max-width: 800px;
		margin: 4rem auto;
		padding: 2rem;
		text-align: center;
	}

	h1 {
		font-size: 2.5rem;
		margin-bottom: 0.5rem;
	}

	.subtitle {
		font-size: 1.25rem;
		color: #666;
		margin-bottom: 2rem;
	}

	.actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
		margin-bottom: 3rem;
	}

	.button {
		padding: 0.75rem 2rem;
		border-radius: 4px;
		text-decoration: none;
		font-weight: 500;
		font-size: 1rem;
	}

	.button.primary {
		background: #0066cc;
		color: white;
	}

	.button.primary:hover {
		background: #0052a3;
	}

	.button.secondary {
		background: white;
		color: #0066cc;
		border: 2px solid #0066cc;
	}

	.button.secondary:hover {
		background: #f0f0f0;
	}

	.info {
		text-align: left;
		margin-top: 3rem;
		padding: 2rem;
		background: #f5f5f5;
		border-radius: 8px;
	}

	.info h2 {
		margin-top: 0;
	}

	.info ul {
		list-style-position: inside;
	}

	.info li {
		margin: 0.5rem 0;
	}
</style>
