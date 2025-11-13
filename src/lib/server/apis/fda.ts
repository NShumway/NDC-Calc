import { query } from '../db/database';

export interface NDCProduct {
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
	dea_schedule?: string; // DEA controlled substance schedule (e.g., "CII", "CIII", "CIV", "CV")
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

export async function lookupNDC(ndc: string): Promise<NDCProduct | null> {
	// Extract product NDC (first two segments with dashes, e.g., "42291-824" from "42291-824-10")
	// FDA API expects dashes in the product_ndc format
	const productNDC = extractProductNDC(ndc);

	console.log(`[FDA] Looking up NDC: input="${ndc}", productNDC="${productNDC}"`);

	// Check database cache first
	const cached = await query('SELECT product_data, fetched_at FROM fda_cache WHERE ndc = $1', [
		productNDC,
	]);

	if (cached.rows.length > 0) {
		const { product_data, fetched_at } = cached.rows[0];
		const age = Date.now() - new Date(fetched_at).getTime();

		// If cache is fresh (< 24 hours), use it
		if (age < CACHE_TTL) {
			console.log(`[FDA] Cache hit for ${productNDC} (age: ${Math.round(age / 1000)}s)`);
			return product_data;
		}
		console.log(
			`[FDA] Cache stale for ${productNDC} (age: ${Math.round(age / 1000)}s), fetching fresh data`
		);
		// If stale, continue to fetch fresh data and update cache
	}

	try {
		// Search by product_ndc (with dashes as FDA expects)
		const url = `${FDA_API_BASE}?search=product_ndc:"${productNDC}"&limit=1`;
		console.log(`[FDA] Fetching from API: ${url}`);

		const response = await fetch(url);
		const data: FDAResponse = await response.json();
		console.log(
			`[FDA] API response for ${productNDC}:`,
			data.error
				? `ERROR - ${data.error.code}`
				: `SUCCESS - found ${data.results?.length || 0} results`
		);

		if (data.error) {
			console.error('FDA API error:', data.error);
			// Store null result in cache to avoid repeated failed lookups
			await query(
				`INSERT INTO fda_cache (ndc, product_data) VALUES ($1, $2)
				 ON CONFLICT (ndc) DO UPDATE SET product_data = $2, fetched_at = NOW()`,
				[productNDC, null]
			);
			return null;
		}

		if (!data.results || data.results.length === 0) {
			await query(
				`INSERT INTO fda_cache (ndc, product_data) VALUES ($1, $2)
				 ON CONFLICT (ndc) DO UPDATE SET product_data = $2, fetched_at = NOW()`,
				[productNDC, null]
			);
			return null;
		}

		const product = data.results[0];

		// Extract DEA schedule for indexing (if present)
		const deaSchedule = product.dea_schedule || null;

		// Store in database cache with DEA schedule extracted
		await query(
			`INSERT INTO fda_cache (ndc, product_data, dea_schedule) VALUES ($1, $2, $3)
			 ON CONFLICT (ndc) DO UPDATE SET product_data = $2, dea_schedule = $3, fetched_at = NOW()`,
			[productNDC, JSON.stringify(product), deaSchedule]
		);

		return product;
	} catch (error) {
		console.error('FDA API request failed:', error);
		return null;
	}
}

function extractProductNDC(ndc: string): string {
	// Extract just the product NDC (first two segments) keeping dashes
	// Examples:
	//   "42291-824" -> "42291-824"
	//   "42291-824-10" -> "42291-824"
	//   "68071-3882" -> "68071-3882"

	const parts = ndc.split('-');
	if (parts.length >= 2) {
		// Return first two segments with dash (e.g., "42291-824")
		return `${parts[0]}-${parts[1]}`;
	}

	// If no dashes, assume it's already just digits and format it
	// This handles cases like "422918240" (9 digits) -> "42291-8240" (5-4)
	const digits = ndc.replace(/[^\d]/g, '');
	if (digits.length >= 9) {
		return `${digits.substring(0, 5)}-${digits.substring(5, 9)}`;
	} else if (digits.length >= 8) {
		// 8 digits might be 5-3 format
		return `${digits.substring(0, 5)}-${digits.substring(5)}`;
	}

	return ndc; // Return as-is if we can't parse it
}

export function normalizeNDC(ndc: string): string {
	// Remove dashes and spaces
	const digits = ndc.replace(/[-\s]/g, '');

	// NDC codes should be 11 digits in normalized form
	if (digits.length === 11) {
		// Already 11 digits, format as 5-4-2
		return `${digits.substring(0, 5)}-${digits.substring(5, 9)}-${digits.substring(9, 11)}`;
	} else if (digits.length === 10) {
		// Determine which segment needs padding based on input format with dashes
		const parts = ndc.split('-');
		if (parts.length === 3) {
			const [labeler, product, package_code] = parts;
			if (labeler.length === 5 && product.length === 4 && package_code.length === 1) {
				// 5-4-1: pad middle and last segments
				return `${labeler}-0${product}-0${package_code}`;
			} else if (labeler.length === 5 && product.length === 3 && package_code.length === 2) {
				// 5-3-2: pad middle segment
				return `${labeler}-0${product}-${package_code}`;
			} else if (labeler.length === 4 && product.length === 4 && package_code.length === 2) {
				// 4-4-2: pad first segment
				return `0${labeler}-${product}-${package_code}`;
			}
		}
		// No dashes - assume 4-4-2 format (most common for 10 digits)
		return `0${digits.substring(0, 4)}-${digits.substring(4, 8)}-${digits.substring(8, 10)}`;
	} else if (digits.length === 9) {
		// 9 digits - could be 5-3-1 or similar
		const parts = ndc.split('-');
		if (parts.length === 3) {
			const [labeler, product, package_code] = parts;
			if (labeler.length === 5 && product.length === 3 && package_code.length === 1) {
				// 5-3-1: pad middle and last segments
				return `${labeler}-0${product}-0${package_code}`;
			}
		}
		// Default for 9 digits: assume 5-3-1, pad middle and last
		return `${digits.substring(0, 5)}-0${digits.substring(5, 8)}-0${digits.substring(8, 9)}`;
	}

	// Return with dashes if already formatted correctly
	if (ndc.includes('-') && digits.length === 11) {
		return ndc;
	}

	return digits;
}

export function formatNDC(ndc: string): string {
	const normalized = normalizeNDC(ndc);

	// Handle different NDC lengths
	if (normalized.length === 11) {
		// Standard 11-digit format as 5-4-2
		return `${normalized.substring(0, 5)}-${normalized.substring(5, 9)}-${normalized.substring(9, 11)}`;
	} else if (normalized.length === 10) {
		// 10-digit format as 5-4-1
		return `${normalized.substring(0, 5)}-${normalized.substring(5, 9)}-${normalized.substring(9)}`;
	} else if (normalized.length === 9) {
		// 9-digit format as 5-4 (product NDC only, no package)
		return `${normalized.substring(0, 5)}-${normalized.substring(5)}`;
	} else if (normalized.length === 8) {
		// 8-digit format as 5-3
		return `${normalized.substring(0, 5)}-${normalized.substring(5)}`;
	}

	// Return as-is if we can't determine format
	return normalized;
}
