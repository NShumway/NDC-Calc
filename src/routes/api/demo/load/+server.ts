import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
import { validatePrescription } from '$lib/server/validation/validator';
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
		// Generate batch ID
		const batchId = crypto.randomUUID();

		// Process each demo prescription
		const prescriptions = [];

		for (const demo of demoData.prescriptions) {
			// Validate prescription
			const validation = await validatePrescription(
				demo.writtenDescription,
				demo.providedNDC
			);

			// Determine status
			const status = validation.matchType === 'perfect' ? 'auto_approved' : 'needs_review';

			// Insert into database
			const result = await query(
				`INSERT INTO prescriptions (
					user_id, batch_id, status,
					written_description, quantity, sig, days_supply, provided_ndc,
					calculated_ndc, calculated_details, provided_details,
					match_type, severity, comparison_notes
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
				RETURNING id`,
				[
					user.id,
					batchId,
					status,
					demo.writtenDescription,
					demo.quantity,
					demo.sig,
					demo.daysSupply,
					demo.providedNDC,
					validation.calculatedNDC,
					JSON.stringify(validation.calculatedDetails),
					JSON.stringify(validation.providedDetails),
					validation.matchType,
					validation.severity,
					validation.comparisonNotes,
				]
			);

			prescriptions.push({ id: result.rows[0].id });
		}

		// Log audit event
		await query(
			`INSERT INTO audit_logs (user_id, action, details)
			 VALUES ($1, $2, $3)`,
			[user.id, 'load_demo_data', JSON.stringify({ batchId, count: prescriptions.length })]
		);

		return json({ success: true, batchId, count: prescriptions.length });
	} catch (error) {
		console.error('Error loading demo data:', error);
		return json({ error: 'Failed to load demo data' }, { status: 500 });
	}
};
