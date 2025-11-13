import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const sessionToken = cookies.get('session');

	if (!sessionToken) {
		throw redirect(303, '/login');
	}

	const user = await getSessionUser(sessionToken);

	if (!user) {
		cookies.delete('session', { path: '/' });
		throw redirect(303, '/login');
	}

	// Get prescription queue stats
	const pendingResult = await query(
		`SELECT COUNT(*) as count FROM prescriptions
		 WHERE user_id = $1 AND status IN ('pending', 'needs_review')`,
		[user.id]
	);

	const autoApprovedResult = await query(
		`SELECT COUNT(*) as count FROM prescriptions
		 WHERE user_id = $1 AND status = 'auto_approved'`,
		[user.id]
	);

	const rejectedResult = await query(
		`SELECT COUNT(*) as count FROM prescriptions
		 WHERE user_id = $1 AND status = 'rejected'`,
		[user.id]
	);

	return {
		user,
		stats: {
			pending: parseInt(pendingResult.rows[0].count),
			autoApproved: parseInt(autoApprovedResult.rows[0].count),
			archived: parseInt(rejectedResult.rows[0].count),
		},
	};
};
