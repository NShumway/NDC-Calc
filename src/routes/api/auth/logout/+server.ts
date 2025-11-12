import { redirect } from '@sveltejs/kit';
import { deleteSession } from '$lib/server/auth/session';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
	const sessionToken = cookies.get('session');

	if (sessionToken) {
		await deleteSession(sessionToken);
	}

	cookies.delete('session', { path: '/' });

	throw redirect(303, '/login');
};
