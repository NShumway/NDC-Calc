import { fail, redirect } from '@sveltejs/kit';
import { query } from '$lib/server/db/database';
import { hashPassword } from '$lib/server/auth/password';
import { createSession } from '$lib/server/auth/session';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const data = await request.formData();
		const name = data.get('name')?.toString();
		const email = data.get('email')?.toString();
		const password = data.get('password')?.toString();
		const confirmPassword = data.get('confirmPassword')?.toString();

		// Validation
		if (!name || !email || !password || !confirmPassword) {
			return fail(400, { error: 'All fields are required' });
		}

		if (password !== confirmPassword) {
			return fail(400, { error: 'Passwords do not match' });
		}

		if (password.length < 8) {
			return fail(400, { error: 'Password must be at least 8 characters' });
		}

		// Check if email exists
		const existingUser = await query(
			'SELECT id FROM users WHERE email = $1',
			[email]
		);

		if (existingUser.rows.length > 0) {
			return fail(400, { error: 'Email already registered' });
		}

		// Create user
		const passwordHash = await hashPassword(password);

		const result = await query(
			'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
			[name, email, passwordHash]
		);

		const userId = result.rows[0].id;

		// Create session
		const token = await createSession(userId);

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
