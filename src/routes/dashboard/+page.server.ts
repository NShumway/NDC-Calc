import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const sessionToken = cookies.get('session');

	if (!sessionToken) {
		throw redirect(303, '/login');
	}

	const user = await getSessionUser(sessionToken);

	if (!user) {
		// Session expired or invalid
		cookies.delete('session', { path: '/' });
		throw redirect(303, '/login');
	}

	return {
		user,
	};
};
