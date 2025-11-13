# Demo Data Specification

## Overview

Generate batches of 100 demo prescriptions that comprehensively test all system capabilities and edge cases.

## Distribution Requirements

### Match Status Distribution (Minimum 3 each)

| Status               | Count | Description                                        |
| -------------------- | ----- | -------------------------------------------------- |
| Perfect Match        | 30    | Calculated and provided NDCs match exactly         |
| Near Match           | 15    | Same drug, different manufacturer (AB-rated)       |
| Partial Match        | 20    | Same drug, brand vs generic or package differences |
| Mismatch             | 10    | Different drugs entirely                           |
| Invalid/Obsolete NDC | 5     | Provided NDC not found or discontinued             |
| Compound             | 10    | Compound medications requiring special handling    |
| Controlled Substance | 10    | DEA scheduled substances                           |

**Total: 100 prescriptions**

### DAW Code Distribution

| DAW Code | Count | Description                    | Scenarios                |
| -------- | ----- | ------------------------------ | ------------------------ |
| 0        | 40    | No product selection indicated | Mix of all match types   |
| 1        | 15    | Substitution NOT allowed       | 5 perfect, 10 violations |
| 2        | 10    | Patient requested product      | Various matches          |
| 3        | 10    | Pharmacist selected            | Various matches          |
| 4        | 5     | Generic not in stock           | Brand dispensed          |
| 5        | 5     | Brand as generic               | Various                  |
| 7        | 5     | Brand mandated by law          | Mix with violations      |
| 8-9      | 10    | Other scenarios                | Various                  |

### Refill Status Distribution

| Refill Status         | Count | Description                         |
| --------------------- | ----- | ----------------------------------- |
| New Rx (00)           | 60    | First fill                          |
| Valid Refill (01-99)  | 30    | Authorized refills within limit     |
| Refill Exceeded       | 5     | Refill number exceeds authorization |
| C-II Refill Violation | 5     | Schedule II with refill (illegal)   |

### Controlled Substance Distribution

| DEA Schedule | Count | Description                   | Refill Rules            |
| ------------ | ----- | ----------------------------- | ----------------------- |
| Schedule II  | 5     | Oxycodone, Adderall, Morphine | No refills allowed      |
| Schedule III | 3     | Hydrocodone, Codeine combos   | Max 5 refills, 6 months |
| Schedule IV  | 2     | Alprazolam, Tramadol          | Max 5 refills, 6 months |

### Special Combinations (Edge Cases)

- Compound with controlled substance ingredient: 2
- DAW 1 with mismatch (critical violation): 5
- DAW 7 with generic provided (critical): 3
- Controlled substance with NDC mismatch: 3
- Compound with one obsolete ingredient: 2
- Refill exceeded + controlled substance: 2

## Prescription Data Structure

```typescript
interface DemoPrescription {
	id: string; // RX001-RX100
	writtenDescription: string; // "Lisinopril 10mg tablet"
	quantity: number; // 30
	sig: string; // "Take 1 tablet daily"
	daysSupply: number; // 30
	providedNDC?: string; // "68180-0513-01" or "99999-9999-99"

	// Modifiers
	dawCode: string; // "0", "1", "2", etc.
	fillNumber: string; // "00" = new, "01"-"99" = refill
	refillsAuthorized: number; // 0-99
	prescriptionOrigin: string; // "1"=written, "2"=phone, "3"=electronic, "4"=fax

	// Special flags
	isCompound: boolean;
	compoundIngredients?: Array<{
		name: string;
		ndc: string;
		quantity: string;
	}>;

	isControlledSubstance: boolean;
	deaSchedule?: string; // "II", "III", "IV", "V"

	// Testing metadata (not displayed to user)
	expectedOutcome: string; // What the system should detect
	testingNotes?: string; // Why this case is important
}
```

## Sample Prescriptions by Category

### 1. Perfect Matches (30 total)

```json
{
	"id": "RX001",
	"writtenDescription": "Lisinopril 10mg tablet",
	"quantity": 30,
	"sig": "Take 1 tablet by mouth once daily",
	"daysSupply": 30,
	"providedNDC": "68180-0513-01",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 3,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "perfect_match_auto_approve"
}
```

### 2. DAW 1 Violation (Critical)

```json
{
	"id": "RX015",
	"writtenDescription": "Lipitor 20mg tablet",
	"quantity": 30,
	"sig": "Take 1 tablet daily",
	"daysSupply": 30,
	"providedNDC": "00093-7303-56",
	"dawCode": "1",
	"fillNumber": "00",
	"refillsAuthorized": 5,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "critical_daw1_brand_required_generic_provided",
	"testingNotes": "Prescriber mandated brand (Lipitor) but generic Atorvastatin provided"
}
```

### 3. Controlled Substance - Schedule II (No Refills)

```json
{
	"id": "RX035",
	"writtenDescription": "Oxycodone 5mg tablet",
	"quantity": 60,
	"sig": "Take 1 tablet every 6 hours as needed for pain",
	"daysSupply": 10,
	"providedNDC": "00406-0505-01",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 0,
	"prescriptionOrigin": "1",
	"isCompound": false,
	"isControlledSubstance": true,
	"deaSchedule": "II",
	"expectedOutcome": "controlled_II_perfect_match_extra_scrutiny"
}
```

### 4. Schedule II Refill Violation (Critical)

```json
{
	"id": "RX036",
	"writtenDescription": "Adderall 10mg tablet",
	"quantity": 30,
	"sig": "Take 1 tablet twice daily",
	"daysSupply": 15,
	"providedNDC": "00555-0768-02",
	"dawCode": "0",
	"fillNumber": "01",
	"refillsAuthorized": 0,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": true,
	"deaSchedule": "II",
	"expectedOutcome": "critical_schedule_II_refill_not_allowed",
	"testingNotes": "Schedule II controlled substances cannot have refills"
}
```

### 5. Compound Medication

```json
{
	"id": "RX050",
	"writtenDescription": "Lidocaine 5% / Ketoprofen 10% / Cyclobenzaprine 2% topical cream",
	"quantity": 30,
	"sig": "Apply to affected area 3-4 times daily",
	"daysSupply": 30,
	"providedNDC": "99999-9999-99",
	"compoundIngredients": [
		{
			"name": "Lidocaine 5%",
			"ndc": "00186-0125-05",
			"quantity": "5g"
		},
		{
			"name": "Ketoprofen 10%",
			"ndc": "00168-0214-10",
			"quantity": "10g"
		},
		{
			"name": "Cyclobenzaprine 2%",
			"ndc": "00781-1797-01",
			"quantity": "2g"
		}
	],
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 2,
	"prescriptionOrigin": "3",
	"isCompound": true,
	"isControlledSubstance": false,
	"expectedOutcome": "compound_manual_review_all_ingredients_valid"
}
```

### 6. Compound with Obsolete Ingredient

```json
{
	"id": "RX051",
	"writtenDescription": "Custom pain gel compound",
	"quantity": 60,
	"sig": "Apply twice daily",
	"daysSupply": 30,
	"providedNDC": "99999-9999-99",
	"compoundIngredients": [
		{
			"name": "Diclofenac 3%",
			"ndc": "12345-678-90",
			"quantity": "3g"
		},
		{
			"name": "Menthol 5%",
			"ndc": "00168-0215-05",
			"quantity": "5g"
		}
	],
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 1,
	"prescriptionOrigin": "3",
	"isCompound": true,
	"isControlledSubstance": false,
	"expectedOutcome": "critical_compound_obsolete_ingredient",
	"testingNotes": "First ingredient NDC is obsolete"
}
```

### 7. Compound with Controlled Substance

```json
{
	"id": "RX052",
	"writtenDescription": "Hydrocodone 10mg/Acetaminophen 325mg with Promethazine suspension",
	"quantity": 120,
	"sig": "Take 5ml every 4-6 hours as needed",
	"daysSupply": 10,
	"providedNDC": "99999-9999-99",
	"compoundIngredients": [
		{
			"name": "Hydrocodone/APAP",
			"ndc": "00406-0365-01",
			"quantity": "100ml"
		},
		{
			"name": "Promethazine",
			"ndc": "00591-3547-16",
			"quantity": "20ml"
		}
	],
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 0,
	"prescriptionOrigin": "1",
	"isCompound": true,
	"isControlledSubstance": true,
	"deaSchedule": "III",
	"expectedOutcome": "compound_controlled_substance_special_handling",
	"testingNotes": "Compound containing Schedule III controlled substance"
}
```

### 8. Near Match - Different Manufacturer (AB-Rated)

```json
{
	"id": "RX065",
	"writtenDescription": "Lisinopril 10mg tablet",
	"quantity": 90,
	"sig": "1 po qd",
	"daysSupply": 90,
	"providedNDC": "69238-1640-01",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 3,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "near_match_same_drug_different_manufacturer",
	"testingNotes": "Accord vs Amneal - both AB-rated generics"
}
```

### 9. Partial Match - Brand vs Generic

```json
{
	"id": "RX070",
	"writtenDescription": "Atorvastatin 20mg tablet",
	"quantity": 30,
	"sig": "Take 1 tablet daily",
	"daysSupply": 30,
	"providedNDC": "00071-0155-23",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 11,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "partial_match_generic_written_brand_provided",
	"testingNotes": "Generic written, brand Lipitor provided - AB-rated but cost difference"
}
```

### 10. Complete Mismatch - Wrong Drug

```json
{
	"id": "RX080",
	"writtenDescription": "Metformin 500mg tablet",
	"quantity": 60,
	"sig": "Take 1 tablet twice daily with meals",
	"daysSupply": 30,
	"providedNDC": "00093-1111-99",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 5,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "critical_mismatch_completely_different_drug",
	"testingNotes": "Prescribed Metformin but NDC is for different medication"
}
```

### 11. Obsolete NDC

```json
{
	"id": "RX090",
	"writtenDescription": "Amlodipine 5mg tablet",
	"quantity": 30,
	"sig": "1 daily",
	"daysSupply": 30,
	"providedNDC": "12345-678-90",
	"dawCode": "0",
	"fillNumber": "00",
	"refillsAuthorized": 6,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "critical_obsolete_ndc_replacement_needed",
	"testingNotes": "NDC discontinued, system should suggest active alternative"
}
```

### 12. Refill Exceeded

```json
{
	"id": "RX095",
	"writtenDescription": "Losartan 50mg tablet",
	"quantity": 30,
	"sig": "Take 1 tablet daily",
	"daysSupply": 30,
	"providedNDC": "00378-0124-93",
	"dawCode": "0",
	"fillNumber": "07",
	"refillsAuthorized": 5,
	"prescriptionOrigin": "3",
	"isCompound": false,
	"isControlledSubstance": false,
	"expectedOutcome": "warning_refill_count_exceeded",
	"testingNotes": "Attempting 7th refill but only 5 authorized"
}
```

## UI Display Requirements for Each Type

### Compound Prescriptions

Display special "Compound" badge and show ingredient list with validation status for each ingredient.

### Controlled Substances

Display DEA schedule badge, show refill restrictions, highlight security requirements.

### DAW Code Violations

Clear red alert when DAW 1 or 7 with substitution, yellow warning for other DAW codes with notes.

### Refill Issues

Flag exceeded refills, illegal C-II refills, show authorized vs actual refill count.

## Testing Coverage Matrix

| Match Status | DAW 0 | DAW 1 | DAW 7 | Compound | C-II | C-III/IV | Refill Issue |
| ------------ | ----- | ----- | ----- | -------- | ---- | -------- | ------------ |
| Perfect      | ✓     | ✓     | ✓     | ✓        | ✓    | ✓        | -            |
| Near Match   | ✓     | ✓     | -     | -        | ✓    | ✓        | -            |
| Partial      | ✓     | ✓     | ✓     | -        | -    | ✓        | ✓            |
| Mismatch     | ✓     | ✓     | ✓     | -        | ✓    | -        | -            |
| Invalid NDC  | ✓     | -     | -     | ✓        | -    | -        | -            |

## Generation Strategy

1. **Create base dataset**: 100 prescriptions with common medications
2. **Assign match statuses**: Distribute per requirements
3. **Layer DAW codes**: Assign codes across match types
4. **Add special cases**: Compounds, controlled substances
5. **Introduce errors**: Mismatches, obsolete NDCs, refill issues
6. **Validate coverage**: Ensure all edge cases represented

## Real NDC Examples to Use

### Common Medications (Valid NDCs)

- Lisinopril 10mg: 68180-0513-01 (Accord Healthcare)
- Lisinopril 10mg: 69238-1640-01 (Amneal Pharmaceuticals)
- Atorvastatin 20mg: 00093-7303-56 (Teva - Generic)
- Lipitor 20mg: 00071-0155-23 (Pfizer - Brand)
- Metformin 500mg: 00093-7214-01 (Teva)
- Amlodipine 5mg: 00378-6381-93 (Mylan)

### Controlled Substances (Valid NDCs)

- Oxycodone 5mg: 00406-0505-01 (Schedule II)
- Adderall 10mg: 00555-0768-02 (Schedule II)
- Hydrocodone/APAP: 00406-0365-01 (Schedule III)
- Alprazolam 1mg: 00228-2063-11 (Schedule IV)

### Compound Ingredients (Valid NDCs)

- Lidocaine 5%: 00186-0125-05
- Ketoprofen 10%: 00168-0214-10
- Cyclobenzaprine 2%: 00781-1797-01

### Obsolete NDCs (For Testing)

- 12345-678-90 (Fictional obsolete)
- 99999-8888-77 (Fictional invalid)

---

**Document Version**: 1.0
**Last Updated**: 2025-11-12
**Status**: Ready for Implementation
