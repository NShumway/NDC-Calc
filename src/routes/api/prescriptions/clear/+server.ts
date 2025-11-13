import { json } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { getSessionUser } from '$lib/server/auth/session';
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
		// Delete all prescriptions for this user
		const result = await query('DELETE FROM prescriptions WHERE user_id = $1', [user.id]);

		// Log audit event
		await query(
			`INSERT INTO audit_logs (user_id, action, details)
			 VALUES ($1, $2, $3)`,
			[user.id, 'clear_all_prescriptions', JSON.stringify({ deletedCount: result.rowCount })]
		);

		return json({ success: true, deletedCount: result.rowCount });
	} catch (error) {
		console.error('Error clearing prescriptions:', error);
		return json({ error: 'Failed to clear prescriptions' }, { status: 500 });
	}
};
