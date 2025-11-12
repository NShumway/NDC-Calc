# Phase 3: Controlled Substances & Compounds

## Overview

This phase handles complex prescription types: DEA-scheduled controlled substances and compound medications. Both types require special handling and always route to manual review, even with perfect matches.

## Goals

✅ Detect controlled substances via DEA schedule
✅ **Always route controlled substances to manual review** (even perfect matches)
✅ Enforce controlled substance refill rules (C-II = no refills)
✅ Flag illegal C-II refill attempts as CRITICAL
✅ Recognize compound indicator NDC (99999-9999-99)
✅ Validate compound ingredient NDCs individually
✅ Display ingredient-level validation results
✅ Expand demo data to 60 prescriptions

---

## Prerequisites

- Phases 0, 1, and 2 complete
- Basic validation, DAW codes, and refills working
- 40 prescriptions in demo data

---

## DEA Schedule Data

Since there's no free DEA schedule API, we'll create a local lookup table of common controlled substances.

**File: `src/lib/data/dea-schedules.json`**

```json
{
  "schedules": {
    "oxycodone": "II",
    "hydrocodone": "II",
    "morphine": "II",
    "fentanyl": "II",
    "methadone": "II",
    "adderall": "II",
    "dexedrine": "II",
    "ritalin": "II",
    "concerta": "II",
    "vyvanse": "II",
    "codeine": "III",
    "buprenorphine": "III",
    "testosterone": "III",
    "ketamine": "III",
    "alprazolam": "IV",
    "xanax": "IV",
    "diazepam": "IV",
    "valium": "IV",
    "lorazepam": "IV",
    "ativan": "IV",
    "clonazepam": "IV",
    "klonopin": "IV",
    "zolpidem": "IV",
    "ambien": "IV",
    "tramadol": "IV",
    "ultram": "IV",
    "promethazine with codeine": "V",
    "robitussin ac": "V",
    "lomotil": "V"
  }
}
```

**File: `src/lib/server/apis/dea.ts`**

```typescript
import deaSchedules from '$lib/data/dea-schedules.json';

export type DEASchedule = 'I' | 'II' | 'III' | 'IV' | 'V';

export function getDEASchedule(drugName: string): DEASchedule | null {
  const normalized = drugName.toLowerCase().trim();

  // Check exact match first
  if (deaSchedules.schedules[normalized]) {
    return deaSchedules.schedules[normalized] as DEASchedule;
  }

  // Check if any keyword in the drug name matches
  for (const [drug, schedule] of Object.entries(deaSchedules.schedules)) {
    if (normalized.includes(drug) || drug.includes(normalized.split(' ')[0])) {
      return schedule as DEASchedule;
    }
  }

  return null;
}

export function getRefillRules(schedule: DEASchedule | null): {
  maxRefills: number;
  description: string;
} {
  if (!schedule) {
    return { maxRefills: 99, description: 'Not a controlled substance' };
  }

  switch (schedule) {
    case 'II':
      return {
        maxRefills: 0,
        description: 'Schedule II: NO refills allowed',
      };
    case 'III':
    case 'IV':
    case 'V':
      return {
        maxRefills: 5,
        description: `Schedule ${schedule}: Max 5 refills within 6 months`,
      };
    default:
      return { maxRefills: 0, description: 'Unknown schedule' };
  }
}

export function isControlledSubstance(drugName: string): boolean {
  return getDEASchedule(drugName) !== null;
}
```

---

## Enhanced Validation with Controlled Substances

**File: `src/lib/server/validation/validator.ts`** (Update)

```typescript
import { lookupNDC, formatNDC } from '../apis/fda';
import { searchDrug } from '../apis/rxnorm';
import { areNamesEquivalent } from '../apis/orangebook';
import { getDEASchedule, getRefillRules, isControlledSubstance } from '../apis/dea';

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
  isControlledSubstance: boolean;
  deaSchedule?: string;
  controlledSubstanceViolation: boolean;
  isCompound: boolean;
  compoundIngredients?: Array<{
    name: string;
    ndc: string;
    status: 'active' | 'obsolete' | 'invalid';
    details?: any;
  }>;
}

export interface PrescriptionInput {
  writtenDescription: string;
  providedNDC: string | null;
  dawCode?: string;
  fillNumber?: string;
  refillsAuthorized?: number;
  compoundIngredients?: Array<{
    name: string;
    ndc: string;
    quantity: string;
  }>;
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
    isControlledSubstance: false,
    controlledSubstanceViolation: false,
    isCompound: false,
  };

  // Check if compound (NDC = 99999-9999-99)
  if (input.providedNDC === '99999-9999-99' || input.providedNDC === '99999999999') {
    result.isCompound = true;
    result.severity = 'info';
    result.matchType = 'perfect'; // Compounds don't mismatch
    result.comparisonNotes.push('Compound prescription - ingredient validation required');

    // Validate compound ingredients
    if (input.compoundIngredients && input.compoundIngredients.length > 0) {
      result.compoundIngredients = [];

      for (const ingredient of input.compoundIngredients) {
        const ingredientProduct = await lookupNDC(ingredient.ndc);

        if (ingredientProduct) {
          result.compoundIngredients.push({
            name: ingredient.name,
            ndc: formatNDC(ingredient.ndc),
            status: 'active',
            details: {
              genericName: ingredientProduct.generic_name,
              labelerName: ingredientProduct.labeler_name,
            },
          });

          // Check if ingredient is controlled substance
          const ingredientSchedule = getDEASchedule(ingredientProduct.generic_name);
          if (ingredientSchedule) {
            result.isControlledSubstance = true;
            result.deaSchedule = ingredientSchedule;
            result.comparisonNotes.push(
              `Compound contains controlled substance: ${ingredientProduct.generic_name} (Schedule ${ingredientSchedule})`
            );
          }
        } else {
          result.compoundIngredients.push({
            name: ingredient.name,
            ndc: ingredient.ndc,
            status: 'obsolete',
          });
          result.severity = 'critical';
          result.comparisonNotes.push(
            `Ingredient NDC ${ingredient.ndc} not found (obsolete or invalid)`
          );
        }
      }
    }

    // Compounds always require manual review
    return result;
  }

  // Standard prescription (not compound)
  result.isCompound = false;

  // Step 1: Normalize drug name and check if controlled substance
  const drugConcept = await searchDrug(input.writtenDescription);

  if (drugConcept) {
    result.calculatedDetails = {
      drugName: drugConcept.name,
      rxcui: drugConcept.rxcui,
      source: 'rxnorm',
    };

    // Check DEA schedule
    const schedule = getDEASchedule(drugConcept.name);
    if (schedule) {
      result.isControlledSubstance = true;
      result.deaSchedule = schedule;
      result.comparisonNotes.push(`Controlled substance: Schedule ${schedule}`);

      // Check refill rules for controlled substances
      if (input.fillNumber && input.fillNumber !== '00') {
        const refillRules = getRefillRules(schedule);

        if (schedule === 'II') {
          // Schedule II cannot have refills
          result.controlledSubstanceViolation = true;
          result.severity = 'critical';
          result.comparisonNotes.push(
            `CRITICAL: Schedule II controlled substances cannot have refills (fill number: ${input.fillNumber})`
          );
        } else {
          // Schedule III-V: max 5 refills
          const fillNum = parseInt(input.fillNumber);
          if (fillNum > 5) {
            result.controlledSubstanceViolation = true;
            result.severity = 'critical';
            result.comparisonNotes.push(
              `Refill violation: Schedule ${schedule} allows max 5 refills (attempting refill #${fillNum})`
            );
          }
        }
      }
    }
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

      // Also check if provided NDC is controlled substance
      if (!result.isControlledSubstance) {
        const providedSchedule = getDEASchedule(providedProduct.generic_name);
        if (providedSchedule) {
          result.isControlledSubstance = true;
          result.deaSchedule = providedSchedule;
        }
      }

      // Step 3: Compare
      if (drugConcept) {
        const calculatedName = drugConcept.name.toLowerCase();
        const providedName = providedProduct.generic_name.toLowerCase();

        if (calculatedName === providedName) {
          result.matchType = 'perfect';
          result.severity = result.isControlledSubstance ? 'warning' : 'valid';
          result.calculatedNDC = formatNDC(input.providedNDC);
          result.comparisonNotes.push('Drug name matches exactly');
          result.abRated = true;
        } else if (areNamesEquivalent(calculatedName, providedName)) {
          result.matchType = 'near_match';
          result.severity = 'warning';
          result.abRated = true;
          result.comparisonNotes.push(
            `Drug names are similar: "${calculatedName}" vs "${providedName}"`
          );
        } else {
          result.matchType = 'mismatch';
          result.severity = 'critical';
          result.comparisonNotes.push(
            `Drug mismatch: expected "${calculatedName}", found "${providedName}"`
          );
        }
      }
    } else {
      result.matchType = 'invalid_ndc';
      result.severity = 'critical';
      result.comparisonNotes.push('Provided NDC not found in FDA database (may be obsolete)');
    }
  } else {
    result.comparisonNotes.push('No NDC provided');
  }

  // Step 4: Check DAW code restrictions
  if (input.dawCode === '1' || input.dawCode === '7') {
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

## Update Auto-Approval Logic

**File: `src/lib/server/validation/auto-approve.ts`** (Update)

```typescript
import type { ValidationResult } from './validator';

export function shouldAutoApprove(validation: ValidationResult): boolean {
  // Auto-approve only if ALL of these are true:
  // 1. Perfect NDC match
  // 2. NOT a compound
  // 3. NOT a controlled substance  <-- NEW
  // 4. No DAW violations
  // 5. No refill violations
  // 6. No controlled substance violations  <-- NEW

  if (validation.isCompound) {
    return false; // Compounds always need review
  }

  if (validation.isControlledSubstance) {
    return false; // Controlled substances always need review (even perfect matches)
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

  if (validation.controlledSubstanceViolation) {
    return false; // Controlled substance violations need review
  }

  return true;
}
```

---

## Demo Data Expansion

Add 20 more prescriptions (10 controlled substances, 10 compounds) to reach 60 total.

**File: `src/lib/data/demo-phase3.json`**

```json
{
  "prescriptions": [
    {
      "writtenDescription": "Oxycodone 5mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet every 6 hours as needed for pain",
      "daysSupply": 10,
      "providedNDC": "00406-0505-01",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0,
      "note": "Schedule II controlled substance - perfect match"
    },
    {
      "writtenDescription": "Adderall 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 15,
      "providedNDC": "00555-0768-02",
      "dawCode": "0",
      "fillNumber": "01",
      "refillsAuthorized": 0,
      "note": "CRITICAL: Schedule II refill attempt (illegal)"
    },
    {
      "writtenDescription": "Hydrocodone 5mg/Acetaminophen 325mg tablet",
      "quantity": 120,
      "sig": "Take 1-2 tablets every 4-6 hours as needed",
      "daysSupply": 30,
      "providedNDC": "00406-0365-01",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Schedule III controlled substance"
    },
    {
      "writtenDescription": "Alprazolam 1mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily as needed for anxiety",
      "daysSupply": 30,
      "providedNDC": "00228-2063-11",
      "dawCode": "0",
      "fillNumber": "02",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance - valid refill"
    },
    {
      "writtenDescription": "Lorazepam 0.5mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet as needed for anxiety",
      "daysSupply": 30,
      "providedNDC": "00378-0499-05",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance"
    },
    {
      "writtenDescription": "Tramadol 50mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet every 6 hours as needed for pain",
      "daysSupply": 15,
      "providedNDC": "00093-0058-01",
      "dawCode": "0",
      "fillNumber": "03",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance"
    },
    {
      "writtenDescription": "Zolpidem 10mg tablet",
      "quantity": 30,
      "sig": "Take 1 tablet at bedtime as needed for sleep",
      "daysSupply": 30,
      "providedNDC": "00378-1981-77",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance"
    },
    {
      "writtenDescription": "Methylphenidate 10mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "00406-0487-01",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0,
      "note": "Schedule II controlled substance (Ritalin)"
    },
    {
      "writtenDescription": "Clonazepam 1mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily",
      "daysSupply": 30,
      "providedNDC": "00378-0549-10",
      "dawCode": "0",
      "fillNumber": "04",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance"
    },
    {
      "writtenDescription": "Diazepam 5mg tablet",
      "quantity": 60,
      "sig": "Take 1 tablet twice daily as needed",
      "daysSupply": 30,
      "providedNDC": "00378-0362-10",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Schedule IV controlled substance"
    },
    {
      "writtenDescription": "Lidocaine 5% / Ketoprofen 10% / Cyclobenzaprine 2% topical cream",
      "quantity": 30,
      "sig": "Apply to affected area 3-4 times daily",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Lidocaine 5%", "ndc": "00186-0125-05", "quantity": "5g" },
        { "name": "Ketoprofen 10%", "ndc": "00168-0214-10", "quantity": "10g" },
        { "name": "Cyclobenzaprine 2%", "ndc": "00781-1797-01", "quantity": "2g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 2,
      "note": "Compound with all valid ingredients"
    },
    {
      "writtenDescription": "Diclofenac 3% / Menthol 5% topical gel",
      "quantity": 60,
      "sig": "Apply twice daily to affected area",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Diclofenac 3%", "ndc": "12345-678-90", "quantity": "3g" },
        { "name": "Menthol 5%", "ndc": "00168-0215-05", "quantity": "5g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 1,
      "note": "Compound with one obsolete ingredient"
    },
    {
      "writtenDescription": "Hydrocortisone 1% / Lidocaine 2% / Pramoxine 1% cream",
      "quantity": 30,
      "sig": "Apply to affected area as directed",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Hydrocortisone 1%", "ndc": "00168-0104-30", "quantity": "1g" },
        { "name": "Lidocaine 2%", "ndc": "00186-0122-02", "quantity": "2g" },
        { "name": "Pramoxine 1%", "ndc": "00168-0118-15", "quantity": "1g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 3,
      "note": "Triple-ingredient compound"
    },
    {
      "writtenDescription": "Mupirocin 2% / Nystatin 100000U/g ointment",
      "quantity": 15,
      "sig": "Apply thin layer twice daily",
      "daysSupply": 14,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Mupirocin 2%", "ndc": "00168-0022-15", "quantity": "2g" },
        { "name": "Nystatin 100000U/g", "ndc": "00168-0117-15", "quantity": "15g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 2,
      "note": "Antibiotic/antifungal compound"
    },
    {
      "writtenDescription": "Ketamine 10% / Gabapentin 6% / Clonidine 0.2% gel",
      "quantity": 60,
      "sig": "Apply to painful area up to 4 times daily",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Ketamine 10%", "ndc": "00409-1754-01", "quantity": "10g" },
        { "name": "Gabapentin 6%", "ndc": "00172-2292-60", "quantity": "6g" },
        { "name": "Clonidine 0.2%", "ndc": "00054-0276-25", "quantity": "0.2g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 2,
      "note": "Compound containing controlled substance (Ketamine - Schedule III)"
    },
    {
      "writtenDescription": "Testosterone 200mg/ml injection",
      "quantity": 10,
      "sig": "Inject 1ml intramuscularly every 2 weeks",
      "daysSupply": 60,
      "providedNDC": "00574-0825-10",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 5,
      "note": "Schedule III controlled substance"
    },
    {
      "writtenDescription": "Phentermine 37.5mg capsule",
      "quantity": 30,
      "sig": "Take 1 capsule daily before breakfast",
      "daysSupply": 30,
      "providedNDC": "43063-0196-30",
      "dawCode": "0",
      "fillNumber": "06",
      "refillsAuthorized": 5,
      "note": "Schedule IV - refill count exceeds 5"
    },
    {
      "writtenDescription": "Baclofen 20mg / Ketoprofen 20mg / Cyclobenzaprine 2mg gel",
      "quantity": 30,
      "sig": "Apply to affected area 3 times daily",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Baclofen 20mg", "ndc": "00093-0832-01", "quantity": "20g" },
        { "name": "Ketoprofen 20mg", "ndc": "00168-0214-20", "quantity": "20g" },
        { "name": "Cyclobenzaprine 2mg", "ndc": "00781-1797-02", "quantity": "2g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 3,
      "note": "Triple-ingredient muscle relaxant compound"
    },
    {
      "writtenDescription": "Promethazine 6.25mg / Codeine 10mg syrup",
      "quantity": 120,
      "sig": "Take 5ml every 4-6 hours as needed for cough",
      "daysSupply": 10,
      "providedNDC": "00591-0817-16",
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 0,
      "note": "Schedule V controlled substance"
    },
    {
      "writtenDescription": "Estradiol 0.1% / Estriol 0.25% / Progesterone 2% cream",
      "quantity": 30,
      "sig": "Apply 1g intravaginally daily at bedtime",
      "daysSupply": 30,
      "providedNDC": "99999-9999-99",
      "compoundIngredients": [
        { "name": "Estradiol 0.1%", "ndc": "51672-4018-01", "quantity": "0.1g" },
        { "name": "Estriol 0.25%", "ndc": "51672-4019-01", "quantity": "0.25g" },
        { "name": "Progesterone 2%", "ndc": "51672-4069-01", "quantity": "2g" }
      ],
      "dawCode": "0",
      "fillNumber": "00",
      "refillsAuthorized": 11,
      "note": "Hormone replacement compound"
    }
  ]
}
```

---

## Enhanced Review UI for Controlled Substances

**File: `src/routes/review/+page.svelte`** (Add controlled substance alerts)

Add after DAW/refill section:

```svelte
<!-- Controlled Substance Alert -->
{#if currentPrescription.is_controlled_substance}
  <div class="controlled-alert">
    <div class="alert-header">
      🔒 CONTROLLED SUBSTANCE - Schedule {currentPrescription.dea_schedule}
    </div>
    <div class="alert-body">
      <p><strong>Additional Requirements:</strong></p>
      <ul>
        <li>Verify prescriber DEA license</li>
        <li>Patient ID verification required</li>
        <li>Secure storage compliance</li>
        {#if currentPrescription.dea_schedule === 'II'}
          <li><strong>NO REFILLS ALLOWED</strong> (Schedule II)</li>
        {:else}
          <li>Max 5 refills within 6 months (Schedule {currentPrescription.dea_schedule})</li>
        {/if}
      </ul>
      <p class="manual-review-note">
        ⚠️ <strong>Manual review required</strong> even for perfect matches
      </p>
    </div>
  </div>
{/if}

<!-- Compound Alert -->
{#if currentPrescription.is_compound}
  <div class="compound-alert">
    <div class="alert-header">
      🟦 COMPOUND PRESCRIPTION
    </div>
    <div class="alert-body">
      <p><strong>Ingredients:</strong></p>
      <table class="ingredients-table">
        <thead>
          <tr>
            <th>Ingredient</th>
            <th>NDC</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {#each JSON.parse(currentPrescription.compound_ingredients || '[]') as ingredient}
            <tr>
              <td>{ingredient.name}</td>
              <td>{ingredient.ndc}</td>
              <td class="status-{ingredient.status}">
                {ingredient.status.toUpperCase()}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="manual-review-note">
        ⚠️ <strong>Manual review required</strong> - verify all ingredients and compounding feasibility
      </p>
    </div>
  </div>
{/if}
```

Add styles:

```svelte
<style>
  /* Existing styles... */

  .controlled-alert {
    background: #fff3e0;
    border: 2px solid #ff9800;
    border-radius: 8px;
    margin: 1rem 0;
    overflow: hidden;
  }

  .compound-alert {
    background: #e3f2fd;
    border: 2px solid #2196f3;
    border-radius: 8px;
    margin: 1rem 0;
    overflow: hidden;
  }

  .alert-header {
    background: rgba(0, 0, 0, 0.05);
    padding: 0.75rem 1rem;
    font-weight: 600;
    font-size: 1rem;
  }

  .alert-body {
    padding: 1rem;
  }

  .alert-body ul {
    margin: 0.5rem 0;
    padding-left: 1.5rem;
  }

  .alert-body li {
    margin: 0.25rem 0;
  }

  .manual-review-note {
    margin-top: 1rem;
    padding: 0.75rem;
    background: rgba(255, 255, 255, 0.7);
    border-radius: 4px;
    font-weight: 500;
  }

  .ingredients-table {
    width: 100%;
    margin-top: 0.5rem;
    border-collapse: collapse;
  }

  .ingredients-table th,
  .ingredients-table td {
    padding: 0.5rem;
    text-align: left;
    border-bottom: 1px solid rgba(0, 0, 0, 0.1);
  }

  .ingredients-table th {
    font-weight: 600;
  }

  .status-active {
    color: #2e7d32;
    font-weight: 600;
  }

  .status-obsolete,
  .status-invalid {
    color: #c62828;
    font-weight: 600;
  }
</style>
```

---

## Update Load Demo Data

**File: `src/routes/api/demo/load/+server.ts`** (Update to handle Phase 3 data)

```typescript
// Combine all phase data
import phase1Data from '$lib/data/demo-phase1.json';
import phase2Data from '$lib/data/demo-phase2.json';
import phase3Data from '$lib/data/demo-phase3.json';

const allDemoData = [
  ...phase1Data.prescriptions,
  ...phase2Data.prescriptions,
  ...phase3Data.prescriptions,
];

// In the loop, handle compound ingredients:
const result = await query(
  `INSERT INTO prescriptions (
    user_id, batch_id, status,
    written_description, quantity, sig, days_supply, provided_ndc,
    daw_code, fill_number, refills_authorized,
    is_compound, compound_ingredients,
    is_controlled_substance, dea_schedule,
    calculated_ndc, calculated_details, provided_details,
    match_type, severity, comparison_notes
  ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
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
    validation.isCompound,
    validation.compoundIngredients ? JSON.stringify(validation.compoundIngredients) : null,
    validation.isControlledSubstance,
    validation.deaSchedule || null,
    validation.calculatedNDC,
    JSON.stringify(validation.calculatedDetails),
    JSON.stringify(validation.providedDetails),
    validation.matchType,
    validation.severity,
    validation.comparisonNotes,
  ]
);
```

---

## Success Criteria

✅ **Phase 3 is complete when:**

1. Demo data expanded to 60 prescriptions (20 new: 10 controlled, 10 compounds)
2. Controlled substances detected via DEA schedule lookup
3. **All controlled substances route to manual review** (even perfect matches)
4. Schedule II refill attempts flagged as CRITICAL
5. Compound indicator NDC (99999-9999-99) recognized
6. Compound ingredients validated individually
7. Review UI shows controlled substance alerts with DEA requirements
8. Review UI shows compound ingredient table with status
9. Compounds with controlled ingredients detected
10. Obsolete compound ingredients flagged as CRITICAL

---

## Next Phase

Proceed to **Phase 4: Batch Processing** to add:
- Expand demo data to 100 prescriptions
- Batch summary view with filters
- Navigate between prescriptions efficiently
- Quantity calculator implementation
- Performance optimization
