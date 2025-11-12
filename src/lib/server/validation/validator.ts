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
