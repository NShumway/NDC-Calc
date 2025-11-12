import { fail, redirect } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { verifyPassword } from '$lib/server/auth/password';
import { createSession } from '$lib/server/auth/session';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const data = await request.formData();
		const email = data.get('email')?.toString();
		const password = data.get('password')?.toString();

		if (!email || !password) {
			return fail(400, { error: 'Email and password are required' });
		}

		// Find user
		const result = await query(
			'SELECT id, password_hash FROM users WHERE email = $1',
			[email]
		);

		if (result.rows.length === 0) {
			return fail(400, { error: 'Invalid email or password' });
		}

		const user = result.rows[0];

		// Verify password
		const valid = await verifyPassword(password, user.password_hash);

		if (!valid) {
			return fail(400, { error: 'Invalid email or password' });
		}

		// Update last login
		await query(
			'UPDATE users SET last_login = NOW() WHERE id = $1',
			[user.id]
		);

		// Create session
		const token = await createSession(user.id);

		cookies.set('session', token, {
			path: '/',
			httpOnly: true,
			sameSite: 'strict',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 60 * 60 * 8, // 8 hours
		});

		throw redirect(303, '/dashboard');
	},
};
