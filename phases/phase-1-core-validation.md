# Phase 1: Core Validation - Standard Prescriptions

## Overview

This phase implements the core prescription validation engine. By the end of this phase, users can load demo prescriptions, validate NDCs against FDA databases, review mismatches, make decisions (approve/reject), and see archived results.

**Scope:** Standard prescriptions ONLY - no compounds, no controlled substances, no DAW codes, no refill tracking yet. Just the fundamental validation logic.

## Goals

✅ Load 20 demo prescriptions (simple cases)
✅ Validate NDCs via FDA API
✅ Normalize drug names via RxNorm API
✅ Perform bidirectional lookup (description→NDC, NDC→description)
✅ Detect matches vs mismatches
✅ Review prescriptions in UI
✅ Make decisions (approve calculated, approve provided, reject)
✅ Archive reviewed prescriptions
✅ View archived prescriptions

---

## Prerequisites

- Phase 0 complete (authentication, database, basic UI)
- PostgreSQL running with all tables created
- User can log in and see dashboard

---

## Demo Data Specification

Create **20 simple prescriptions** covering:
- 10 perfect matches (calculated NDC = provided NDC)
- 5 near matches (same drug, different manufacturer)
- 5 complete mismatches (different drugs)

**File: `src/lib/data/demo-phase1.json`**

```json
{
  "prescriptions": [
    {
      "writtenDescription": "Lisinopril 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet by mouth once daily",
      "daysSupply": 30,
      "providedNDC": "68180-0513-01"
    },
    {
      "writtenDescription": "Metformin 500mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily with meals",
      "daysSupply": 30,
      "providedNDC": "00093-7214-01"
    },
    {
      "writtenDescription": "Amlodipine 5mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-6381-93"
    },
    {
      "writtenDescription": "Atorvastatin 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily at bedtime",
      "daysSupply": 30,
      "providedNDC": "00093-7303-56"
    },
    {
      "writtenDescription": "Omeprazole 20mg capsule",
      "quantity": 30,
      "sig": "Take 1 capsule daily before breakfast",
      "daysSupply": 30,
      "providedNDC": "65862-0160-30"
    },
    {
      "writtenDescription": "Losartan 50mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet once daily",
      "daysSupply": 30,
      "providedNDC": "00378-0124-93"
    },
    {
      "writtenDescription": "Levothyroxine 50mcg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet every morning on empty stomach",
      "daysSupply": 30,
      "providedNDC": "00378-1805-01"
    },
    {
      "writtenDescription": "Gabapentin 300mg capsule",
      "quantity": 90,
      "sig": "Take 1 capsule three times daily",
      "daysSupply": 30,
      "providedNDC": "00172-2292-60"
    },
    {
      "writtenDescription": "Pantoprazole 40mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00093-5205-56"
    },
    {
      "writtenDescription": "Sertraline 50mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-4330-93"
    },
    {
      "writtenDescription": "Lisinopril 10mg tablet",
      "quantity": 90,
      "sig": "Take 1 tablet once daily",
      "daysSupply": 90,
      "providedNDC": "69238-1640-01",
      "note": "Near match - different manufacturer (Amneal vs Accord)"
    },
    {
      "writtenDescription": "Metformin 500mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "55111-0174-60",
      "note": "Near match - different manufacturer"
    },
    {
      "writtenDescription": "Amlodipine 5mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "31722-0700-30",
      "note": "Near match - different manufacturer"
    },
    {
      "writtenDescription": "Atorvastatin 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "69097-0845-30",
      "note": "Near match - different manufacturer"
    },
    {
      "writtenDescription": "Losartan 50mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00093-7365-56",
      "note": "Near match - different manufacturer"
    },
    {
      "writtenDescription": "Lisinopril 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-6381-93",
      "note": "MISMATCH - provided NDC is for Amlodipine, not Lisinopril"
    },
    {
      "writtenDescription": "Metformin 500mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "68180-0513-01",
      "note": "MISMATCH - provided NDC is for Lisinopril, not Metformin"
    },
    {
      "writtenDescription": "Atorvastatin 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-1805-01",
      "note": "MISMATCH - provided NDC is for Levothyroxine, not Atorvastatin"
    },
    {
      "writtenDescription": "Omeprazole 20mg capsule",
      "quantity": 30,
      "sig": "Take 1 capsule daily",
      "daysSupply": 30,
      "providedNDC": "00378-4330-93",
      "note": "MISMATCH - provided NDC is for Sertraline, not Omeprazole"
    },
    {
      "writtenDescription": "Gabapentin 300mg capsule",
      "quantity": 90,
      "sig": "Take 1 capsule three times daily",
      "daysSupply": 30,
      "providedNDC": "00093-5205-56",
      "note": "MISMATCH - provided NDC is for Pantoprazole, not Gabapentin"
    }
  ]
}
```

---

## API Integrations

### 1. FDA NDC Directory API

**Documentation:** https://open.fda.gov/apis/drug/ndc/

**File: `src/lib/server/apis/fda.ts`**

```typescript
interface NDCProduct {
  product_ndc: string;
  generic_name: string;
  brand_name?: string;
  dosage_form: string;
  route: string[];
  product_type: string;
  proprietary_name?: string;
  active_ingredients: Array<{
    name: string;
    strength: string;
  }>;
  labeler_name: string;
  packaging?: Array<{
    package_ndc: string;
    description: string;
  }>;
  marketing_status?: string;
  listing_expiration_date?: string;
}

interface FDAResponse {
  results?: NDCProduct[];
  error?: {
    code: string;
    message: string;
  };
}

const FDA_API_BASE = 'https://api.fda.gov/drug/ndc.json';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Simple in-memory cache
const cache = new Map<string, { data: any; timestamp: number }>();

export async function lookupNDC(ndc: string): Promise<NDCProduct | null> {
  // Normalize NDC to 11 digits (5-4-2 format)
  const normalizedNDC = normalizeNDC(ndc);

  // Check cache
  const cached = cache.get(`ndc:${normalizedNDC}`);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    // Search by product_ndc (without packaging segment)
    const productNDC = normalizedNDC.substring(0, 9); // First 9 digits (5-4)
    const url = `${FDA_API_BASE}?search=product_ndc:"${productNDC}"&limit=1`;

    const response = await fetch(url);
    const data: FDAResponse = await response.json();

    if (data.error) {
      console.error('FDA API error:', data.error);
      return null;
    }

    if (!data.results || data.results.length === 0) {
      cache.set(`ndc:${normalizedNDC}`, { data: null, timestamp: Date.now() });
      return null;
    }

    const product = data.results[0];
    cache.set(`ndc:${normalizedNDC}`, { data: product, timestamp: Date.now() });

    return product;
  } catch (error) {
    console.error('FDA API request failed:', error);
    return null;
  }
}

export function normalizeNDC(ndc: string): string {
  // Remove dashes and spaces
  const digits = ndc.replace(/[-\s]/g, '');

  // Determine format and add leading zeros
  if (digits.length === 10) {
    // Could be 4-4-2, 5-3-2, or 5-4-1
    // Most common: 5-4-1, pad last segment
    return digits.substring(0, 9) + '0' + digits.substring(9);
  } else if (digits.length === 11) {
    return digits;
  } else if (digits.length === 12) {
    // Remove leading zero from first segment
    return digits.substring(1);
  }

  return digits;
}

export function formatNDC(ndc: string): string {
  const normalized = normalizeNDC(ndc);
  // Format as 5-4-2
  return `${normalized.substring(0, 5)}-${normalized.substring(5, 9)}-${normalized.substring(9, 11)}`;
}
```

### 2. RxNorm API

**Documentation:** https://lhncbc.nlm.nih.gov/RxNav/APIs/

**File: `src/lib/server/apis/rxnorm.ts`**

```typescript
const RXNORM_API_BASE = 'https://rxnav.nlm.nih.gov/REST';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const cache = new Map<string, { data: any; timestamp: number }>();

interface RxConcept {
  rxcui: string;
  name: string;
  synonym?: string;
  tty?: string;
}

interface RxNormResponse {
  drugGroup?: {
    conceptGroup?: Array<{
      tty?: string;
      conceptProperties?: RxConcept[];
    }>;
  };
  approximateGroup?: {
    candidate?: Array<{
      rxcui: string;
      name: string;
      score: string;
    }>;
  };
}

export async function searchDrug(drugName: string): Promise<RxConcept | null> {
  // Check cache
  const cacheKey = `drug:${drugName.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    // Use approximate search to handle variations
    const url = `${RXNORM_API_BASE}/approximateTerm.json?term=${encodeURIComponent(drugName)}&maxEntries=1`;

    const response = await fetch(url);
    const data: RxNormResponse = await response.json();

    if (!data.approximateGroup?.candidate || data.approximateGroup.candidate.length === 0) {
      cache.set(cacheKey, { data: null, timestamp: Date.now() });
      return null;
    }

    const concept = data.approximateGroup.candidate[0];
    const result: RxConcept = {
      rxcui: concept.rxcui,
      name: concept.name,
    };

    cache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error('RxNorm API request failed:', error);
    return null;
  }
}

export async function getRxCUIDetails(rxcui: string) {
  const cacheKey = `rxcui:${rxcui}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    const url = `${RXNORM_API_BASE}/rxcui/${rxcui}/allProperties.json?prop=all`;
    const response = await fetch(url);
    const data = await response.json();

    cache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  } catch (error) {
    console.error('RxNorm details fetch failed:', error);
    return null;
  }
}
```

---

## Validation Logic

**File: `src/lib/server/validation/validator.ts`**

```typescript
import { lookupNDC, formatNDC } from '../apis/fda';
import { searchDrug } from '../apis/rxnorm';

export interface ValidationResult {
  calculatedNDC: string | null;
  calculatedDetails: any;
  providedDetails: any;
  matchType: 'perfect' | 'near_match' | 'partial_match' | 'mismatch' | 'invalid_ndc';
  severity: 'valid' | 'warning' | 'critical';
  comparisonNotes: string[];
}

export async function validatePrescription(
  writtenDescription: string,
  providedNDC: string | null
): Promise<ValidationResult> {
  const result: ValidationResult = {
    calculatedNDC: null,
    calculatedDetails: null,
    providedDetails: null,
    matchType: 'mismatch',
    severity: 'critical',
    comparisonNotes: [],
  };

  // Step 1: Lookup from written description (normalize via RxNorm, then FDA)
  const drugConcept = await searchDrug(writtenDescription);

  if (drugConcept) {
    result.calculatedDetails = {
      drugName: drugConcept.name,
      rxcui: drugConcept.rxcui,
      source: 'rxnorm',
    };
  }

  // Step 2: Lookup provided NDC
  if (providedNDC) {
    const providedProduct = await lookupNDC(providedNDC);

    if (providedProduct) {
      result.providedDetails = {
        ndc: formatNDC(providedNDC),
        genericName: providedProduct.generic_name,
        brandName: providedProduct.brand_name || null,
        dosageForm: providedProduct.dosage_form,
        labelerName: providedProduct.labeler_name,
        activeIngredients: providedProduct.active_ingredients,
        productType: providedProduct.product_type,
        status: providedProduct.marketing_status || 'unknown',
      };

      // Try to find calculated NDC by searching FDA for the drug name
      if (drugConcept) {
        // For now, we'll compare drug names
        const calculatedDrugName = drugConcept.name.toLowerCase();
        const providedDrugName = providedProduct.generic_name.toLowerCase();

        if (calculatedDrugName === providedDrugName) {
          result.matchType = 'perfect';
          result.severity = 'valid';
          result.calculatedNDC = formatNDC(providedNDC);
          result.comparisonNotes.push('Drug name matches exactly');
        } else if (providedDrugName.includes(calculatedDrugName.split(' ')[0])) {
          // Partial match (e.g., "Lisinopril" matches "Lisinopril 10mg")
          result.matchType = 'near_match';
          result.severity = 'warning';
          result.comparisonNotes.push('Drug name partially matches');
        } else {
          result.matchType = 'mismatch';
          result.severity = 'critical';
          result.comparisonNotes.push(`Drug name mismatch: expected "${calculatedDrugName}", found "${providedDrugName}"`);
        }
      }
    } else {
      result.matchType = 'invalid_ndc';
      result.severity = 'critical';
      result.comparisonNotes.push('Provided NDC not found in FDA database');
    }
  } else {
    result.comparisonNotes.push('No NDC provided');
  }

  return result;
}
```

---

## Load Demo Data

**File: `src/routes/api/demo/load/+server.ts`**

```typescript
import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
import { validatePrescription } from '$lib/server/validation/validator';
import demoData from '$lib/data/demo-phase1.json';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
  const sessionToken = cookies.get('session');
  if (!sessionToken) {
    return json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await getSessionUser(sessionToken);
  if (!user) {
    return json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Generate batch ID
    const batchId = crypto.randomUUID();

    // Process each demo prescription
    const prescriptions = [];

    for (const demo of demoData.prescriptions) {
      // Validate prescription
      const validation = await validatePrescription(
        demo.writtenDescription,
        demo.providedNDC
      );

      // Determine status
      const status = validation.matchType === 'perfect' ? 'auto_approved' : 'needs_review';

      // Insert into database
      const result = await query(
        `INSERT INTO prescriptions (
          user_id, batch_id, status,
          written_description, quantity, sig, days_supply, provided_ndc,
          calculated_ndc, calculated_details, provided_details,
          match_type, severity, comparison_notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING id`,
        [
          user.id,
          batchId,
          status,
          demo.writtenDescription,
          demo.quantity,
          demo.sig,
          demo.daysSupply,
          demo.providedNDC,
          validation.calculatedNDC,
          JSON.stringify(validation.calculatedDetails),
          JSON.stringify(validation.providedDetails),
          validation.matchType,
          validation.severity,
          validation.comparisonNotes,
        ]
      );

      prescriptions.push({ id: result.rows[0].id });
    }

    // Log audit event
    await query(
      `INSERT INTO audit_logs (user_id, action, details)
       VALUES ($1, $2, $3)`,
      [user.id, 'load_demo_data', JSON.stringify({ batchId, count: prescriptions.length })]
    );

    return json({ success: true, batchId, count: prescriptions.length });
  } catch (error) {
    console.error('Error loading demo data:', error);
    return json({ error: 'Failed to load demo data' }, { status: 500 });
  }
};
```

---

## Dashboard Updates

**File: `src/routes/dashboard/+page.server.ts`**

```typescript
import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
  const sessionToken = cookies.get('session');

  if (!sessionToken) {
    throw redirect(303, '/login');
  }

  const user = await getSessionUser(sessionToken);

  if (!user) {
    cookies.delete('session', { path: '/' });
    throw redirect(303, '/login');
  }

  // Get prescription queue stats
  const pendingResult = await query(
    `SELECT COUNT(*) as count FROM prescriptions
     WHERE user_id = $1 AND status IN ('pending', 'needs_review')`,
    [user.id]
  );

  const autoApprovedResult = await query(
    `SELECT COUNT(*) as count FROM prescriptions
     WHERE user_id = $1 AND status = 'auto_approved'`,
    [user.id]
  );

  const archivedResult = await query(
    `SELECT COUNT(*) as count FROM prescriptions
     WHERE user_id = $1 AND status = 'archived'`,
    [user.id]
  );

  return {
    user,
    stats: {
      pending: parseInt(pendingResult.rows[0].count),
      autoApproved: parseInt(autoApprovedResult.rows[0].count),
      archived: parseInt(archivedResult.rows[0].count),
    },
  };
};
```

**File: `src/routes/dashboard/+page.svelte`**

```svelte
<script lang="ts">
  import type { PageData } from './$types';

  export let data: PageData;

  let loading = false;

  async function loadDemoData() {
    loading = true;
    try {
      const response = await fetch('/api/demo/load', { method: 'POST' });
      const result = await response.json();

      if (result.success) {
        alert(`Loaded ${result.count} demo prescriptions!`);
        window.location.reload();
      } else {
        alert('Error loading demo data: ' + result.error);
      }
    } catch (error) {
      alert('Error loading demo data');
      console.error(error);
    } finally {
      loading = false;
    }
  }
</script>

<div class="container">
  <header>
    <h1>Dashboard</h1>
    <p>Welcome, {data.user.name}!</p>
  </header>

  <div class="stats">
    <div class="stat-card">
      <div class="stat-number">{data.stats.pending}</div>
      <div class="stat-label">Needs Review</div>
    </div>

    <div class="stat-card">
      <div class="stat-number">{data.stats.autoApproved}</div>
      <div class="stat-label">Auto-Approved</div>
    </div>

    <div class="stat-card">
      <div class="stat-number">{data.stats.archived}</div>
      <div class="stat-label">Archived</div>
    </div>
  </div>

  <div class="actions">
    <div class="card">
      <h2>Prescription Queue</h2>

      {#if data.stats.pending > 0}
        <p>{data.stats.pending} prescriptions need review</p>
        <a href="/review" class="button primary">Review Prescriptions</a>
      {:else if data.stats.autoApproved > 0 || data.stats.archived > 0}
        <p>All prescriptions processed!</p>
        <a href="/archive" class="button">View Archive</a>
      {:else}
        <p>No prescriptions loaded yet.</p>
      {/if}

      <button
        type="button"
        class="button secondary"
        on:click={loadDemoData}
        disabled={loading}
      >
        {loading ? 'Loading...' : 'Load Demo Data (20 Prescriptions)'}
      </button>
    </div>
  </div>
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

  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin-bottom: 2rem;
  }

  .stat-card {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 1.5rem;
    text-align: center;
  }

  .stat-number {
    font-size: 2.5rem;
    font-weight: 700;
    color: #0066cc;
  }

  .stat-label {
    font-size: 0.875rem;
    color: #666;
    margin-top: 0.5rem;
  }

  .actions {
    display: grid;
    gap: 2rem;
  }

  .card {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 2rem;
  }

  .button {
    display: inline-block;
    padding: 0.75rem 1.5rem;
    background: #0066cc;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    text-decoration: none;
    margin-right: 1rem;
    margin-top: 1rem;
  }

  .button:hover:not(:disabled) {
    background: #0052a3;
  }

  .button:disabled {
    background: #ccc;
    cursor: not-allowed;
  }

  .button.secondary {
    background: white;
    color: #0066cc;
    border: 2px solid #0066cc;
  }

  .button.secondary:hover:not(:disabled) {
    background: #f0f0f0;
  }
</style>
```

---

## Review Queue

**File: `src/routes/review/+page.server.ts`**

```typescript
import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
  const sessionToken = cookies.get('session');
  if (!sessionToken) throw redirect(303, '/login');

  const user = await getSessionUser(sessionToken);
  if (!user) throw redirect(303, '/login');

  // Get all prescriptions needing review
  const result = await query(
    `SELECT * FROM prescriptions
     WHERE user_id = $1 AND status IN ('needs_review', 'auto_approved')
     ORDER BY created_at ASC`,
    [user.id]
  );

  return {
    user,
    prescriptions: result.rows.map((row) => ({
      ...row,
      calculated_details: row.calculated_details,
      provided_details: row.provided_details,
      match_details: row.match_details,
    })),
  };
};

export const actions: Actions = {
  decide: async ({ request, cookies }) => {
    const sessionToken = cookies.get('session');
    if (!sessionToken) throw redirect(303, '/login');

    const user = await getSessionUser(sessionToken);
    if (!user) throw redirect(303, '/login');

    const data = await request.formData();
    const prescriptionId = data.get('prescriptionId')?.toString();
    const decision = data.get('decision')?.toString();
    const notes = data.get('notes')?.toString() || null;

    if (!prescriptionId || !decision) {
      return { error: 'Missing required fields' };
    }

    // Update prescription
    await query(
      `UPDATE prescriptions
       SET status = 'archived',
           reviewed_at = NOW(),
           decision = $1,
           notes = $2
       WHERE id = $3 AND user_id = $4`,
      [decision, notes, prescriptionId, user.id]
    );

    // Log audit event
    await query(
      `INSERT INTO audit_logs (user_id, prescription_id, action, details)
       VALUES ($1, $2, $3, $4)`,
      [user.id, prescriptionId, 'review_prescription', JSON.stringify({ decision, notes })]
    );

    return { success: true };
  },
};
```

**File: `src/routes/review/+page.svelte`**

```svelte
<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageData } from './$types';

  export let data: PageData;

  let currentIndex = 0;
  $: currentPrescription = data.prescriptions[currentIndex];
  $: hasPrevious = currentIndex > 0;
  $: hasNext = currentIndex < data.prescriptions.length - 1;

  function previous() {
    if (hasPrevious) currentIndex--;
  }

  function next() {
    if (hasNext) currentIndex++;
  }
</script>

<div class="container">
  {#if data.prescriptions.length === 0}
    <div class="empty">
      <h2>No Prescriptions to Review</h2>
      <p>All caught up!</p>
      <a href="/dashboard" class="button">Back to Dashboard</a>
    </div>
  {:else}
    <div class="header">
      <h1>Review Prescription {currentIndex + 1} of {data.prescriptions.length}</h1>
      <div class="severity-badge {currentPrescription.severity}">
        {currentPrescription.severity.toUpperCase()}
      </div>
    </div>

    <div class="prescription-detail">
      <div class="section">
        <h2>Prescription Information</h2>
        <div class="info-grid">
          <div><strong>Written:</strong> {currentPrescription.written_description}</div>
          <div><strong>Quantity:</strong> {currentPrescription.quantity}</div>
          <div><strong>SIG:</strong> {currentPrescription.sig}</div>
          <div><strong>Days Supply:</strong> {currentPrescription.days_supply}</div>
          <div><strong>Provided NDC:</strong> {currentPrescription.provided_ndc || 'None'}</div>
        </div>
      </div>

      <div class="comparison">
        <div class="comparison-side">
          <h3>From Written Description</h3>
          {#if currentPrescription.calculated_details}
            <div class="detail-box">
              <p><strong>Drug:</strong> {currentPrescription.calculated_details.drugName}</p>
              <p><strong>RxCUI:</strong> {currentPrescription.calculated_details.rxcui}</p>
            </div>
          {:else}
            <div class="detail-box empty">
              <p>Could not normalize drug name</p>
            </div>
          {/if}
        </div>

        <div class="comparison-side">
          <h3>From Provided NDC</h3>
          {#if currentPrescription.provided_details}
            <div class="detail-box">
              <p><strong>NDC:</strong> {currentPrescription.provided_details.ndc}</p>
              <p><strong>Drug:</strong> {currentPrescription.provided_details.genericName}</p>
              {#if currentPrescription.provided_details.brandName}
                <p><strong>Brand:</strong> {currentPrescription.provided_details.brandName}</p>
              {/if}
              <p><strong>Form:</strong> {currentPrescription.provided_details.dosageForm}</p>
              <p><strong>Manufacturer:</strong> {currentPrescription.provided_details.labelerName}</p>
            </div>
          {:else}
            <div class="detail-box empty">
              <p>NDC not found in FDA database</p>
            </div>
          {/if}
        </div>
      </div>

      <div class="section">
        <h2>Analysis</h2>
        <div class="match-type {currentPrescription.match_type}">
          Match Type: {currentPrescription.match_type.replace('_', ' ').toUpperCase()}
        </div>

        {#if currentPrescription.comparison_notes && currentPrescription.comparison_notes.length > 0}
          <ul class="notes">
            {#each currentPrescription.comparison_notes as note}
              <li>{note}</li>
            {/each}
          </ul>
        {/if}
      </div>

      <form method="POST" action="?/decide" use:enhance>
        <input type="hidden" name="prescriptionId" value={currentPrescription.id} />

        <div class="section">
          <h2>Decision</h2>

          <label class="radio-option">
            <input type="radio" name="decision" value="approve_provided" required />
            <span>Approve with Provided NDC</span>
          </label>

          {#if currentPrescription.calculated_ndc}
            <label class="radio-option">
              <input type="radio" name="decision" value="approve_calculated" />
              <span>Approve with Calculated NDC</span>
            </label>
          {/if}

          <label class="radio-option">
            <input type="radio" name="decision" value="reject" />
            <span>Reject - Contact Prescriber</span>
          </label>

          <label class="notes-input">
            Notes (optional):
            <textarea name="notes" rows="3"></textarea>
          </label>

          <div class="actions">
            <button type="submit" class="button primary">Submit Decision</button>
            <button type="button" class="button" on:click={previous} disabled={!hasPrevious}>
              Previous
            </button>
            <button type="button" class="button" on:click={next} disabled={!hasNext}>
              Next
            </button>
          </div>
        </div>
      </form>
    </div>
  {/if}
</div>

<style>
  .container {
    max-width: 1200px;
    margin: 2rem auto;
    padding: 2rem;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 2rem;
  }

  .severity-badge {
    padding: 0.5rem 1rem;
    border-radius: 4px;
    font-weight: 600;
    font-size: 0.875rem;
  }

  .severity-badge.valid {
    background: #c8e6c9;
    color: #2e7d32;
  }

  .severity-badge.warning {
    background: #fff9c4;
    color: #f57f17;
  }

  .severity-badge.critical {
    background: #ffcdd2;
    color: #c62828;
  }

  .prescription-detail {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 2rem;
  }

  .section {
    margin-bottom: 2rem;
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1rem;
  }

  .comparison {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
    margin: 2rem 0;
  }

  .comparison-side h3 {
    margin-bottom: 1rem;
    color: #666;
  }

  .detail-box {
    background: #f5f5f5;
    border-radius: 4px;
    padding: 1rem;
  }

  .detail-box p {
    margin: 0.5rem 0;
  }

  .detail-box.empty {
    text-align: center;
    color: #999;
  }

  .match-type {
    display: inline-block;
    padding: 0.5rem 1rem;
    border-radius: 4px;
    font-weight: 600;
    margin-bottom: 1rem;
  }

  .match-type.perfect {
    background: #c8e6c9;
    color: #2e7d32;
  }

  .match-type.near_match {
    background: #fff9c4;
    color: #f57f17;
  }

  .match-type.mismatch,
  .match-type.invalid_ndc {
    background: #ffcdd2;
    color: #c62828;
  }

  .notes {
    background: #fff9c4;
    padding: 1rem 1rem 1rem 2rem;
    border-radius: 4px;
    margin-top: 1rem;
  }

  .radio-option {
    display: block;
    padding: 0.75rem;
    margin-bottom: 0.5rem;
    border: 2px solid #e0e0e0;
    border-radius: 4px;
    cursor: pointer;
  }

  .radio-option:has(input:checked) {
    border-color: #0066cc;
    background: #e3f2fd;
  }

  .radio-option input {
    margin-right: 0.5rem;
  }

  .notes-input {
    display: block;
    margin: 1rem 0;
  }

  .notes-input textarea {
    width: 100%;
    padding: 0.5rem;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-family: inherit;
    margin-top: 0.5rem;
  }

  .actions {
    display: flex;
    gap: 1rem;
    margin-top: 1rem;
  }

  .button {
    padding: 0.75rem 1.5rem;
    background: #f5f5f5;
    border: 1px solid #ddd;
    border-radius: 4px;
    cursor: pointer;
  }

  .button:hover:not(:disabled) {
    background: #e0e0e0;
  }

  .button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .button.primary {
    background: #0066cc;
    color: white;
    border-color: #0066cc;
  }

  .button.primary:hover {
    background: #0052a3;
  }

  .empty {
    text-align: center;
    padding: 4rem 2rem;
  }
</style>
```

---

## Archive View

**File: `src/routes/archive/+page.server.ts`**

```typescript
import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
  const sessionToken = cookies.get('session');
  if (!sessionToken) throw redirect(303, '/login');

  const user = await getSessionUser(sessionToken);
  if (!user) throw redirect(303, '/login');

  const result = await query(
    `SELECT * FROM prescriptions
     WHERE user_id = $1 AND status = 'archived'
     ORDER BY reviewed_at DESC`,
    [user.id]
  );

  return {
    user,
    archived: result.rows,
  };
};
```

**File: `src/routes/archive/+page.svelte`**

```svelte
<script lang="ts">
  import type { PageData } from './$types';

  export let data: PageData;
</script>

<div class="container">
  <h1>Archived Prescriptions</h1>

  {#if data.archived.length === 0}
    <p>No archived prescriptions yet.</p>
    <a href="/dashboard" class="button">Back to Dashboard</a>
  {:else}
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Drug</th>
            <th>NDC</th>
            <th>Match Type</th>
            <th>Decision</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {#each data.archived as prescription}
            <tr>
              <td>{new Date(prescription.reviewed_at).toLocaleDateString()}</td>
              <td>{prescription.written_description}</td>
              <td>{prescription.provided_ndc || 'N/A'}</td>
              <td class="match-type {prescription.match_type}">
                {prescription.match_type.replace('_', ' ')}
              </td>
              <td class="decision {prescription.decision}">
                {prescription.decision.replace('_', ' ')}
              </td>
              <td>{prescription.notes || '-'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <a href="/dashboard" class="button">Back to Dashboard</a>
  {/if}
</div>

<style>
  .container {
    max-width: 1400px;
    margin: 2rem auto;
    padding: 2rem;
  }

  .table-container {
    overflow-x: auto;
    margin: 2rem 0;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    background: white;
  }

  th,
  td {
    padding: 1rem;
    text-align: left;
    border-bottom: 1px solid #e0e0e0;
  }

  th {
    background: #f5f5f5;
    font-weight: 600;
  }

  .match-type,
  .decision {
    text-transform: capitalize;
  }

  .match-type.perfect {
    color: #2e7d32;
  }

  .match-type.near_match {
    color: #f57f17;
  }

  .match-type.mismatch,
  .match-type.invalid_ndc {
    color: #c62828;
  }

  .button {
    display: inline-block;
    padding: 0.75rem 1.5rem;
    background: #0066cc;
    color: white;
    border-radius: 4px;
    text-decoration: none;
  }

  .button:hover {
    background: #0052a3;
  }
</style>
```

---

## Success Criteria

✅ **Phase 1 is complete when:**

1. User can load 20 demo prescriptions
2. System validates each prescription via FDA and RxNorm APIs
3. Dashboard shows accurate counts (pending, auto-approved, archived)
4. User can review prescriptions one at a time
5. Review UI shows side-by-side comparison
6. User can approve/reject prescriptions with notes
7. Decisions are saved and prescriptions archived
8. Archive view shows all completed reviews
9. API responses are cached (24hr TTL)
10. No critical errors in console

---

## Next Phase

Proceed to **Phase 2: DAW, Refills, AB-Rating** to add:
- DAW code handling
- Refill tracking
- FDA Orange Book (AB-rating)
- Enhanced severity levels
- Auto-approval logic
