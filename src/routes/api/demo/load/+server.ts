import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
import { validatePrescription } from '$lib/server/validation/validator';
import { lookupNDC } from '$lib/server/apis/fda';
import {
	generateNewRxXML,
	parseNewRxXML,
	generateDemoPatient,
	generateDemoPrescriber,
	generateDemoPharmacy,
	type NewRxPrescription,
} from '$lib/server/newrx/generator';
import demoData from '$lib/data/demo-phase1.json';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
	const sessionToken = cookies.get('session');
	if (!sessionToken) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const user = await getSessionUser(sessionToken);
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		// Health check: Verify FDA API is accessible
		console.log('[DEMO] Running FDA API health check...');

		const fdaTest = await lookupNDC('42291-824'); // Test with known good NDC
		if (!fdaTest) {
			console.error('[DEMO] FDA API health check failed');
			return json({ error: 'FDA API is not accessible' }, { status: 503 });
		}
		console.log('[DEMO] FDA API health check passed');

		// Generate batch ID
		const batchId = crypto.randomUUID();
		const prescriptions = [];

		for (const rx of demoData.prescriptions) {
			// Lookup NDC to get product info
			const fdaProduct = await lookupNDC(rx.providedNDC);

			if (!fdaProduct) {
				console.error(`[DEMO] Failed to lookup NDC ${rx.providedNDC}`);
				continue;
			}

			const drugDescription = rx.writtenDescription;
			const sig = rx.sig;
			const daysSupply = rx.daysSupply;
			const quantity = rx.quantity;

			// Handle optional written date (for testing missing date validation)
			let writtenDate: Date | null = null;
			let writtenDateStr: string | undefined = undefined;

			if (rx.writtenDate) {
				// Parse CCYYMMDD format
				const year = parseInt(rx.writtenDate.substring(0, 4));
				const month = parseInt(rx.writtenDate.substring(4, 6)) - 1; // JS months are 0-indexed
				const day = parseInt(rx.writtenDate.substring(6, 8));
				writtenDate = new Date(year, month, day);
				writtenDateStr = rx.writtenDate;
			} else if (!('writtenDate' in rx) || rx.writtenDate !== null) {
				// If writtenDate is not in the object or is not explicitly set to null, provide a default
				writtenDate = new Date();
				writtenDate.setDate(writtenDate.getDate() - Math.floor(Math.random() * 30));
				writtenDateStr = formatDate(writtenDate);
			}

			// Handle optional refills (for testing missing refills validation)
			const refills: number | undefined =
				rx.refillsAuthorized !== undefined && rx.refillsAuthorized !== null
					? rx.refillsAuthorized
					: !('refillsAuthorized' in rx) || rx.refillsAuthorized !== null
						? 3
						: undefined; // Default to 3 refills if not specified, undefined if explicitly null

			// Build NEWRX prescription
			const newRxData: NewRxPrescription = {
				messageId: crypto.randomUUID(),
				sentTime: new Date(),
				patient: generateDemoPatient(),
				prescriber: generateDemoPrescriber(),
				pharmacy: generateDemoPharmacy(),
				medication: {
					drugDescription,
					drugCodedNdc: rx.providedNDC,
					quantity,
					quantityUnit: 'EA',
					daysSupply,
					refills,
					sig,
					substitutionsAllowed: true,
				},
				writtenDate: writtenDateStr,
				prescriptionReferenceNumber: `RX${Math.floor(Math.random() * 1000000)}`,
			};

			// Generate XML
			const rawXml = generateNewRxXML(newRxData);

			// Insert NEWRX message
			const messageResult = await query(
				`INSERT INTO newrx_messages (user_id, batch_id, message_id, raw_xml)
				 VALUES ($1, $2, $3, $4)
				 RETURNING id`,
				[user.id, batchId, newRxData.messageId, rawXml]
			);

			const newrxMessageId = messageResult.rows[0].id;

			// Validate prescription using our centralized validator
			const validation = await validatePrescription({
				drug_description: drugDescription,
				drug_coded_ndc: rx.providedNDC,
				quantity,
				quantity_unit: 'EA',
				days_supply: daysSupply,
				refills_authorized: refills !== undefined ? refills : null,
				sig_text: sig,
				written_date: writtenDate,
			});

			// Insert prescription record
			const prescriptionResult = await query(
				`INSERT INTO prescriptions (
					newrx_message_id, user_id,
					drug_description, drug_coded_ndc, quantity, quantity_unit,
					days_supply, refills_authorized, sig_text, substitutions_allowed,
					written_date, prescription_reference_number,
					status, validated_ndc, validated_product,
					match_type, severity, comparison_notes
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
				RETURNING id`,
				[
					newrxMessageId,
					user.id,
					drugDescription,
					rx.providedNDC,
					quantity,
					'EA',
					daysSupply,
					refills !== undefined ? refills : null,
					sig,
					true,
					writtenDateStr || null,
					newRxData.prescriptionReferenceNumber,
					validation.status,
					validation.validated_ndc,
					JSON.stringify(validation.validated_product),
					validation.match_type,
					validation.severity,
					validation.comparison_notes,
				]
			);

			prescriptions.push({
				id: prescriptionResult.rows[0].id,
				status: validation.status,
				match_type: validation.match_type,
			});

			console.log(
				`[DEMO] Created prescription: ${drugDescription} (${rx.providedNDC}) -> ${validation.status}`
			);
		}

		// Log audit event
		await query(`INSERT INTO audit_logs (user_id, action, details) VALUES ($1, $2, $3)`, [
			user.id,
			'load_demo_data',
			JSON.stringify({ batchId, count: prescriptions.length }),
		]);

		console.log(`[DEMO] Loaded ${prescriptions.length} demo prescriptions`);

		return json({ success: true, batchId, count: prescriptions.length, prescriptions });
	} catch (error) {
		console.error('Error loading demo data:', error);
		return json({ error: 'Failed to load demo data' }, { status: 500 });
	}
};

/**
 * Format date to CCYYMMDD
 */
function formatDate(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}${month}${day}`;
}
