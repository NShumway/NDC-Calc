import { lookupNDC, type NDCProduct } from '../apis/fda';

/**
 * CENTRALIZED PRESCRIPTION VALIDATION MODULE
 *
 * This is the SINGLE SOURCE OF TRUTH for all prescription validation logic.
 * All validation checks - for auto-approval, UI display, and manual review - use these functions.
 * DO NOT duplicate validation logic elsewhere in the codebase.
 */

export interface PrescriptionData {
	drug_description: string;
	drug_coded_ndc: string | null;
	quantity: number;
	quantity_unit: string;
	days_supply: number | null;
	refills_authorized: number | null; // Can be null to test missing refills validation
	sig_text: string;
	written_date: Date | null; // Can be null to test missing date validation
}

// Re-export for use in other modules
export type FDAProduct = NDCProduct;

export interface ValidationResult {
	// What we validated against
	validated_ndc: string | null;
	validated_product: FDAProduct | null;

	// Match analysis
	match_type: 'perfect' | 'partial_match' | 'mismatch' | 'invalid_ndc' | 'missing_ndc';
	severity: 'valid' | 'warning' | 'critical';
	comparison_notes: string[];

	// Auto-approval decision
	status: 'auto_approved' | 'needs_review';
	review_reasons: string[];
}

/**
 * Main validation function - validates prescription against FDA database
 * Returns complete validation result including auto-approval decision
 */
/**
 * Helper to escalate severity: critical > warning > valid
 * Once a check sets severity to critical, it stays critical
 */
function escalateSeverity(
	current: ValidationResult['severity'],
	newSeverity: ValidationResult['severity']
): ValidationResult['severity'] {
	if (current === 'critical' || newSeverity === 'critical') return 'critical';
	if (current === 'warning' || newSeverity === 'warning') return 'warning';
	return 'valid';
}

export async function validatePrescription(
	prescription: PrescriptionData
): Promise<ValidationResult> {
	const result: ValidationResult = {
		validated_ndc: null,
		validated_product: null,
		match_type: 'missing_ndc',
		severity: 'valid', // Start as valid, escalate as issues are found
		comparison_notes: [],
		status: 'needs_review',
		review_reasons: [],
	};

	// Check 1: Must have written date (NCPDP SCRIPT required field)
	if (!prescription.written_date) {
		result.severity = escalateSeverity(result.severity, 'critical');
		result.comparison_notes.push(
			'❌ CRITICAL: Written date missing (required by NCPDP SCRIPT standard)'
		);
		result.review_reasons.push('Missing written date - invalid prescription');
	}

	// Check 2: Must have refills authorized (NCPDP SCRIPT required field)
	if (prescription.refills_authorized === null || prescription.refills_authorized === undefined) {
		result.severity = escalateSeverity(result.severity, 'critical');
		result.comparison_notes.push(
			'❌ CRITICAL: Refills authorized missing (required by NCPDP SCRIPT standard)'
		);
		result.review_reasons.push('Missing refills authorized - invalid prescription');
	}

	// Check 3: Must have NDC provided
	if (!prescription.drug_coded_ndc) {
		result.match_type = 'missing_ndc';
		result.severity = escalateSeverity(result.severity, 'critical');
		result.comparison_notes.push('❌ No NDC provided in prescription');
		result.review_reasons.push('No NDC code provided');
		return result;
	}

	// Check 4: Lookup NDC in FDA database
	const fdaProduct = await lookupNDC(prescription.drug_coded_ndc);
	if (!fdaProduct) {
		result.match_type = 'invalid_ndc';
		result.severity = escalateSeverity(result.severity, 'critical');
		result.comparison_notes.push(`❌ NDC ${prescription.drug_coded_ndc} not found in FDA database`);
		result.review_reasons.push('Invalid NDC code');
		return result;
	}

	result.validated_ndc = fdaProduct.product_ndc;
	result.validated_product = fdaProduct;

	// Check 5: Controlled substance = always needs manual review
	if (fdaProduct.dea_schedule) {
		result.match_type = 'perfect'; // Might still be perfect match, but needs review
		result.severity = escalateSeverity(result.severity, 'warning');
		result.comparison_notes.push(`⚠️ CONTROLLED SUBSTANCE - Schedule ${fdaProduct.dea_schedule}`);
		result.comparison_notes.push(
			`   Requires manual pharmacist review regardless of match quality`
		);
		result.review_reasons.push(`Controlled substance (Schedule ${fdaProduct.dea_schedule})`);
	}

	// Check 6: Product must be active/marketed
	const productActiveCheck = isProductActive(fdaProduct);
	if (!productActiveCheck.valid) {
		result.severity = escalateSeverity(result.severity, 'critical');
		result.comparison_notes.push(`❌ ${productActiveCheck.message}`);
		result.review_reasons.push(productActiveCheck.message);
	}

	// Check 7: Prescription must not be expired (only if written_date exists)
	if (prescription.written_date) {
		const expirationCheck = checkPrescriptionExpiration(prescription.written_date);
		if (!expirationCheck.valid) {
			result.severity = escalateSeverity(result.severity, 'critical');
			result.comparison_notes.push(`❌ ${expirationCheck.message}`);
			result.review_reasons.push(expirationCheck.message);
		}
	}

	// Check 8: Compare drug description to FDA product
	const matchAnalysis = analyzeDrugMatch(prescription.drug_description, fdaProduct);
	result.match_type = matchAnalysis.match_type;
	result.comparison_notes.push(...matchAnalysis.notes);

	if (matchAnalysis.match_type !== 'perfect') {
		const matchSeverity = matchAnalysis.match_type === 'partial_match' ? 'warning' : 'critical';
		result.severity = escalateSeverity(result.severity, matchSeverity);
		result.review_reasons.push(
			matchAnalysis.mismatch_reason || 'Drug description does not match NDC'
		);
	}

	// Check 9: Validate quantity/duration math
	const mathCheck = validateQuantityMath(prescription);
	if (!mathCheck.valid) {
		result.severity = escalateSeverity(result.severity, 'warning');
		result.comparison_notes.push(`⚠️ ${mathCheck.message}`);
		result.review_reasons.push(mathCheck.message);
	}

	// Check 10: Validate refills are reasonable (only if refills_authorized exists)
	if (prescription.refills_authorized !== null && prescription.refills_authorized !== undefined) {
		const refillCheck = validateRefills(prescription.refills_authorized);
		if (!refillCheck.valid) {
			result.severity = escalateSeverity(result.severity, 'warning');
			result.comparison_notes.push(`⚠️ ${refillCheck.message}`);
			result.review_reasons.push(refillCheck.message);
		}
	}

	// Final decision: Auto-approve only if ALL checks pass
	if (result.review_reasons.length === 0) {
		result.status = 'auto_approved';
		result.severity = 'valid';
		result.comparison_notes.unshift(
			`✅ PERFECT MATCH - Auto-approved`,
			`   Written: "${prescription.drug_description}"`,
			`   FDA Product: "${fdaProduct.generic_name} ${fdaProduct.dosage_form}"`,
			`   All validation checks passed`
		);
	} else {
		result.status = 'needs_review';
	}

	return result;
}

/**
 * Analyze if drug description matches FDA product
 */
function analyzeDrugMatch(
	description: string,
	fdaProduct: FDAProduct
): { match_type: ValidationResult['match_type']; notes: string[]; mismatch_reason?: string } {
	const notes: string[] = [];

	if (!fdaProduct.generic_name) {
		return {
			match_type: 'invalid_ndc',
			notes: ['FDA record exists but missing generic drug name'],
			mismatch_reason: 'Incomplete FDA record',
		};
	}

	const writtenDrugName = description.toLowerCase().trim();
	const fdaFullName = `${fdaProduct.generic_name} ${fdaProduct.dosage_form}`.toLowerCase().trim();

	// Normalize formatting only (not pharmaceutical content)
	const normalizeFormatting = (name: string): string => {
		return name
			.replace(/\s+/g, ' ')
			.replace(/\s+(oral\s+)?(capsule|tablet|cap|tab)s?$/i, '')
			.trim()
			.toLowerCase();
	};

	const normalizedWritten = normalizeFormatting(writtenDrugName);
	const normalizedFDA = normalizeFormatting(fdaFullName);

	// Exact match
	if (normalizedWritten === normalizedFDA) {
		notes.push(
			`✓ Drug description matches FDA product`,
			`  Written: "${description}"`,
			`  FDA Product: "${fdaProduct.generic_name} ${fdaProduct.dosage_form}"`
		);
		return { match_type: 'perfect', notes };
	}

	// Partial match (one contains the other)
	const writtenInFDA = normalizedFDA.includes(normalizedWritten);
	const fdaInWritten = normalizedWritten.includes(normalizedFDA);

	if (writtenInFDA || fdaInWritten) {
		notes.push(
			`⚠️ PARTIAL MATCH - Review required`,
			`  Written: "${description}"`,
			`  FDA Product: "${fdaProduct.generic_name} ${fdaProduct.dosage_form}"`,
			`  Possible reasons: Missing salt form, missing dosage, or different specificity`
		);
		return { match_type: 'partial_match', notes, mismatch_reason: 'Partial description match' };
	}

	// Complete mismatch
	notes.push(
		`❌ MISMATCH - Different drugs`,
		`  Written: "${description}"`,
		`  FDA Product: "${fdaProduct.generic_name} ${fdaProduct.dosage_form}"`,
		`  These appear to be completely different medications`
	);
	return { match_type: 'mismatch', notes, mismatch_reason: 'Drug name mismatch' };
}

/**
 * Validate quantity/duration/dosing math
 */
function validateQuantityMath(prescription: PrescriptionData): { valid: boolean; message: string } {
	// If no days_supply provided, can't validate
	if (!prescription.days_supply) {
		return {
			valid: false,
			message: 'Days supply not provided - cannot validate quantity math',
		};
	}

	// Parse SIG to extract doses per day
	const dosesPerDay = parseDosesPerDay(prescription.sig_text);
	if (!dosesPerDay) {
		return {
			valid: false,
			message: 'Could not parse dosing frequency from SIG - manual review required',
		};
	}

	// Calculate expected quantity
	const expectedQuantity = dosesPerDay * prescription.days_supply;
	const tolerance = 0.1; // 10% tolerance
	const minExpected = expectedQuantity * (1 - tolerance);
	const maxExpected = expectedQuantity * (1 + tolerance);

	if (prescription.quantity < minExpected || prescription.quantity > maxExpected) {
		return {
			valid: false,
			message: `Quantity/duration math doesn't match: ${prescription.quantity} ${prescription.quantity_unit} for ${prescription.days_supply} days at ${dosesPerDay}/day (expected ~${expectedQuantity})`,
		};
	}

	return { valid: true, message: 'Quantity math validated' };
}

/**
 * Parse SIG text to extract doses per day
 * Returns null if cannot parse
 */
function parseDosesPerDay(sig: string): number | null {
	const sigLower = sig.toLowerCase();

	// Common patterns
	const patterns = [
		// "Take 1 tablet once daily"
		{
			regex: /take\s*(\d+)\s*(tablet|capsule|cap|tab)s?\s*once\s*(daily|per day|a day)/i,
			multiplier: 1,
		},
		// "Take 1 tablet twice daily"
		{
			regex: /take\s*(\d+)\s*(tablet|capsule|cap|tab)s?\s*twice\s*(daily|per day|a day)/i,
			multiplier: 2,
		},
		// "Take 1 tablet three times daily"
		{
			regex: /take\s*(\d+)\s*(tablet|capsule|cap|tab)s?\s*three times\s*(daily|per day|a day)/i,
			multiplier: 3,
		},
		// "Take 1 tablet 2 times daily"
		{
			regex: /take\s*(\d+)\s*(tablet|capsule|cap|tab)s?\s*(\d+)\s*times?\s*(daily|per day|a day)/i,
			multiplier: 1,
		},
		// "1 tablet once daily"
		{ regex: /(\d+)\s*(tablet|capsule|cap|tab)s?\s*once\s*(daily|per day|a day)/i, multiplier: 1 },
		// "1 tablet twice daily"
		{ regex: /(\d+)\s*(tablet|capsule|cap|tab)s?\s*twice\s*(daily|per day|a day)/i, multiplier: 2 },
		// "1 tablet three times daily"
		{
			regex: /(\d+)\s*(tablet|capsule|cap|tab)s?\s*three times\s*(daily|per day|a day)/i,
			multiplier: 3,
		},
		// "Take 1 once daily"
		{ regex: /take\s*(\d+)\s*once\s*(daily|per day|a day)/i, multiplier: 1 },
		// "Take 1 twice daily"
		{ regex: /take\s*(\d+)\s*twice\s*(daily|per day|a day)/i, multiplier: 2 },
		// "Take 1 three times daily"
		{ regex: /take\s*(\d+)\s*three times\s*(daily|per day|a day)/i, multiplier: 3 },
	];

	for (const pattern of patterns) {
		const match = sigLower.match(pattern.regex);
		if (match) {
			const quantityPerDose = parseInt(match[1]); // e.g., "1" from "Take 1 tablet"

			// If there's a numeric frequency in the match (e.g., "2 times daily")
			if (match[3] && /^\d+$/.test(match[3])) {
				const frequency = parseInt(match[3]);
				return quantityPerDose * frequency;
			}
			// Otherwise use the multiplier (once=1, twice=2, three times=3)
			else if (pattern.multiplier !== undefined) {
				return quantityPerDose * pattern.multiplier;
			}
		}
	}

	// If we can't parse, return null
	return null;
}

/**
 * Check if product is actively marketed
 */
function isProductActive(product: FDAProduct): { valid: boolean; message: string } {
	// Check if product listing has expired
	if (product.listing_expiration_date) {
		const expirationDate = new Date(
			product.listing_expiration_date.substring(0, 4) +
				'-' +
				product.listing_expiration_date.substring(4, 6) +
				'-' +
				product.listing_expiration_date.substring(6, 8)
		);
		const now = new Date();

		if (expirationDate < now) {
			return {
				valid: false,
				message: `Product listing expired on ${product.listing_expiration_date}`,
			};
		}
	}

	// Product is active (has valid NDC and hasn't expired)
	return { valid: true, message: 'Product is actively marketed' };
}

/**
 * Check if prescription has expired
 */
function checkPrescriptionExpiration(writtenDate: Date): { valid: boolean; message: string } {
	const now = new Date();
	const ageInDays = Math.floor((now.getTime() - writtenDate.getTime()) / (1000 * 60 * 60 * 24));

	// Standard prescriptions expire after 12 months
	const maxAgeDays = 365;

	if (ageInDays > maxAgeDays) {
		return {
			valid: false,
			message: `Prescription expired (written ${ageInDays} days ago, max ${maxAgeDays} days)`,
		};
	}

	return { valid: true, message: 'Prescription is current' };
}

/**
 * Validate refills are reasonable
 */
function validateRefills(refills: number): { valid: boolean; message: string } {
	// More than 11 refills seems excessive (would be 12+ fills = 1+ year supply)
	if (refills > 11) {
		return {
			valid: false,
			message: `Unusually high number of refills: ${refills}`,
		};
	}

	return { valid: true, message: 'Refills validated' };
}

/**
 * Helper to get display-friendly status for UI
 */
export function getStatusDisplay(result: ValidationResult): {
	status: string;
	color: 'green' | 'yellow' | 'red';
	icon: string;
} {
	if (result.status === 'auto_approved') {
		return {
			status: 'Auto-Approved',
			color: 'green',
			icon: '✓',
		};
	}

	if (result.severity === 'critical') {
		return {
			status: 'Needs Review - Critical',
			color: 'red',
			icon: '✗',
		};
	}

	return {
		status: 'Needs Review - Warning',
		color: 'yellow',
		icon: '⚠',
	};
}
