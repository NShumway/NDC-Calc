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

		// Create FDA API cache table with DEA schedule
		await client.query(`
			CREATE TABLE IF NOT EXISTS fda_cache (
				ndc VARCHAR(20) PRIMARY KEY,
				product_data JSONB NOT NULL,
				dea_schedule VARCHAR(2),
				fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_fda_cache_fetched ON fda_cache(fetched_at);
			CREATE INDEX IF NOT EXISTS idx_fda_cache_dea_schedule ON fda_cache(dea_schedule);
		`);

		// Create RxNorm API cache table
		await client.query(`
			CREATE TABLE IF NOT EXISTS rxnorm_cache (
				drug_name VARCHAR(500) PRIMARY KEY,
				rxcui VARCHAR(50),
				normalized_name VARCHAR(500),
				details JSONB,
				fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_rxnorm_cache_fetched ON rxnorm_cache(fetched_at);
		`);

		// Create NEWRX messages table (stores raw XML)
		await client.query(`
			CREATE TABLE IF NOT EXISTS newrx_messages (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				batch_id UUID,
				message_id VARCHAR(255) UNIQUE NOT NULL,
				raw_xml TEXT NOT NULL,
				received_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_newrx_messages_user_id ON newrx_messages(user_id);
			CREATE INDEX IF NOT EXISTS idx_newrx_messages_batch_id ON newrx_messages(batch_id);
			CREATE INDEX IF NOT EXISTS idx_newrx_messages_message_id ON newrx_messages(message_id);
			CREATE INDEX IF NOT EXISTS idx_newrx_messages_received_at ON newrx_messages(received_at);
		`);

		// Create prescriptions table (parsed from NEWRX)
		await client.query(`
			CREATE TABLE IF NOT EXISTS prescriptions (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				newrx_message_id UUID NOT NULL REFERENCES newrx_messages(id) ON DELETE CASCADE,
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

				-- Core fields from NEWRX for validation
				drug_description VARCHAR(255) NOT NULL,
				drug_coded_ndc VARCHAR(20),
				quantity DECIMAL(10,3) NOT NULL,
				quantity_unit VARCHAR(10) DEFAULT 'EA',
				days_supply INTEGER,
				refills_authorized INTEGER, -- Nullable to test missing refills validation
				sig_text TEXT NOT NULL,
				substitutions_allowed BOOLEAN DEFAULT TRUE,

				-- Metadata
				written_date DATE, -- Nullable to test missing written date validation
				prescription_reference_number VARCHAR(50),

				-- Validation results
				status VARCHAR(50) DEFAULT 'pending',
				validated_ndc VARCHAR(20),
				validated_product JSONB,
				match_type VARCHAR(50),
				severity VARCHAR(50),
				comparison_notes TEXT[],

				-- Pharmacist decision
				reviewed_at TIMESTAMP WITH TIME ZONE,
				approved_ndc VARCHAR(20),
				decision_notes TEXT,

				created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

				CONSTRAINT valid_status CHECK (status IN ('pending', 'auto_approved', 'needs_review', 'approved', 'rejected')),
				CONSTRAINT valid_quantity CHECK (quantity > 0)
			);
		`);

		await client.query(`
			CREATE INDEX IF NOT EXISTS idx_prescriptions_newrx_message_id ON prescriptions(newrx_message_id);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_user_id ON prescriptions(user_id);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_status ON prescriptions(status);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_severity ON prescriptions(severity);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_created_at ON prescriptions(created_at);
			CREATE INDEX IF NOT EXISTS idx_prescriptions_match_type ON prescriptions(match_type);
		`);

		// Create audit_logs table
		await client.query(`
			CREATE TABLE IF NOT EXISTS audit_logs (
				id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
				user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				prescription_id UUID REFERENCES prescriptions(id) ON DELETE SET NULL,
				timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
				action VARCHAR(100) NOT NULL,
				details JSONB NOT NULL,
				CONSTRAINT valid_action CHECK (action IN (
					'validate_batch', 'review_prescription', 'approve_prescription',
					'reject_prescription', 'auto_approve', 'load_demo_data',
					'clear_all_prescriptions'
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
