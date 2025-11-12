# Phase 4: Batch Processing & Quantity Calculator

## Overview

This phase optimizes for processing multiple prescriptions efficiently and adds quantity calculation based on SIG (prescribing instructions) and package sizes. Demo data expands to full 100 prescriptions.

## Goals

✅ Expand demo data to 100 prescriptions with comprehensive coverage
✅ Batch summary view with statistics
✅ Filter prescriptions by severity (all, critical, warning, valid)
✅ Navigate efficiently between prescriptions in batch
✅ Quantity calculator (parse SIG, calculate total needed)
✅ Package size calculation (how many packages to dispense)
✅ Performance optimization for batch processing
✅ Loading states and UX improvements

---

## Prerequisites

- Phases 0, 1, 2, and 3 complete
- 60 prescriptions in demo data
- All validation logic working (standard, DAW, refills, controlled, compounds)

---

## Demo Data Completion

Add final 40 prescriptions to reach 100 total. Mix of all categories ensuring full coverage.

**File: `src/lib/data/demo-phase4.json`**

```json
{
  "prescriptions": [
    {
      "writtenDescription": "Amoxicillin 500mg capsule",
      "quantity": 21,
      "sig": "Take 1 capsule three times daily",
      "daysSupply": 7,
      "providedNDC": "00093-4157-73",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0
    },
    {
      "writtenDescription": "Azithromycin 250mg tablet",
      "quantity": 6,
      "sig": "Take 2 tablets on day 1, then 1 tablet daily for 4 days",
      "daysSupply": 5,
      "providedNDC": "00093-7146-56",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0
    },
    {
      "writtenDescription": "Prednisone 20mg tablet",
      "quantity": 21,
      "sig": "Take 3 tablets daily for 3 days, then taper by 1 tablet every 3 days",
      "daysSupply": 9,
      "providedNDC": "00093-0147-01",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0
    },
    {
      "writtenDescription": "Albuterol 90mcg inhaler",
      "quantity": 1,
      "sig": "Inhale 2 puffs every 4-6 hours as needed",
      "daysSupply": 30,
      "providedNDC": "00173-0682-20",
      "dawCode": "0",
      "fillNumber": "02",
      "refillsAuthorized": 11
    },
    {
      "writtenDescription": "Fluticasone 50mcg nasal spray",
      "quantity": 1,
      "sig": "Spray 2 sprays in each nostril once daily",
      "daysSupply": 30,
      "providedNDC": "00173-0453-00",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 11
    }
    // ... Add 35 more varied prescriptions to reach 100 total
    // Include mix of:
    // - Different dosage forms (tablets, capsules, liquids, inhalers, injections)
    // - Various SIG patterns (once daily, twice daily, as needed, tapers)
    // - Different package sizes
    // - Mix of all severity levels
    // - Mix of all match types
    // - Various DAW codes
    // - Different refill statuses
    // - Some controlled substances
    // - Some compounds
  ]
}
```

**Note:** For brevity, the above shows 5 examples. In implementation, add 35 more prescriptions ensuring coverage of all edge cases per the demo-data-spec.md document.

---

## Quantity Calculator

**File: `src/lib/server/utils/sig-parser.ts`**

```typescript
// Parse SIG (prescribing instructions) to extract dosing information

export interface ParsedSIG {
  quantity: number; // How many units per dose
  frequency: number; // How many times per day
  asNeeded: boolean;
  parsedText: string;
}

const FREQUENCY_PATTERNS = {
  'once daily': 1,
  'once a day': 1,
  'daily': 1,
  'qd': 1,
  '1 daily': 1,
  '1 qd': 1,
  'twice daily': 2,
  'twice a day': 2,
  'bid': 2,
  '2 daily': 2,
  'three times daily': 3,
  'three times a day': 3,
  'tid': 3,
  '3 times daily': 3,
  'four times daily': 4,
  'four times a day': 4,
  'qid': 4,
  '4 times daily': 4,
  'every 4 hours': 6,
  'every 6 hours': 4,
  'every 8 hours': 3,
  'every 12 hours': 2,
};

export function parseSIG(sig: string): ParsedSIG {
  const normalized = sig.toLowerCase().trim();

  let quantity = 1;
  let frequency = 1;
  let asNeeded = false;

  // Check if "as needed" / "prn"
  if (normalized.includes('as needed') || normalized.includes('prn')) {
    asNeeded = true;
  }

  // Extract quantity (e.g., "take 2 tablets")
  const quantityMatch = normalized.match(/take (\d+)/);
  if (quantityMatch) {
    quantity = parseInt(quantityMatch[1]);
  }

  // Extract frequency
  for (const [pattern, freq] of Object.entries(FREQUENCY_PATTERNS)) {
    if (normalized.includes(pattern)) {
      frequency = freq;
      break;
    }
  }

  return {
    quantity,
    frequency,
    asNeeded,
    parsedText: `${quantity} unit(s) ${frequency}x daily${asNeeded ? ' as needed' : ''}`,
  };
}

export function calculateQuantityNeeded(
  sig: string,
  daysSupply: number
): number {
  const parsed = parseSIG(sig);

  // If as-needed, cannot reliably calculate
  if (parsed.asNeeded) {
    return -1; // Indicates unable to calculate
  }

  return parsed.quantity * parsed.frequency * daysSupply;
}
```

**File: `src/lib/server/utils/package-calculator.ts`**

```typescript
// Calculate how many packages to dispense based on package size

export interface PackageCalculation {
  quantityNeeded: number;
  packageSize: number;
  packagesToDispense: number;
  totalUnits: number;
  waste: number;
  note?: string;
}

export function calculatePackages(
  quantityNeeded: number,
  packageSizeDescription: string
): PackageCalculation {
  // Extract package size from description
  // Examples: "100 tablets", "30 capsules", "1 inhaler", "10ml vial"
  const sizeMatch = packageSizeDescription.match(/(\d+)/);
  const packageSize = sizeMatch ? parseInt(sizeMatch[1]) : 1;

  if (quantityNeeded === -1) {
    return {
      quantityNeeded,
      packageSize,
      packagesToDispense: 1,
      totalUnits: packageSize,
      waste: 0,
      note: 'As-needed medication - actual usage may vary',
    };
  }

  // Calculate how many packages needed
  const packagesToDispense = Math.ceil(quantityNeeded / packageSize);
  const totalUnits = packagesToDispense * packageSize;
  const waste = totalUnits - quantityNeeded;

  let note;
  if (waste > packageSize * 0.5) {
    note = `Warning: Significant waste (${waste} units unused)`;
  }

  return {
    quantityNeeded,
    packageSize,
    packagesToDispense,
    totalUnits,
    waste,
    note,
  };
}
```

---

## Batch Summary View

**File: `src/routes/review/+page.svelte`** (Major update for batch view)

Replace entire file with enhanced batch interface:

```svelte
<script lang="ts">
  import { enhance } from '$app/forms';
  import { parseSIG, calculateQuantityNeeded } from '$lib/server/utils/sig-parser';
  import type { PageData } from './$types';

  export let data: PageData;

  // Batch state
  let viewMode: 'summary' | 'detail' = 'summary';
  let filterSeverity: 'all' | 'critical' | 'warning' | 'valid' = 'all';

  $: filteredPrescriptions = data.prescriptions.filter((p) => {
    if (filterSeverity === 'all') return true;
    if (filterSeverity === 'critical' && p.severity === 'critical') return true;
    if (filterSeverity === 'warning' && p.severity === 'warning') return true;
    if (filterSeverity === 'valid' && p.severity === 'valid') return true;
    return false;
  });

  $: stats = {
    total: data.prescriptions.length,
    critical: data.prescriptions.filter((p) => p.severity === 'critical').length,
    warning: data.prescriptions.filter((p) => p.severity === 'warning').length,
    valid: data.prescriptions.filter((p) => p.severity === 'valid').length,
    needsReview: data.prescriptions.filter((p) => p.status === 'needs_review').length,
    autoApproved: data.prescriptions.filter((p) => p.status === 'auto_approved').length,
  };

  // Detail view state
  let currentIndex = 0;
  $: currentPrescription = filteredPrescriptions[currentIndex];
  $: hasPrevious = currentIndex > 0;
  $: hasNext = currentIndex < filteredPrescriptions.length - 1;

  function previous() {
    if (hasPrevious) currentIndex--;
  }

  function next() {
    if (hasNext) {
      currentIndex++;
    } else {
      // Return to summary when reaching end
      viewMode = 'summary';
    }
  }

  function viewDetails(index: number) {
    currentIndex = index;
    viewMode = 'detail';
  }
</script>

{#if viewMode === 'summary'}
  <!-- BATCH SUMMARY VIEW -->
  <div class="container">
    <header>
      <h1>Batch Review</h1>
      <p>{data.prescriptions.length} prescriptions loaded</p>
    </header>

    <!-- Statistics Cards -->
    <div class="stats-grid">
      <div class="stat-card critical">
        <div class="stat-number">{stats.critical}</div>
        <div class="stat-label">Critical</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-number">{stats.warning}</div>
        <div class="stat-label">Warning</div>
      </div>
      <div class="stat-card valid">
        <div class="stat-number">{stats.valid}</div>
        <div class="stat-label">Valid</div>
      </div>
      <div class="stat-card info">
        <div class="stat-number">{stats.needsReview}</div>
        <div class="stat-label">Needs Review</div>
      </div>
      <div class="stat-card info">
        <div class="stat-number">{stats.autoApproved}</div>
        <div class="stat-label">Auto-Approved</div>
      </div>
    </div>

    <!-- Filters -->
    <div class="filters">
      <button
        class="filter-btn"
        class:active={filterSeverity === 'all'}
        on:click={() => (filterSeverity = 'all')}
      >
        All ({stats.total})
      </button>
      <button
        class="filter-btn critical"
        class:active={filterSeverity === 'critical'}
        on:click={() => (filterSeverity = 'critical')}
      >
        Critical ({stats.critical})
      </button>
      <button
        class="filter-btn warning"
        class:active={filterSeverity === 'warning'}
        on:click={() => (filterSeverity = 'warning')}
      >
        Warning ({stats.warning})
      </button>
      <button
        class="filter-btn valid"
        class:active={filterSeverity === 'valid'}
        on:click={() => (filterSeverity = 'valid')}
      >
        Valid ({stats.valid})
      </button>
    </div>

    <!-- Prescription List -->
    <div class="prescription-list">
      {#each filteredPrescriptions as prescription, index}
        <div
          class="prescription-card {prescription.severity}"
          on:click={() => viewDetails(index)}
        >
          <div class="card-header">
            <span class="severity-badge {prescription.severity}">
              {prescription.severity.toUpperCase()}
            </span>
            {#if prescription.is_controlled_substance}
              <span class="badge controlled">🔒 C-{prescription.dea_schedule}</span>
            {/if}
            {#if prescription.is_compound}
              <span class="badge compound">🟦 Compound</span>
            {/if}
          </div>

          <div class="card-body">
            <div class="drug-name">{prescription.written_description}</div>
            <div class="details">
              <span>Qty: {prescription.quantity}</span>
              <span>NDC: {prescription.provided_ndc || 'N/A'}</span>
              <span>Match: {prescription.match_type.replace('_', ' ')}</span>
            </div>
          </div>

          <div class="card-footer">
            <button class="review-btn">Review →</button>
          </div>
        </div>
      {/each}
    </div>

    <div class="actions">
      <a href="/dashboard" class="button">Back to Dashboard</a>
    </div>
  </div>
{:else}
  <!-- DETAIL VIEW (existing review UI) -->
  <!-- Include full detail view from Phase 3 here -->
  <div class="container">
    <div class="header">
      <button class="back-btn" on:click={() => (viewMode = 'summary')}>
        ← Back to Summary
      </button>
      <h1>
        Prescription {currentIndex + 1} of {filteredPrescriptions.length}
      </h1>
      <div class="severity-badge {currentPrescription.severity}">
        {currentPrescription.severity.toUpperCase()}
      </div>
    </div>

    <!-- Full prescription detail view from Phase 3 -->
    <!-- Include all sections: info, comparison, DAW, refill, controlled, compound -->

    <div class="navigation">
      <button on:click={previous} disabled={!hasPrevious} class="button">
        ← Previous
      </button>
      <button on:click={next} class="button primary">
        {hasNext ? 'Next →' : 'Back to Summary'}
      </button>
    </div>
  </div>
{/if}

<style>
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 1rem;
    margin: 2rem 0;
  }

  .stat-card {
    background: white;
    border: 2px solid #e0e0e0;
    border-radius: 8px;
    padding: 1.5rem;
    text-align: center;
  }

  .stat-card.critical {
    border-color: #c62828;
  }

  .stat-card.warning {
    border-color: #f57f17;
  }

  .stat-card.valid {
    border-color: #2e7d32;
  }

  .stat-number {
    font-size: 2.5rem;
    font-weight: 700;
  }

  .filters {
    display: flex;
    gap: 1rem;
    margin: 2rem 0;
    flex-wrap: wrap;
  }

  .filter-btn {
    padding: 0.75rem 1.5rem;
    border: 2px solid #e0e0e0;
    background: white;
    border-radius: 4px;
    cursor: pointer;
  }

  .filter-btn.active {
    background: #0066cc;
    color: white;
    border-color: #0066cc;
  }

  .filter-btn.critical.active {
    background: #c62828;
    border-color: #c62828;
  }

  .filter-btn.warning.active {
    background: #f57f17;
    border-color: #f57f17;
  }

  .filter-btn.valid.active {
    background: #2e7d32;
    border-color: #2e7d32;
  }

  .prescription-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
    gap: 1rem;
    margin: 2rem 0;
  }

  .prescription-card {
    background: white;
    border: 2px solid #e0e0e0;
    border-radius: 8px;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
  }

  .prescription-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }

  .prescription-card.critical {
    border-color: #c62828;
  }

  .prescription-card.warning {
    border-color: #f57f17;
  }

  .prescription-card.valid {
    border-color: #2e7d32;
  }

  .card-header {
    padding: 1rem;
    border-bottom: 1px solid #e0e0e0;
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .severity-badge,
  .badge {
    padding: 0.25rem 0.75rem;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: 600;
  }

  .severity-badge.critical {
    background: #ffcdd2;
    color: #c62828;
  }

  .severity-badge.warning {
    background: #fff9c4;
    color: #f57f17;
  }

  .severity-badge.valid {
    background: #c8e6c9;
    color: #2e7d32;
  }

  .badge.controlled {
    background: #fff3e0;
    color: #ff9800;
  }

  .badge.compound {
    background: #e3f2fd;
    color: #2196f3;
  }

  .card-body {
    padding: 1rem;
  }

  .drug-name {
    font-weight: 600;
    margin-bottom: 0.5rem;
  }

  .details {
    display: flex;
    gap: 1rem;
    font-size: 0.875rem;
    color: #666;
    flex-wrap: wrap;
  }

  .card-footer {
    padding: 1rem;
    border-top: 1px solid #e0e0e0;
  }

  .review-btn {
    width: 100%;
    padding: 0.75rem;
    background: #0066cc;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-weight: 500;
  }

  .review-btn:hover {
    background: #0052a3;
  }

  .back-btn {
    padding: 0.5rem 1rem;
    background: transparent;
    border: 1px solid #ddd;
    border-radius: 4px;
    cursor: pointer;
  }

  .navigation {
    display: flex;
    gap: 1rem;
    margin-top: 2rem;
    justify-content: space-between;
  }
</style>
```

---

## Performance Optimization

**File: `src/routes/api/demo/load/+server.ts`** (Add batching)

```typescript
// Process prescriptions in parallel for faster loading
async function processBatch(demos: any[], batchSize: number = 10) {
  const results = [];

  for (let i = 0; i < demos.length; i += batchSize) {
    const batch = demos.slice(i, i + batchSize);

    // Process batch in parallel
    const batchResults = await Promise.all(
      batch.map((demo) => validatePrescription({
        writtenDescription: demo.writtenDescription,
        providedNDC: demo.providedNDC,
        dawCode: demo.dawCode,
        fillNumber: demo.fillNumber,
        refillsAuthorized: demo.refillsAuthorized,
        compoundIngredients: demo.compoundIngredients,
      }))
    );

    results.push(...batchResults);
  }

  return results;
}
```

---

## Loading States

**File: `src/routes/dashboard/+page.svelte`** (Add loading indicator)

```svelte
<script>
  let loading = false;
  let loadingProgress = 0;

  async function loadDemoData() {
    loading = true;
    loadingProgress = 0;

    try {
      const response = await fetch('/api/demo/load', {
        method: 'POST',
      });

      const result = await response.json();

      if (result.success) {
        alert(`Loaded ${result.count} prescriptions!\n${result.autoApproved} auto-approved.`);
        window.location.reload();
      }
    } catch (error) {
      alert('Error loading demo data');
    } finally {
      loading = false;
    }
  }
</script>

{#if loading}
  <div class="loading-overlay">
    <div class="loading-content">
      <div class="spinner"></div>
      <p>Loading 100 demo prescriptions...</p>
      <p class="loading-note">This may take a moment as we validate NDCs via FDA APIs</p>
    </div>
  </div>
{/if}

<style>
  .loading-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .loading-content {
    background: white;
    padding: 2rem;
    border-radius: 8px;
    text-align: center;
  }

  .spinner {
    border: 4px solid #f3f3f3;
    border-top: 4px solid #0066cc;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    animation: spin 1s linear infinite;
    margin: 0 auto 1rem;
  }

  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  .loading-note {
    font-size: 0.875rem;
    color: #666;
    margin-top: 0.5rem;
  }
</style>
```

---

## Success Criteria

✅ **Phase 4 is complete when:**

1. Demo data expanded to 100 prescriptions
2. Batch summary view shows statistics by severity
3. Filter buttons work (all, critical, warning, valid)
4. Card-based list view shows all prescriptions with key info
5. Click on card opens detail view
6. Navigate between prescriptions efficiently (previous/next)
7. "Back to Summary" returns to batch view
8. Loading state displayed during demo data generation
9. Quantity calculator works (SIG parsing)
10. Package calculation logic implemented
11. Batch processing optimized (parallel validation)
12. Response time <10 seconds for 100 prescriptions

---

## Next Phase

Proceed to **Phase 5: Polish & Deploy** for:
- NDC format validator/fixer
- Personal analytics
- Error handling improvements
- Testing suite
- GCP deployment
- Documentation
