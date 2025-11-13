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

	// Get all archived prescriptions
	const result = await query(
		`SELECT id, written_description, quantity, sig, days_supply,
		        provided_ndc, calculated_ndc, match_type, severity,
		        comparison_notes, status, created_at, reviewed_at,
		        decision, selected_ndc, notes
		 FROM prescriptions
		 WHERE user_id = $1 AND status = 'archived'
		 ORDER BY reviewed_at DESC`,
		[user.id]
	);

	const prescriptions = result.rows.map((row) => ({
		...row,
		comparison_notes: row.comparison_notes || [],
	}));

	return {
		user,
		prescriptions,
	};
};
