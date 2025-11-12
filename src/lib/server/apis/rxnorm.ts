const RXNORM_API_BASE = 'https://rxnav.nlm.nih.gov/REST';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const cache = new Map<string, { data: any; timestamp: number }>();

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
	// Check cache
	const cacheKey = `drug:${drugName.toLowerCase()}`;
	const cached = cache.get(cacheKey);
	if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
		return cached.data;
	}

	try {
		// Use approximate search to handle variations
		const url = `${RXNORM_API_BASE}/approximateTerm.json?term=${encodeURIComponent(drugName)}&maxEntries=1`;

		const response = await fetch(url);
		const data: RxNormResponse = await response.json();

		if (!data.approximateGroup?.candidate || data.approximateGroup.candidate.length === 0) {
			cache.set(cacheKey, { data: null, timestamp: Date.now() });
			return null;
		}

		const concept = data.approximateGroup.candidate[0];
		const result: RxConcept = {
			rxcui: concept.rxcui,
			name: concept.name,
		};

		cache.set(cacheKey, { data: result, timestamp: Date.now() });
		return result;
	} catch (error) {
		console.error('RxNorm API request failed:', error);
		return null;
	}
}

export async function getRxCUIDetails(rxcui: string) {
	const cacheKey = `rxcui:${rxcui}`;
	const cached = cache.get(cacheKey);
	if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
		return cached.data;
	}

	try {
		const url = `${RXNORM_API_BASE}/rxcui/${rxcui}/allProperties.json?prop=all`;
		const response = await fetch(url);
		const data = await response.json();

		cache.set(cacheKey, { data, timestamp: Date.now() });
		return data;
	} catch (error) {
		console.error('RxNorm details fetch failed:', error);
		return null;
	}
}
