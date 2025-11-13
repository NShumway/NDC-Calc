import demoData from '../src/lib/data/demo-phase1.json';

/**
 * Quick script to check which NDCs in our demo data are valid
 */
async function checkNDCs() {
	console.log(`Checking ${demoData.prescriptions.length} prescriptions...\n`);

	for (const rx of demoData.prescriptions) {
		if (!rx.providedNDC) {
			console.log(`❌ ${rx.writtenDescription}: NO NDC`);
			continue;
		}

		try {
			const response = await fetch(
				`https://api.fda.gov/drug/ndc.json?search=product_ndc:"${rx.providedNDC}"&limit=1`
			);

			if (!response.ok) {
				console.log(
					`❌ ${rx.writtenDescription} (${rx.providedNDC}): API error ${response.status}`
				);
				continue;
			}

			const data = await response.json();

			if (data.results && data.results.length > 0) {
				const product = data.results[0];
				const fdaName = `${product.generic_name} ${product.dosage_form}`;
				const match = rx.writtenDescription
					.toLowerCase()
					.includes(product.generic_name.toLowerCase().split(' ')[0]);

				if (match) {
					console.log(`✓ ${rx.writtenDescription}`);
					console.log(`  NDC ${rx.providedNDC} → ${fdaName}`);
				} else {
					console.log(`⚠️  ${rx.writtenDescription}`);
					console.log(`  NDC ${rx.providedNDC} → ${fdaName} (MISMATCH)`);
				}
			} else {
				console.log(`❌ ${rx.writtenDescription} (${rx.providedNDC}): Not found in FDA database`);
			}
		} catch (error) {
			console.log(`❌ ${rx.writtenDescription} (${rx.providedNDC}): ${error}`);
		}

		// Rate limit
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
}

checkNDCs().catch(console.error);
