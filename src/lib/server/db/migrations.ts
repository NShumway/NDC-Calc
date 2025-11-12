import { pool } from './database';

export async function runMigrations() {
	const client = await pool.connect();

	try {
		await client.query('BEGIN');

		// Create users table
		await client.query(`
			CREATE TABLE IF NOT EXISTS users (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				email VARCHAR(255) UNIQUE NOT NULL,
				password_hash VARCHAR(255) NOT NULL,
				name VARCHAR(255) NOT NULL,
				created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
				last_login TIMESTAMP WITH TIME ZONE,
				CONSTRAINT email_valid CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
		`);

		// Create sessions table
		await client.query(`
			CREATE TABLE IF NOT EXISTS sessions (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				token VARCHAR(255) UNIQUE NOT NULL,
				expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
				created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
				CONSTRAINT valid_expiry CHECK (expires_at > created_at)
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
			CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
			CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
		`);

		// Create prescriptions table (for future phases)
		await client.query(`
			CREATE TABLE IF NOT EXISTS prescriptions (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				batch_id UUID,
				status VARCHAR(50) NOT NULL DEFAULT 'pending',
				created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
				reviewed_at TIMESTAMP WITH TIME ZONE,
				written_description TEXT NOT NULL,
				quantity INTEGER NOT NULL,
				sig TEXT NOT NULL,
				days_supply INTEGER NOT NULL,
				provided_ndc VARCHAR(20),
				daw_code VARCHAR(2),
				fill_number VARCHAR(2) NOT NULL DEFAULT '00',
				refills_authorized INTEGER NOT NULL DEFAULT 0,
				prescription_origin VARCHAR(1) NOT NULL DEFAULT '3',
				is_compound BOOLEAN NOT NULL DEFAULT FALSE,
				compound_ingredients JSONB,
				is_controlled_substance BOOLEAN NOT NULL DEFAULT FALSE,
				dea_schedule VARCHAR(5),
				calculated_ndc VARCHAR(20),
				calculated_details JSONB,
				provided_details JSONB,
				match_type VARCHAR(50),
				severity VARCHAR(50),
				match_details JSONB,
				comparison_notes TEXT[],
				decision VARCHAR(50),
				selected_ndc VARCHAR(20),
				notes TEXT,
				CONSTRAINT valid_status CHECK (status IN ('pending', 'auto_approved', 'needs_review', 'reviewed', 'archived')),
				CONSTRAINT valid_daw_code CHECK (daw_code IS NULL OR daw_code IN ('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A')),
				CONSTRAINT valid_dea_schedule CHECK (dea_schedule IS NULL OR dea_schedule IN ('I', 'II', 'III', 'IV', 'V'))
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_prescriptions_user_id ON prescriptions(user_id);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_batch_id ON prescriptions(batch_id);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_severity ON prescriptions(severity);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_created_at ON prescriptions(created_at);
		`);

		// Create audit_logs table (for future phases)
		await client.query(`
			CREATE TABLE IF NOT EXISTS audit_logs (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				prescription_id UUID REFERENCES prescriptions(id) ON DELETE SET NULL,
				timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
				action VARCHAR(100) NOT NULL,
				details JSONB NOT NULL,
				CONSTRAINT valid_action CHECK (action IN (
					'validate_batch', 'review_prescription', 'accept_ndc',
					'reject_ndc', 'auto_approve', 'load_demo_data'
				))
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_prescription_id ON audit_logs(prescription_id);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
			CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
		`);

		await client.query('COMMIT');
		console.log('Migrations completed successfully');
	} catch (e) {
		await client.query('ROLLBACK');
		console.error('Migration failed:', e);
		throw e;
	} finally {
		client.release();
	}
}
