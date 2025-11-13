<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	export let data: PageData;

	function formatDate(dateString: string) {
		return new Date(dateString).toLocaleString();
	}
</script>

<div class="container">
	<header>
		<h1>Archive</h1>
		<button on:click={() => goto('/dashboard')}>← Back to Dashboard</button>
	</header>

	{#if data.prescriptions.length === 0}
		<div class="empty">
			<p>No archived prescriptions yet.</p>
			<button on:click={() => goto('/dashboard')}>Go to Dashboard</button>
		</div>
	{:else}
		<div class="prescriptions">
			{#each data.prescriptions as prescription}
				<div class="prescription-card">
					<div class="card-header">
						<div>
							<h3>{prescription.written_description}</h3>
							<p class="details">
								Qty: {prescription.quantity} | Days Supply: {prescription.days_supply}
							</p>
							{#if prescription.reviewed_at}
								<p class="date">Reviewed: {formatDate(prescription.reviewed_at)}</p>
							{/if}
						</div>
						<div class="decision-badge">
							{prescription.decision || 'N/A'}
						</div>
					</div>

					<div class="card-body">
						<div class="ndc-row">
							<div>
								<span class="label">Provided NDC:</span>
								<span class="value">{prescription.provided_ndc || 'N/A'}</span>
							</div>
							<div>
								<span class="label">Selected NDC:</span>
								<span class="value">{prescription.selected_ndc || 'N/A'}</span>
							</div>
						</div>

						{#if prescription.notes}
							<div class="notes">
								<strong>Notes:</strong>
								{prescription.notes}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.container {
		max-width: 1200px;
		margin: 2rem auto;
		padding: 2rem;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 2rem;
	}

	h1 {
		margin: 0;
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

	button:hover {
		background: #0052a3;
	}

	.empty {
		text-align: center;
		padding: 4rem 2rem;
		background: white;
		border-radius: 8px;
		border: 1px solid #ddd;
	}

	.prescriptions {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.prescription-card {
		background: white;
		border: 1px solid #ddd;
		border-radius: 8px;
		overflow: hidden;
	}

	.card-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 1.5rem;
		background: #f5f5f5;
		border-bottom: 1px solid #ddd;
	}

	.card-header h3 {
		margin: 0 0 0.5rem 0;
		color: #333;
	}

	.details {
		margin: 0 0 0.25rem 0;
		color: #666;
		font-size: 0.9rem;
	}

	.date {
		margin: 0;
		color: #999;
		font-size: 0.85rem;
	}

	.decision-badge {
		padding: 0.5rem 1rem;
		border-radius: 4px;
		background: #4caf50;
		color: white;
		font-weight: 500;
		font-size: 0.875rem;
		text-transform: uppercase;
	}

	.card-body {
		padding: 1.5rem;
	}

	.ndc-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.ndc-row .label {
		display: block;
		font-size: 0.875rem;
		color: #666;
		margin-bottom: 0.25rem;
	}

	.ndc-row .value {
		display: block;
		font-size: 1.1rem;
		font-weight: 600;
		color: #333;
		font-family: 'Courier New', monospace;
	}

	.notes {
		padding: 1rem;
		background: #f9f9f9;
		border-radius: 4px;
		color: #555;
	}
</style>
