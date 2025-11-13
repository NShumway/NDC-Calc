<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import type { PageData } from './$types';

	export let data: PageData;

	let archiving: Set<string> = new Set();
	let severityFilter: string = 'all';

	$: filteredPrescriptions = data.prescriptions.filter((prescription) => {
		if (severityFilter === 'all') return true;
		return prescription.severity === severityFilter;
	});

	function getSeverityColor(severity: string) {
		switch (severity) {
			case 'valid':
				return '#4caf50';
			case 'warning':
				return '#ff9800';
			case 'critical':
				return '#f44336';
			default:
				return '#9e9e9e';
		}
	}

	function getMatchTypeLabel(matchType: string) {
		switch (matchType) {
			case 'perfect':
				return 'Perfect Match ✓';
			case 'near_match':
				return 'Near Match';
			case 'partial_match':
				return 'Partial Match';
			case 'mismatch':
				return 'MISMATCH ✗';
			case 'invalid_ndc':
				return 'Invalid NDC';
			default:
				return matchType;
		}
	}

	async function archivePrescription(id: string) {
		archiving.add(id);
		archiving = archiving; // Trigger reactivity

		try {
			const response = await fetch(`/api/prescriptions/${id}/archive`, {
				method: 'POST',
			});

			if (response.ok) {
				await invalidateAll();
			} else {
				console.error('Failed to archive prescription');
			}
		} catch (error) {
			console.error('Error archiving prescription:', error);
		} finally {
			archiving.delete(id);
			archiving = archiving;
		}
	}
</script>

<div class="container">
	<header>
		<div class="header-left">
			<h1>Prescription Queue</h1>
			<div class="filter-group">
				<label for="severity-filter">Filter by Severity:</label>
				<select id="severity-filter" bind:value={severityFilter}>
					<option value="all">All ({data.prescriptions.length})</option>
					<option value="critical"
						>Critical ({data.prescriptions.filter((p) => p.severity === 'critical').length})</option
					>
					<option value="warning"
						>Warning ({data.prescriptions.filter((p) => p.severity === 'warning').length})</option
					>
					<option value="valid"
						>Valid ({data.prescriptions.filter((p) => p.severity === 'valid').length})</option
					>
				</select>
			</div>
		</div>
		<button on:click={() => goto('/dashboard')}>← Back to Dashboard</button>
	</header>

	{#if data.prescriptions.length === 0}
		<div class="empty">
			<p>No prescriptions in queue.</p>
			<button on:click={() => goto('/dashboard')}>Go to Dashboard</button>
		</div>
	{:else}
		<div class="prescriptions">
			{#each filteredPrescriptions as prescription}
				<div class="prescription-card">
					<!-- Header with match status -->
					<div
						class="card-header"
						style="background-color: {getSeverityColor(prescription.severity)};"
					>
						<div class="match-status">
							<strong>{getMatchTypeLabel(prescription.match_type)}</strong>
							<span class="severity">{prescription.severity.toUpperCase()}</span>
							{#if prescription.provided_details?.deaSchedule}
								<span class="controlled-badge"
									>⚠️ CONTROLLED ({prescription.provided_details.deaSchedule})</span
								>
							{/if}
						</div>
						<div class="status-badge">{prescription.status}</div>
					</div>

					<!-- Prescription Details Table -->
					<div class="prescription-table">
						<div class="table-row">
							<div class="table-label">NCPDP SCRIPT Prescription:</div>
							<div class="table-value">"{prescription.written_description}"</div>
						</div>
						<div class="table-row">
							<div class="table-label">NDC Lookup: {prescription.provided_ndc || 'N/A'}</div>
							<div class="table-value">
								{#if prescription.provided_details}
									{prescription.provided_details.genericName}
									{prescription.provided_details.dosageForm}
								{:else}
									<span class="no-data">Not found in FDA database</span>
								{/if}
							</div>
						</div>
						<div class="table-row">
							<div class="table-label">Quantity:</div>
							<div class="table-value">{prescription.quantity} {prescription.quantity_unit}</div>
						</div>
						<div class="table-row">
							<div class="table-label">Days Supply:</div>
							<div class="table-value">{prescription.days_supply} days</div>
						</div>
						<div class="table-row">
							<div class="table-label">Refills Authorized:</div>
							<div class="table-value">
								{#if prescription.refills_authorized !== null && prescription.refills_authorized !== undefined}
									{prescription.refills_authorized}
								{:else}
									<span class="missing-critical">❌ MISSING (CRITICAL)</span>
								{/if}
							</div>
						</div>
						<div class="table-row">
							<div class="table-label">Written Date:</div>
							<div class="table-value">
								{#if prescription.written_date}
									{new Date(prescription.written_date).toLocaleDateString('en-US', {
										year: 'numeric',
										month: 'short',
										day: 'numeric',
									})}
								{:else}
									<span class="missing-critical">❌ MISSING (CRITICAL)</span>
								{/if}
							</div>
						</div>
						<div class="table-row">
							<div class="table-label">Substitutions Allowed:</div>
							<div class="table-value">{prescription.substitutions_allowed ? 'Yes' : 'No'}</div>
						</div>
						<div class="table-row">
							<div class="table-label">Directions (SIG):</div>
							<div class="table-value">"{prescription.sig}"</div>
						</div>
					</div>

					<!-- Comparison Notes -->
					{#if prescription.comparison_notes && prescription.comparison_notes.length > 0}
						<div class="notes-section">
							<h4>Comparison Notes:</h4>
							<ul>
								{#each prescription.comparison_notes as note}
									<li>{note}</li>
								{/each}
							</ul>
						</div>
					{/if}

					<!-- Actions -->
					<div class="actions">
						<button
							on:click={() => archivePrescription(prescription.id)}
							disabled={archiving.has(prescription.id)}
							class="archive-btn"
						>
							{archiving.has(prescription.id) ? 'Archiving...' : 'Archive'}
						</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.container {
		max-width: 1400px;
		margin: 0 auto;
		padding: 2rem;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: 2rem;
	}

	.header-left {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	h1 {
		font-size: 2rem;
		color: #333;
		margin: 0;
	}

	.filter-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.filter-group label {
		font-weight: 500;
		color: #666;
		font-size: 0.9rem;
	}

	.filter-group select {
		padding: 0.5rem;
		border: 1px solid #ddd;
		border-radius: 4px;
		background: white;
		font-size: 0.9rem;
		cursor: pointer;
	}

	button {
		padding: 0.75rem 1.5rem;
		background-color: #2196f3;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 1rem;
	}

	button:hover {
		background-color: #1976d2;
	}

	.empty {
		text-align: center;
		padding: 3rem;
		background: white;
		border-radius: 8px;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
	}

	.prescriptions {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.prescription-card {
		background: white;
		border-radius: 8px;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
		overflow: hidden;
	}

	.card-header {
		padding: 1rem 1.5rem;
		display: flex;
		justify-content: space-between;
		align-items: center;
		color: white;
	}

	.match-status {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.match-status strong {
		font-size: 1.1rem;
	}

	.severity {
		font-size: 0.8rem;
		opacity: 0.9;
	}

	.controlled-badge {
		background: #ff5722;
		color: white;
		padding: 0.25rem 0.75rem;
		border-radius: 4px;
		font-weight: 700;
		font-size: 0.75rem;
		text-transform: uppercase;
		margin-top: 0.25rem;
		display: inline-block;
		border: 2px solid rgba(255, 255, 255, 0.5);
	}

	.status-badge {
		background: rgba(255, 255, 255, 0.2);
		padding: 0.5rem 1rem;
		border-radius: 4px;
		font-weight: 500;
		text-transform: uppercase;
		font-size: 0.85rem;
	}

	.prescription-table {
		padding: 0;
		border-bottom: 1px solid #e0e0e0;
	}

	.table-row {
		display: grid;
		grid-template-columns: 280px 1fr;
		border-bottom: 1px solid #eee;
		min-height: 50px;
	}

	.table-row:last-child {
		border-bottom: none;
	}

	.table-label {
		font-weight: 600;
		color: #555;
		padding: 1rem 1.5rem;
		background-color: #f8f9fa;
		border-right: 1px solid #dee2e6;
		display: flex;
		align-items: center;
	}

	.table-value {
		padding: 1rem 1.5rem;
		background-color: white;
		display: flex;
		align-items: center;
		color: #333;
	}

	.no-data {
		color: #999;
		font-style: italic;
	}

	.missing-critical {
		color: #f44336;
		font-weight: 600;
	}

	.notes-section {
		padding: 1rem 1.5rem;
		background: #f5f5f5;
	}

	.notes-section h4 {
		margin-bottom: 0.5rem;
		color: #666;
		font-size: 0.9rem;
		text-transform: uppercase;
	}

	.notes-section ul {
		margin: 0;
		padding-left: 1.5rem;
	}

	.notes-section li {
		color: #555;
		font-size: 0.9rem;
		margin-bottom: 0.25rem;
	}

	.actions {
		padding: 1rem 1.5rem;
		border-top: 1px solid #e0e0e0;
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}

	.archive-btn {
		padding: 0.5rem 1rem;
		background: #607d8b;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
		font-size: 0.9rem;
	}

	.archive-btn:hover:not(:disabled) {
		background: #546e7a;
	}

	.archive-btn:disabled {
		background: #ccc;
		cursor: not-allowed;
	}
</style>
