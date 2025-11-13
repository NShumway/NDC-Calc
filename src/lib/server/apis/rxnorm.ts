import { query } from '../db/database';

const RXNORM_API_BASE = 'https://rxnav.nlm.nih.gov/REST';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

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
	const normalizedName = drugName.toLowerCase();

	// Check database cache first
	const cached = await query(
		'SELECT rxcui, normalized_name, fetched_at FROM rxnorm_cache WHERE drug_name = $1',
		[normalizedName]
	);

	if (cached.rows.length > 0) {
		const { rxcui, normalized_name, fetched_at } = cached.rows[0];
		const age = Date.now() - new Date(fetched_at).getTime();

		// If cache is fresh (< 24 hours) and has data, use it
		if (age < CACHE_TTL && rxcui && normalized_name) {
			return { rxcui, name: normalized_name };
		}
		// If stale or empty, continue to fetch fresh data
	}

	try {
		// Use approximate search to handle variations
		const url = `${RXNORM_API_BASE}/approximateTerm.json?term=${encodeURIComponent(drugName)}&maxEntries=1`;

		const response = await fetch(url);
		const data: RxNormResponse = await response.json();

		if (!data.approximateGroup?.candidate || data.approximateGroup.candidate.length === 0) {
			// Store null result to avoid repeated failed lookups
			await query(
				`INSERT INTO rxnorm_cache (drug_name, rxcui, normalized_name) VALUES ($1, $2, $3)
				 ON CONFLICT (drug_name) DO UPDATE SET rxcui = $2, normalized_name = $3, fetched_at = NOW()`,
				[normalizedName, '', '']
			);
			return null;
		}

		const concept = data.approximateGroup.candidate[0];
		const result: RxConcept = {
			rxcui: concept.rxcui,
			name: concept.name,
		};

		// Store in database cache
		await query(
			`INSERT INTO rxnorm_cache (drug_name, rxcui, normalized_name) VALUES ($1, $2, $3)
			 ON CONFLICT (drug_name) DO UPDATE SET rxcui = $2, normalized_name = $3, fetched_at = NOW()`,
			[normalizedName, result.rxcui, result.name]
		);

		return result;
	} catch (error) {
		console.error('RxNorm API request failed:', error);
		return null;
	}
}

export async function getRxCUIDetails(rxcui: string) {
	try {
		const url = `${RXNORM_API_BASE}/rxcui/${rxcui}/allProperties.json?prop=all`;
		const response = await fetch(url);
		const data = await response.json();

		return data;
	} catch (error) {
		console.error('RxNorm details fetch failed:', error);
		return null;
	}
}
