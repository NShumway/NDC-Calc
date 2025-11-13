import { query, pool } from '../src/lib/server/db/database';

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function refreshStaleCache() {
	console.log('Checking for stale cache entries...');

	// Find stale FDA cache entries
	const staleFDA = await query(
		`SELECT ndc FROM fda_cache
		 WHERE fetched_at < NOW() - INTERVAL '24 hours'
		 AND product_data IS NOT NULL
		 LIMIT 10`
	);

	console.log(`Found ${staleFDA.rows.length} stale FDA cache entries`);

	// Find stale RxNorm cache entries
	const staleRxNorm = await query(
		`SELECT drug_name FROM rxnorm_cache
		 WHERE fetched_at < NOW() - INTERVAL '24 hours'
		 AND rxcui != ''
		 LIMIT 10`
	);

	console.log(`Found ${staleRxNorm.rows.length} stale RxNorm cache entries`);

	// Note: Actual refresh would call FDA/RxNorm APIs here
	// For now, we just log what would be refreshed
	// Full implementation would import lookupNDC and searchDrug from the API modules

	console.log('Cache refresh check complete');
}

refreshStaleCache()
	.then(() => {
		console.log('Done');
		return pool.end();
	})
	.catch((err) => {
		console.error('Refresh error:', err);
		process.exit(1);
	});
