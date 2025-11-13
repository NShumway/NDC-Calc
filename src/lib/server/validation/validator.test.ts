import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validatePrescription, type PrescriptionData, type FDAProduct } from './validator';
import * as fdaApi from '../apis/fda';

// Mock the FDA API
vi.mock('../apis/fda', () => ({
	lookupNDC: vi.fn(),
}));

describe('Prescription Validator', () => {
	const mockFDAProduct: FDAProduct = {
		product_ndc: '42291-824',
		generic_name: 'Metformin Hydrochloride',
		brand_name: 'Glucophage',
		dosage_form: 'TABLET',
		route: ['ORAL'],
		product_type: 'HUMAN PRESCRIPTION DRUG',
		labeler_name: 'AvKARE LLC',
		active_ingredients: [
			{
				name: 'METFORMIN HYDROCHLORIDE',
				strength: '500 mg/1',
			},
		],
		marketing_status: 'Prescription',
		listing_expiration_date: undefined,
		dea_schedule: undefined,
	};

	const basePrescription: PrescriptionData = {
		drug_description: 'Metformin Hydrochloride TABLET',
		drug_coded_ndc: '42291-824',
		quantity: 60,
		quantity_unit: 'EA',
		days_supply: 30,
		refills_authorized: 3,
		sig_text: 'Take 1 tablet twice daily with meals',
		written_date: new Date(), // Use current date to avoid expiration
	};

	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(fdaApi.lookupNDC).mockResolvedValue(mockFDAProduct);
	});

	describe('Required Fields Validation', () => {
		it('should flag prescription with missing written_date as CRITICAL', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				written_date: null,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Missing written date - invalid prescription');
			expect(result.comparison_notes).toEqual(
				expect.arrayContaining([expect.stringContaining('CRITICAL: Written date missing')])
			);
		});

		it('should flag prescription with missing refills_authorized as CRITICAL', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				refills_authorized: null,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Missing refills authorized - invalid prescription');
			expect(result.comparison_notes).toEqual(
				expect.arrayContaining([expect.stringContaining('CRITICAL: Refills authorized missing')])
			);
		});

		it('should flag prescription missing both written_date and refills_authorized', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				written_date: null,
				refills_authorized: null,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons.length).toBeGreaterThanOrEqual(2);
			expect(result.review_reasons).toContain('Missing written date - invalid prescription');
			expect(result.review_reasons).toContain('Missing refills authorized - invalid prescription');
		});

		it('should accept prescription with refills_authorized = 0', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				refills_authorized: 0,
			};

			const result = await validatePrescription(prescription);

			// Should not flag missing refills (0 is valid)
			expect(result.review_reasons).not.toContain(
				'Missing refills authorized - invalid prescription'
			);
		});
	});

	describe('NDC Validation', () => {
		it('should flag prescription with no NDC as CRITICAL', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				drug_coded_ndc: null,
			};

			const result = await validatePrescription(prescription);

			expect(result.match_type).toBe('missing_ndc');
			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('No NDC code provided');
		});

		it('should flag prescription with invalid NDC as CRITICAL', async () => {
			vi.mocked(fdaApi.lookupNDC).mockResolvedValue(null);

			const prescription: PrescriptionData = {
				...basePrescription,
				drug_coded_ndc: '99999-999',
			};

			const result = await validatePrescription(prescription);

			expect(result.match_type).toBe('invalid_ndc');
			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Invalid NDC code');
		});
	});

	describe('Drug Description Matching', () => {
		it('should auto-approve prescription with perfect match', async () => {
			// Use all the same values as basePrescription which should already match
			const result = await validatePrescription(basePrescription);

			expect(result.match_type).toBe('perfect');
			expect(result.severity).toBe('valid');
			expect(result.status).toBe('auto_approved');
			expect(result.review_reasons).toHaveLength(0);
		});

		it('should flag partial match prescription for review', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				drug_description: 'Metformin tablet', // Missing "Hydrochloride" salt form
			};

			const result = await validatePrescription(prescription);

			expect(result.match_type).toBe('partial_match');
			expect(result.severity).toBe('warning');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Partial description match');
		});

		it('should flag complete mismatch as CRITICAL', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				drug_description: 'Lisinopril 10mg tablet', // Completely different drug
			};

			const result = await validatePrescription(prescription);

			expect(result.match_type).toBe('mismatch');
			expect(result.severity).toBe('critical');
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Drug name mismatch');
		});
	});

	describe('Controlled Substances', () => {
		it('should flag controlled substances for manual review', async () => {
			const controlledProduct: FDAProduct = {
				...mockFDAProduct,
				dea_schedule: 'CII',
			};
			vi.mocked(fdaApi.lookupNDC).mockResolvedValue(controlledProduct);

			const result = await validatePrescription(basePrescription);

			expect(result.status).toBe('needs_review');
			expect(result.review_reasons).toContain('Controlled substance (Schedule CII)');
			expect(result.comparison_notes).toEqual(
				expect.arrayContaining([expect.stringContaining('CONTROLLED SUBSTANCE - Schedule CII')])
			);
		});
	});

	describe('Product Status Validation', () => {
		it('should flag expired product listing', async () => {
			const expiredProduct: FDAProduct = {
				...mockFDAProduct,
				listing_expiration_date: '20200101', // Expired in 2020
			};
			vi.mocked(fdaApi.lookupNDC).mockResolvedValue(expiredProduct);

			const result = await validatePrescription(basePrescription);

			expect(result.severity).toBe('critical');
			expect(result.review_reasons).toEqual(
				expect.arrayContaining([expect.stringContaining('expired')])
			);
		});
	});

	describe('Prescription Expiration', () => {
		it('should flag prescription older than 365 days', async () => {
			const oldDate = new Date();
			oldDate.setDate(oldDate.getDate() - 400); // 400 days ago

			const prescription: PrescriptionData = {
				...basePrescription,
				written_date: oldDate,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('critical');
			expect(result.review_reasons).toEqual(
				expect.arrayContaining([expect.stringContaining('Prescription expired')])
			);
		});

		it('should accept prescription within 365 days', async () => {
			const recentDate = new Date();
			recentDate.setDate(recentDate.getDate() - 30); // 30 days ago

			const prescription: PrescriptionData = {
				...basePrescription,
				written_date: recentDate,
			};

			const result = await validatePrescription(prescription);

			// Should not have expiration in review reasons
			expect(result.review_reasons).not.toEqual(
				expect.arrayContaining([expect.stringContaining('expired')])
			);
		});
	});

	describe('Quantity/Duration Validation', () => {
		it('should flag prescription with incorrect quantity math', async () => {
			const recentDate = new Date();
			recentDate.setDate(recentDate.getDate() - 30); // Recent date to avoid expiration

			const prescription: PrescriptionData = {
				...basePrescription,
				quantity: 10, // Wrong: should be ~60 for 30 days at 2/day
				days_supply: 30,
				sig_text: 'Take 1 tablet twice daily',
				written_date: recentDate,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('warning');
			expect(result.review_reasons).toEqual(
				expect.arrayContaining([expect.stringContaining("Quantity/duration math doesn't match")])
			);
		});

		it('should accept prescription with correct quantity math', async () => {
			const recentDate = new Date();
			recentDate.setDate(recentDate.getDate() - 30); // Recent date to avoid expiration

			const prescription: PrescriptionData = {
				...basePrescription,
				quantity: 60, // Correct: 30 days at 2/day
				days_supply: 30,
				sig_text: 'Take 1 tablet twice daily',
				written_date: recentDate,
			};

			const result = await validatePrescription(prescription);

			// Should auto-approve since all checks pass
			expect(result.status).toBe('auto_approved');
			expect(result.review_reasons).toHaveLength(0);
		});

		it('should flag prescription missing days_supply', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				days_supply: null,
			};

			const result = await validatePrescription(prescription);

			expect(result.review_reasons).toEqual(
				expect.arrayContaining([expect.stringContaining('Days supply not provided')])
			);
		});
	});

	describe('Refills Validation', () => {
		it('should flag excessive refills (>11)', async () => {
			const recentDate = new Date();
			recentDate.setDate(recentDate.getDate() - 30); // Recent date to avoid expiration

			const prescription: PrescriptionData = {
				...basePrescription,
				refills_authorized: 15,
				written_date: recentDate,
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('warning');
			expect(result.review_reasons).toEqual(
				expect.arrayContaining([expect.stringContaining('Unusually high number of refills')])
			);
		});

		it('should accept reasonable refills (<=11)', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				refills_authorized: 5,
			};

			const result = await validatePrescription(prescription);

			// Should not have refill warning
			expect(result.review_reasons).not.toEqual(
				expect.arrayContaining([expect.stringContaining('refills')])
			);
		});
	});

	describe('Integration Tests', () => {
		it('should handle multiple validation issues correctly', async () => {
			const prescription: PrescriptionData = {
				...basePrescription,
				drug_description: 'Lisinopril 10mg tablet', // Mismatch
				quantity: 10, // Wrong quantity
				refills_authorized: 15, // Too many refills
			};

			const result = await validatePrescription(prescription);

			expect(result.severity).toBe('critical'); // Most severe issue
			expect(result.status).toBe('needs_review');
			expect(result.review_reasons.length).toBeGreaterThan(1);
			expect(result.review_reasons).toContain('Drug name mismatch');
		});

		it('should return validated product info on success', async () => {
			const result = await validatePrescription(basePrescription);

			expect(result.validated_ndc).toBe(mockFDAProduct.product_ndc);
			expect(result.validated_product).toEqual(mockFDAProduct);
		});
	});
});
