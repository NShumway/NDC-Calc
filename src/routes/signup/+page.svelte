<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	export let form: ActionData;
</script>

<div class="container">
	<h1>Sign Up</h1>

	<form method="POST" use:enhance>
		{#if form?.error}
			<div class="error">{form.error}</div>
		{/if}

		<label>
			Name
			<input type="text" name="name" required />
		</label>

		<label>
			Email
			<input type="email" name="email" required />
		</label>

		<label>
			Password
			<input type="password" name="password" required minlength="8" />
		</label>

		<label>
			Confirm Password
			<input type="password" name="confirmPassword" required minlength="8" />
		</label>

		<button type="submit">Sign Up</button>
	</form>

	<p>
		Already have an account? <a href="/login">Log in</a>
	</p>
</div>

<style>
	.container {
		max-width: 400px;
		margin: 2rem auto;
		padding: 2rem;
	}

	label {
		display: block;
		margin-bottom: 1rem;
	}

	input {
		display: block;
		width: 100%;
		padding: 0.5rem;
		margin-top: 0.25rem;
		box-sizing: border-box;
	}

	button {
		width: 100%;
		padding: 0.75rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
	}

	button:hover {
		background: #0052a3;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 4px;
		margin-bottom: 1rem;
	}

	p {
		text-align: center;
		margin-top: 1rem;
	}

	a {
		color: #0066cc;
	}
</style>
