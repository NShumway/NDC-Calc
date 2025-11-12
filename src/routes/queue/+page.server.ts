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

	// Get all prescriptions needing review or auto-approved
	const result = await query(
		`SELECT id, written_description, quantity, sig, days_supply,
		        provided_ndc, calculated_ndc, match_type, severity,
		        comparison_notes, status, created_at,
		        calculated_details, provided_details
		 FROM prescriptions
		 WHERE user_id = $1 AND status IN ('pending', 'needs_review', 'auto_approved')
		 ORDER BY created_at DESC`,
		[user.id]
	);

	const prescriptions = result.rows.map(row => ({
		...row,
		calculated_details: row.calculated_details,
		provided_details: row.provided_details,
		comparison_notes: row.comparison_notes || []
	}));

	return {
		user,
		prescriptions,
	};
};
