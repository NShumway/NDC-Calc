# Phase 2: DAW Codes, Refills, and AB-Rating

## Overview

This phase adds pharmaceutical business logic: DAW (Dispense As Written) codes, refill tracking, and FDA Orange Book AB-rating checks for therapeutic equivalence. We'll expand demo data to 40 prescriptions and implement severity levels with auto-approval logic.

## Goals

✅ Parse and validate DAW codes (0-9, A)
✅ Enforce DAW 1/7 restrictions (no substitution allowed)
✅ Track refill numbers and authorization limits
✅ Flag refill violations
✅ Check FDA Orange Book for AB-rating (therapeutic equivalence)
✅ Implement severity levels (valid, info, warning, critical)
✅ Auto-approve perfect matches (without special cases)
✅ Expand demo data to 40 prescriptions

---

## Prerequisites

- Phase 0 & 1 complete
- User can load demo data, review, and archive prescriptions
- Basic validation working

---

## Demo Data Expansion

Add 20 more prescriptions to existing 20, totaling 40.

**File: `src/lib/data/demo-phase2.json`**

Append these to phase-1 data:

```json
{
  "prescriptions": [
    {
      "writtenDescription": "Lipitor 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00093-7303-56",
      "dawCode": "1",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "DAW 1 violation - brand required, generic provided"
    },
    {
      "writtenDescription": "Atorvastatin 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00071-0155-23",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 11,
      "note": "Brand provided when generic written - AB-rated"
    },
    {
      "writtenDescription": "Lisinopril 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "68180-0513-01",
      "dawCode": "1",
      "fillNumber": "00",
      "refillsAuthorized": 3,
      "note": "DAW 1 with perfect match - OK"
    },
    {
      "writtenDescription": "Norvasc 10mg tablet",
      "quantity": 90,
      "sig": "Take 1 tablet daily",
      "daysSupply": 90,
      "providedNDC": "00093-2275-01",
      "dawCode": "7",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "DAW 7 brand mandated, generic provided - violation"
    },
    {
      "writtenDescription": "Losartan 50mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-0124-93",
      "dawCode": "0",
      "fillNumber": "07",
      "refillsAuthorized": 5,
      "note": "Refill exceeded - 7th refill when only 5 authorized"
    },
    {
      "writtenDescription": "Metformin 500mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "00093-7214-01",
      "dawCode": "2",
      "fillNumber": "03",
      "refillsAuthorized": 11,
      "note": "Patient requested, valid refill"
    },
    {
      "writtenDescription": "Pantoprazole 40mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00093-5205-56",
      "dawCode": "3",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Pharmacist selected product"
    },
    {
      "writtenDescription": "Levothyroxine 50mcg tablet",
      "quantity": 90,
      "sig": "Take 1 tablet every morning",
      "daysSupply": 90,
      "providedNDC": "00378-1805-01",
      "dawCode": "0",
      "fillNumber": "05",
      "refillsAuthorized": 11,
      "note": "Valid refill #5"
    },
    {
      "writtenDescription": "Sertraline 50mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-4330-93",
      "dawCode": "4",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Generic not in stock, brand dispensed"
    },
    {
      "writtenDescription": "Amlodipine 5mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "12345-678-90",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 6,
      "note": "Obsolete NDC"
    },
    {
      "writtenDescription": "Simvastatin 20mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet at bedtime",
      "daysSupply": 30,
      "providedNDC": "00093-7772-56",
      "dawCode": "1",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "DAW 1, perfect match"
    },
    {
      "writtenDescription": "Pravastatin 40mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-6327-93",
      "dawCode": "5",
      "fillNumber": "02",
      "refillsAuthorized": 11,
      "note": "Brand dispensed as generic"
    },
    {
      "writtenDescription": "Rosuvastatin 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-3918-93",
      "dawCode": "6",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Override code"
    },
    {
      "writtenDescription": "Clopidogrel 75mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-6392-93",
      "dawCode": "8",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Generic not available in marketplace"
    },
    {
      "writtenDescription": "Montelukast 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-3968-93",
      "dawCode": "9",
      "fillNumber": "00",
      "refillsAuthorized": 11,
      "note": "Other DAW reason"
    },
    {
      "writtenDescription": "Escitalopram 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-5524-93",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Standard prescription"
    },
    {
      "writtenDescription": "Duloxetine 30mg capsule",
      "quantity": 30,
      "sig": "Take 1 capsule daily",
      "daysSupply": 30,
      "providedNDC": "00378-7119-93",
      "dawCode": "0",
      "fillNumber": "01",
      "refillsAuthorized": 5,
      "note": "First refill"
    },
    {
      "writtenDescription": "Buspirone 15mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "00378-0515-93",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 11,
      "note": "Standard prescription"
    },
    {
      "writtenDescription": "Carvedilol 6.25mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "00378-1805-93",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Standard prescription"
    },
    {
      "writtenDescription": "Valsartan 80mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet daily",
      "daysSupply": 30,
      "providedNDC": "00378-0822-93",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 11,
      "note": "Standard prescription"
    }
  ]
}
```

---

## FDA Orange Book API

**File: `src/lib/server/apis/orangebook.ts`**

```typescript
// FDA Orange Book provides therapeutic equivalence ratings (AB-rated products)
// Documentation: https://www.accessdata.fda.gov/scripts/cder/ob/index.cfm

const ORANGE_BOOK_API = 'https://api.fda.gov/drug/drugsfda.json';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const cache = new Map<string, { data: any; timestamp: number }>();

export interface TherapeuticEquivalence {
  areEquivalent: boolean;
  rating?: string; // e.g., "AB", "AB1", "AB2", etc.
  note?: string;
}

export async function checkTherapeuticEquivalence(
  ndc1: string,
  ndc2: string
): Promise<TherapeuticEquivalence> {
  // For Phase 2, implement simplified AB-rating logic
  // In production, this would query Orange Book API for detailed equivalence data

  const cacheKey = `equiv:${ndc1}:${ndc2}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    // Simplified: Check if both NDCs have same active ingredient
    // Real implementation would query Orange Book for therapeutic equivalence codes

    // For demo purposes, we'll check if drug names match closely
    const result: TherapeuticEquivalence = {
      areEquivalent: false,
      note: 'Therapeutic equivalence check not yet fully implemented',
    };

    // This is a placeholder - in production, query Orange Book API
    // Example: https://api.fda.gov/drug/drugsfda.json?search=openfda.product_ndc:"12345-678-90"

    cache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error('Orange Book API error:', error);
    return {
      areEquivalent: false,
      note: 'Unable to verify therapeutic equivalence',
    };
  }
}

// Simplified helper: Check if two drug names are likely therapeutically equivalent
export function areNamesEquivalent(name1: string, name2: string): boolean {
  const normalize = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]/g, '');

  const n1 = normalize(name1);
  const n2 = normalize(name2);

  // Check if names match exactly or if one contains the other
  return n1 === n2 || n1.includes(n2) || n2.includes(n1);
}
```

---

## Enhanced Validation Logic

**File: `src/lib/server/validation/validator.ts`** (Update existing)

```typescript
import { lookupNDC, formatNDC } from '../apis/fda';
import { searchDrug } from '../apis/rxnorm';
import { areNamesEquivalent } from '../apis/orangebook';

export interface ValidationResult {
  calculatedNDC: string | null;
  calculatedDetails: any;
  providedDetails: any;
  matchType: 'perfect' | 'near_match' | 'partial_match' | 'mismatch' | 'invalid_ndc';
  severity: 'valid' | 'info' | 'warning' | 'critical';
  comparisonNotes: string[];
  abRated: boolean;
  dawViolation: boolean;
  refillViolation: boolean;
}

export interface PrescriptionInput {
  writtenDescription: string;
  providedNDC: string | null;
  dawCode?: string;
  fillNumber?: string;
  refillsAuthorized?: number;
}

export async function validatePrescription(
  input: PrescriptionInput
): Promise<ValidationResult> {
  const result: ValidationResult = {
    calculatedNDC: null,
    calculatedDetails: null,
    providedDetails: null,
    matchType: 'mismatch',
    severity: 'critical',
    comparisonNotes: [],
    abRated: false,
    dawViolation: false,
    refillViolation: false,
  };

  // Step 1: Normalize drug name
  const drugConcept = await searchDrug(input.writtenDescription);

  if (drugConcept) {
    result.calculatedDetails = {
      drugName: drugConcept.name,
      rxcui: drugConcept.rxcui,
      source: 'rxnorm',
    };
  }

  // Step 2: Lookup provided NDC
  if (input.providedNDC) {
    const providedProduct = await lookupNDC(input.providedNDC);

    if (providedProduct) {
      result.providedDetails = {
        ndc: formatNDC(input.providedNDC),
        genericName: providedProduct.generic_name,
        brandName: providedProduct.brand_name || null,
        dosageForm: providedProduct.dosage_form,
        labelerName: providedProduct.labeler_name,
        activeIngredients: providedProduct.active_ingredients,
        productType: providedProduct.product_type,
        status: providedProduct.marketing_status || 'unknown',
      };

      // Step 3: Compare
      if (drugConcept) {
        const calculatedName = drugConcept.name.toLowerCase();
        const providedName = providedProduct.generic_name.toLowerCase();

        if (calculatedName === providedName) {
          // Perfect match
          result.matchType = 'perfect';
          result.severity = 'valid';
          result.calculatedNDC = formatNDC(input.providedNDC);
          result.comparisonNotes.push('Drug name matches exactly');
          result.abRated = true;
        } else if (areNamesEquivalent(calculatedName, providedName)) {
          // Near match - likely same drug, different form or manufacturer
          result.matchType = 'near_match';
          result.severity = 'warning';
          result.abRated = true;
          result.comparisonNotes.push(
            `Drug names are similar: "${calculatedName}" vs "${providedName}"`
          );
        } else {
          // Mismatch
          result.matchType = 'mismatch';
          result.severity = 'critical';
          result.comparisonNotes.push(
            `Drug mismatch: expected "${calculatedName}", found "${providedName}"`
          );
        }
      }
    } else {
      // Invalid/obsolete NDC
      result.matchType = 'invalid_ndc';
      result.severity = 'critical';
      result.comparisonNotes.push('Provided NDC not found in FDA database (may be obsolete)');
    }
  } else {
    result.comparisonNotes.push('No NDC provided');
  }

  // Step 4: Check DAW code restrictions
  if (input.dawCode === '1' || input.dawCode === '7') {
    // Substitution NOT allowed
    if (result.matchType !== 'perfect') {
      result.dawViolation = true;
      result.severity = 'critical';
      result.comparisonNotes.push(
        `DAW ${input.dawCode}: Substitution not allowed. Only exact match acceptable.`
      );
    } else {
      result.comparisonNotes.push(`DAW ${input.dawCode}: Exact match required - satisfied`);
    }
  }

  // Step 5: Check refill violations
  if (input.fillNumber && input.refillsAuthorized !== undefined) {
    const fillNum = parseInt(input.fillNumber);
    const authorized = input.refillsAuthorized;

    if (fillNum > authorized) {
      result.refillViolation = true;
      result.severity = 'critical';
      result.comparisonNotes.push(
        `Refill violation: attempting refill #${fillNum} but only ${authorized} authorized`
      );
    }
  }

  return result;
}
```

---

## Auto-Approval Logic

**File: `src/lib/server/validation/auto-approve.ts`**

```typescript
import type { ValidationResult } from './validator';

export interface PrescriptionData {
  writtenDescription: string;
  providedNDC: string | null;
  dawCode?: string;
  fillNumber?: string;
  refillsAuthorized?: number;
  isCompound: boolean;
  isControlledSubstance: boolean;
}

export function shouldAutoApprove(
  prescription: PrescriptionData,
  validation: ValidationResult
): boolean {
  // Auto-approve only if ALL of these are true:
  // 1. Perfect NDC match
  // 2. NOT a compound
  // 3. NOT a controlled substance
  // 4. No DAW violations
  // 5. No refill violations

  if (prescription.isCompound) {
    return false; // Compounds always need review
  }

  if (prescription.isControlledSubstance) {
    return false; // Controlled substances always need review
  }

  if (validation.matchType !== 'perfect') {
    return false; // Only perfect matches can auto-approve
  }

  if (validation.dawViolation) {
    return false; // DAW violations need review
  }

  if (validation.refillViolation) {
    return false; // Refill violations need review
  }

  return true;
}
```

---

## Update Load Demo Data

**File: `src/routes/api/demo/load/+server.ts`** (Update)

```typescript
import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
import { validatePrescription } from '$lib/server/validation/validator';
import { shouldAutoApprove } from '$lib/server/validation/auto-approve';
import phase1Data from '$lib/data/demo-phase1.json';
import phase2Data from '$lib/data/demo-phase2.json';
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
    // Combine phase 1 and phase 2 demo data
    const allDemoData = [
      ...phase1Data.prescriptions,
      ...phase2Data.prescriptions,
    ];

    const batchId = crypto.randomUUID();
    const prescriptions = [];

    for (const demo of allDemoData) {
      // Validate prescription
      const validation = await validatePrescription({
        writtenDescription: demo.writtenDescription,
        providedNDC: demo.providedNDC,
        dawCode: demo.dawCode,
        fillNumber: demo.fillNumber,
        refillsAuthorized: demo.refillsAuthorized,
      });

      // Check if should auto-approve
      const autoApprove = shouldAutoApprove(
        {
          writtenDescription: demo.writtenDescription,
          providedNDC: demo.providedNDC,
          dawCode: demo.dawCode,
          fillNumber: demo.fillNumber,
          refillsAuthorized: demo.refillsAuthorized,
          isCompound: false, // Phase 2 has no compounds yet
          isControlledSubstance: false, // Phase 2 has no controlled substances yet
        },
        validation
      );

      const status = autoApprove ? 'auto_approved' : 'needs_review';

      // Insert into database
      const result = await query(
        `INSERT INTO prescriptions (
          user_id, batch_id, status,
          written_description, quantity, sig, days_supply, provided_ndc,
          daw_code, fill_number, refills_authorized,
          calculated_ndc, calculated_details, provided_details,
          match_type, severity, comparison_notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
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
          demo.dawCode || '0',
          demo.fillNumber || '00',
          demo.refillsAuthorized || 0,
          validation.calculatedNDC,
          JSON.stringify(validation.calculatedDetails),
          JSON.stringify(validation.providedDetails),
          validation.matchType,
          validation.severity,
          validation.comparisonNotes,
        ]
      );

      prescriptions.push({ id: result.rows[0].id, autoApproved: autoApprove });
    }

    // Log audit event
    await query(
      `INSERT INTO audit_logs (user_id, action, details)
       VALUES ($1, $2, $3)`,
      [
        user.id,
        'load_demo_data',
        JSON.stringify({
          batchId,
          count: prescriptions.length,
          autoApproved: prescriptions.filter((p) => p.autoApproved).length,
        }),
      ]
    );

    return json({
      success: true,
      batchId,
      count: prescriptions.length,
      autoApproved: prescriptions.filter((p) => p.autoApproved).length,
    });
  } catch (error) {
    console.error('Error loading demo data:', error);
    return json({ error: 'Failed to load demo data' }, { status: 500 });
  }
};
```

---

## Enhanced Review UI

**File: `src/routes/review/+page.svelte`** (Update to show DAW and refill info)

Add to prescription detail section:

```svelte
<!-- After existing prescription information -->
<div class="info-grid">
  <!-- Existing fields -->
  <div><strong>Written:</strong> {currentPrescription.written_description}</div>
  <div><strong>Quantity:</strong> {currentPrescription.quantity}</div>
  <div><strong>SIG:</strong> {currentPrescription.sig}</div>
  <div><strong>Days Supply:</strong> {currentPrescription.days_supply}</div>
  <div><strong>Provided NDC:</strong> {currentPrescription.provided_ndc || 'None'}</div>

  <!-- NEW: DAW and Refill info -->
  <div>
    <strong>DAW Code:</strong> {currentPrescription.daw_code || '0'}
    <span class="daw-note">
      {#if currentPrescription.daw_code === '1'}
        (Substitution NOT allowed)
      {:else if currentPrescription.daw_code === '7'}
        (Brand mandated by law)
      {:else}
        (Substitution allowed)
      {/if}
    </span>
  </div>

  <div>
    <strong>Fill Number:</strong> {currentPrescription.fill_number}
    ({currentPrescription.fill_number === '00' ? 'New Rx' : `Refill #${parseInt(currentPrescription.fill_number)}`})
  </div>

  <div>
    <strong>Refills Authorized:</strong> {currentPrescription.refills_authorized}
  </div>
</div>

<!-- Add refill violation warning if applicable -->
{#if parseInt(currentPrescription.fill_number) > currentPrescription.refills_authorized}
  <div class="violation-alert">
    ⚠️ REFILL VIOLATION: Attempting refill #{parseInt(currentPrescription.fill_number)}
    but only {currentPrescription.refills_authorized} authorized
  </div>
{/if}

<!-- Add DAW violation warning if applicable -->
{#if (currentPrescription.daw_code === '1' || currentPrescription.daw_code === '7') && currentPrescription.match_type !== 'perfect'}
  <div class="violation-alert critical">
    🚫 DAW {currentPrescription.daw_code} VIOLATION: Substitution not allowed, but NDC does not match exactly
  </div>
{/if}
```

Add styles:

```svelte
<style>
  /* Existing styles... */

  .daw-note {
    font-size: 0.875rem;
    color: #666;
    font-style: italic;
  }

  .violation-alert {
    background: #fff9c4;
    border-left: 4px solid #f57f17;
    padding: 1rem;
    margin: 1rem 0;
    border-radius: 4px;
  }

  .violation-alert.critical {
    background: #ffcdd2;
    border-left-color: #c62828;
  }
</style>
```

---

## DAW Code Helper

**File: `src/lib/utils/daw-codes.ts`**

```typescript
export const DAW_CODES = {
  '0': { label: 'No product selection indicated', substitutionAllowed: true },
  '1': { label: 'Substitution NOT allowed by prescriber', substitutionAllowed: false },
  '2': { label: 'Patient requested product', substitutionAllowed: true },
  '3': { label: 'Pharmacist selected product', substitutionAllowed: true },
  '4': { label: 'Generic not in stock', substitutionAllowed: true },
  '5': { label: 'Brand dispensed as generic', substitutionAllowed: true },
  '6': { label: 'Override', substitutionAllowed: true },
  '7': { label: 'Brand mandated by law', substitutionAllowed: false },
  '8': { label: 'Generic not available in marketplace', substitutionAllowed: true },
  '9': { label: 'Other', substitutionAllowed: true },
  A: { label: 'Multi-payer brand/reference conflict', substitutionAllowed: true },
};

export function getDAWLabel(code: string): string {
  return DAW_CODES[code]?.label || 'Unknown DAW code';
}

export function isSubstitutionAllowed(code: string): boolean {
  return DAW_CODES[code]?.substitutionAllowed ?? true;
}
```

---

## Success Criteria

✅ **Phase 2 is complete when:**

1. Demo data expanded to 40 prescriptions with DAW codes and refills
2. DAW codes parsed and validated
3. DAW 1/7 violations flagged as CRITICAL
4. Refill tracking works (fill number vs authorized)
5. Refill violations flagged
6. Basic AB-rating checks implemented (drug name equivalence)
7. Auto-approval logic works (perfect matches only, no violations)
8. Severity levels displayed correctly (valid, warning, critical)
9. Review UI shows DAW and refill information
10. Violation alerts displayed prominently

---

## Next Phase

Proceed to **Phase 3: Controlled Substances & Compounds** to add:
- DEA schedule detection
- Controlled substance handling (always manual review)
- Compound prescription handling (ingredient validation)
- Expand demo data to 60 prescriptions
