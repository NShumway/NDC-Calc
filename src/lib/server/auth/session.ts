import { query } from '../db/database';
import crypto from 'crypto';

const SESSION_DURATION = 8 * 60 * 60 * 1000; // 8 hours

export async function createSession(userId: string): Promise<string> {
	const token = crypto.randomBytes(32).toString('hex');
	const expiresAt = new Date(Date.now() + SESSION_DURATION);

	await query('INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)', [
		userId,
		token,
		expiresAt,
	]);

	return token;
}

export async function getSessionUser(token: string) {
	const result = await query(
		`SELECT u.id, u.email, u.name
		 FROM users u
		 JOIN sessions s ON s.user_id = u.id
		 WHERE s.token = $1 AND s.expires_at > NOW()`,
		[token]
	);

	return result.rows[0] || null;
}

export async function deleteSession(token: string) {
	await query('DELETE FROM sessions WHERE token = $1', [token]);
}

export async function cleanupExpiredSessions() {
	await query('DELETE FROM sessions WHERE expires_at < NOW()');
}
