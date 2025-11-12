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
