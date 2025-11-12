<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	export let data: PageData;

	function getSeverityColor(severity: string) {
		switch (severity) {
			case 'valid': return '#4caf50';
			case 'warning': return '#ff9800';
			case 'critical': return '#f44336';
			default: return '#9e9e9e';
		}
	}

	function getMatchTypeLabel(matchType: string) {
		switch (matchType) {
			case 'perfect': return 'Perfect Match';
			case 'near_match': return 'Near Match';
			case 'partial_match': return 'Partial Match';
			case 'mismatch': return 'Mismatch';
			case 'invalid_ndc': return 'Invalid NDC';
			default: return matchType;
		}
	}
</script>

<div class="container">
	<header>
		<h1>Prescription Queue</h1>
		<button on:click={() => goto('/dashboard')}>← Back to Dashboard</button>
	</header>

	{#if data.prescriptions.length === 0}
		<div class="empty">
			<p>No prescriptions in queue.</p>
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
								Qty: {prescription.quantity} | Sig: {prescription.sig} | Days Supply: {prescription.days_supply}
							</p>
						</div>
						<div
							class="status-badge"
							style="background-color: {getSeverityColor(prescription.severity)};"
						>
							{prescription.status}
						</div>
					</div>

					<div class="card-body">
						<div class="section">
							<h4>Match Type:</h4>
							<p class="match-type">{getMatchTypeLabel(prescription.match_type)}</p>
						</div>

						<div class="ndc-comparison">
							<div class="ndc-item">
								<span class="label">Provided NDC:</span>
								<span class="value">{prescription.provided_ndc || 'N/A'}</span>
							</div>
							<div class="ndc-item">
								<span class="label">Calculated NDC:</span>
								<span class="value">{prescription.calculated_ndc || 'N/A'}</span>
							</div>
						</div>

						{#if prescription.provided_details}
							<div class="section">
								<h4>Provided Drug Details:</h4>
								<p><strong>Generic Name:</strong> {prescription.provided_details.genericName}</p>
								{#if prescription.provided_details.brandName}
									<p><strong>Brand Name:</strong> {prescription.provided_details.brandName}</p>
								{/if}
								<p><strong>Dosage Form:</strong> {prescription.provided_details.dosageForm}</p>
								<p><strong>Manufacturer:</strong> {prescription.provided_details.labelerName}</p>
							</div>
						{/if}

						{#if prescription.comparison_notes && prescription.comparison_notes.length > 0}
							<div class="section notes">
								<h4>Analysis:</h4>
								<ul>
									{#each prescription.comparison_notes as note}
										<li>{note}</li>
									{/each}
								</ul>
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
		margin: 0;
		color: #666;
		font-size: 0.9rem;
	}

	.status-badge {
		padding: 0.5rem 1rem;
		border-radius: 4px;
		color: white;
		font-weight: 500;
		font-size: 0.875rem;
		text-transform: uppercase;
	}

	.card-body {
		padding: 1.5rem;
	}

	.section {
		margin-bottom: 1.5rem;
	}

	.section:last-child {
		margin-bottom: 0;
	}

	.section h4 {
		margin: 0 0 0.5rem 0;
		color: #333;
		font-size: 1rem;
	}

	.section p {
		margin: 0.25rem 0;
		color: #666;
	}

	.match-type {
		font-size: 1.1rem;
		font-weight: 600;
		color: #0066cc;
	}

	.ndc-comparison {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-bottom: 1.5rem;
		padding: 1rem;
		background: #f9f9f9;
		border-radius: 4px;
	}

	.ndc-item {
		display: flex;
		flex-direction: column;
	}

	.ndc-item .label {
		font-size: 0.875rem;
		color: #666;
		margin-bottom: 0.25rem;
	}

	.ndc-item .value {
		font-size: 1.1rem;
		font-weight: 600;
		color: #333;
		font-family: 'Courier New', monospace;
	}

	.notes ul {
		margin: 0.5rem 0 0 0;
		padding-left: 1.5rem;
	}

	.notes li {
		margin: 0.5rem 0;
		color: #555;
	}
</style>
