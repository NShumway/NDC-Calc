import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, params }) => {
	const sessionToken = cookies.get('session');
	if (!sessionToken) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const user = await getSessionUser(sessionToken);
	if (!user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const prescriptionId = params.id;

	try {
		// Verify prescription belongs to user and update status
		const result = await query(
			`UPDATE prescriptions
			 SET status = 'rejected', reviewed_at = NOW()
			 WHERE id = $1 AND user_id = $2
			 RETURNING id`,
			[prescriptionId, user.id]
		);

		if (result.rowCount === 0) {
			return json({ error: 'Prescription not found or unauthorized' }, { status: 404 });
		}

		// Log audit event
		await query(
			`INSERT INTO audit_logs (user_id, action, details)
			 VALUES ($1, $2, $3)`,
			[user.id, 'archive_prescription', JSON.stringify({ prescriptionId })]
		);

		return json({ success: true });
	} catch (error) {
		console.error('Error archiving prescription:', error);
		return json({ error: 'Failed to archive prescription' }, { status: 500 });
	}
};
