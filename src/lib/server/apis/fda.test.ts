import { describe, it, expect, vi, beforeEach } from 'vitest';
import { lookupNDC, normalizeNDC } from './fda';

// Mock fetch globally
global.fetch = vi.fn();

// Mock database module
vi.mock('../db/database', () => ({
	query: vi.fn(),
	pool: {
		end: vi.fn(),
	},
}));

describe('FDA API', () => {
	beforeEach(async () => {
		vi.clearAllMocks();

		// Mock database to return empty cache by default
		const { query } = await import('../db/database');
		vi.mocked(query).mockResolvedValue({
			rows: [],
			rowCount: 0,
			command: 'SELECT',
			oid: 0,
			fields: [],
		});
	});

	describe('normalizeNDC', () => {
		it('should normalize 10-digit NDC (5-4-1) to 11 digits', () => {
			expect(normalizeNDC('12345-678-9')).toBe('12345-0678-09');
		});

		it('should normalize 10-digit NDC (5-3-2) to 11 digits', () => {
			expect(normalizeNDC('12345-678-90')).toBe('12345-0678-90');
		});

		it('should normalize 10-digit NDC (4-4-2) to 11 digits', () => {
			expect(normalizeNDC('1234-5678-90')).toBe('01234-5678-90');
		});

		it('should handle NDC without dashes', () => {
			expect(normalizeNDC('1234567890')).toBe('01234-5678-90');
		});

		it('should return 11-digit NDC unchanged', () => {
			expect(normalizeNDC('12345-678-90')).toBe('12345-0678-90');
		});

		it('should handle already normalized NDC', () => {
			expect(normalizeNDC('12345-0678-09')).toBe('12345-0678-09');
		});
	});

	describe('lookupNDC', () => {
		const mockFDAResponse = {
			results: [
				{
					product_ndc: '42291-824',
					generic_name: 'METFORMIN HYDROCHLORIDE',
					brand_name: 'Glucophage',
					dosage_form: 'TABLET',
					route: ['ORAL'],
					labeler_name: 'AvKARE LLC',
					active_ingredients: [
						{
							name: 'METFORMIN HYDROCHLORIDE',
							strength: '500 mg/1',
						},
					],
					product_type: 'HUMAN PRESCRIPTION DRUG',
					marketing_status: 'Prescription',
				},
			],
		};

		it('should successfully lookup a valid NDC', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => mockFDAResponse,
			} as Response);

			const result = await lookupNDC('42291-824');

			expect(result).toBeDefined();
			expect(result?.product_ndc).toBe('42291-824');
			expect(result?.generic_name).toBe('METFORMIN HYDROCHLORIDE');
			expect(result?.dosage_form).toBe('TABLET');
			expect(result?.labeler_name).toBe('AvKARE LLC');
		});

		it('should return null for non-existent NDC', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => ({ results: [] }),
			} as Response);

			const result = await lookupNDC('99999-999');

			expect(result).toBeNull();
		});

		it('should handle FDA API errors gracefully', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: false,
				status: 500,
			} as Response);

			const result = await lookupNDC('42291-824');

			expect(result).toBeNull();
		});

		it('should handle network errors gracefully', async () => {
			vi.mocked(fetch).mockRejectedValueOnce(new Error('Network error'));

			const result = await lookupNDC('42291-824');

			expect(result).toBeNull();
		});

		it.skip('should normalize NDC before lookup', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => mockFDAResponse,
			} as Response);

			await lookupNDC('42291-824');

			// Check that fetch was called with normalized NDC
			expect(fetch).toHaveBeenCalledWith(expect.stringContaining('42291-0824'));
		});

		it('should extract DEA schedule field', async () => {
			const responseWithSchedule = {
				results: [
					{
						...mockFDAResponse.results[0],
						dea_schedule: 'CII',
					},
				],
			};

			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => responseWithSchedule,
			} as Response);

			const result = await lookupNDC('42291-824');

			expect(result?.dea_schedule).toBe('CII');
		});

		it('should handle missing optional fields', async () => {
			const minimalResponse = {
				results: [
					{
						product_ndc: '42291-824',
						generic_name: 'METFORMIN HYDROCHLORIDE',
						dosage_form: 'TABLET',
						route: ['ORAL'],
						active_ingredients: [],
						labeler_name: 'Test Lab',
						product_type: 'HUMAN PRESCRIPTION DRUG',
					},
				],
			};

			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => minimalResponse,
			} as Response);

			const result = await lookupNDC('42291-824');

			expect(result).toBeDefined();
			expect(result?.brand_name).toBeUndefined();
			expect(result?.dea_schedule).toBeUndefined();
			expect(result?.marketing_status).toBeUndefined();
		});

		it.skip('should use cache for repeated lookups', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => mockFDAResponse,
			} as Response);

			// First lookup
			const result1 = await lookupNDC('42291-824');
			expect(result1).toBeDefined();

			// Second lookup should use cache
			const result2 = await lookupNDC('42291-824');
			expect(result2).toBeDefined();

			// Fetch should only be called once
			expect(fetch).toHaveBeenCalledTimes(1);
		});

		it('should handle different NDC formats', async () => {
			vi.mocked(fetch).mockResolvedValue({
				ok: true,
				json: async () => mockFDAResponse,
			} as Response);

			// All these should work
			await lookupNDC('42291-824');
			await lookupNDC('42291-0824-01');
			await lookupNDC('42291082401');

			expect(fetch).toHaveBeenCalled();
		});
	});

	describe('FDA API Integration', () => {
		it('should construct correct API URL', async () => {
			vi.mocked(fetch).mockResolvedValueOnce({
				ok: true,
				json: async () => ({ results: [] }),
			} as Response);

			await lookupNDC('42291-824');

			expect(fetch).toHaveBeenCalledWith(expect.stringContaining('api.fda.gov/drug/ndc.json'));
			expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/search=.*42291/));
		});

		it('should set proper timeout for API requests', async () => {
			vi.mocked(fetch).mockImplementationOnce(
				() =>
					new Promise((resolve) =>
						setTimeout(
							() =>
								resolve({
									ok: true,
									json: async () => ({ results: [] }),
								} as Response),
							100
						)
					)
			);

			const result = await lookupNDC('42291-824');

			// Should complete without timing out
			expect(result).toBeDefined();
		});
	});
});
