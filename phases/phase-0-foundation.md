# Phase 0: Foundation

## Overview

This phase establishes the foundational infrastructure for the NDC Validation & Quantity Calculator application. By the end of this phase, users will be able to sign up, log in, and see a basic dashboard.

## Project Context

We're building a pharmacy prescription validation tool that:

- Validates NDC codes from e-prescriptions against FDA databases
- Identifies mismatches between written prescriptions and provided NDCs
- Handles special cases (controlled substances, compounds, DAW codes)
- Maintains a complete audit trail of all decisions
- Allows pharmacists to review and approve/reject prescriptions

This phase builds the authentication and database infrastructure that everything else depends on.

---

## Goals

✅ Users can sign up with email/password
✅ Users can log in securely
✅ Users see a basic dashboard after login
✅ Database schema is in place for all future features
✅ Basic UI shell (navigation, layout) exists

---

## Technology Stack

- **Frontend**: SvelteKit + Svelte + TypeScript
- **Backend**: SvelteKit API routes
- **Database**: PostgreSQL
- **Authentication**: Bcrypt password hashing, session-based auth
- **Deployment Target**: GCP Cloud Run (setup in Phase 5)
- **Development**: Node.js 20+, npm/pnpm

---

## Database Schema

### Users Table

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login TIMESTAMP WITH TIME ZONE,
  CONSTRAINT email_valid CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
);

CREATE INDEX idx_users_email ON users(email);
```

### Sessions Table

```sql
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_expiry CHECK (expires_at > created_at)
);

CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
```

### FDA API Cache Table

```sql
CREATE TABLE fda_cache (
  ndc VARCHAR(20) PRIMARY KEY,
  product_data JSONB NOT NULL,
  fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT ndc_format CHECK (ndc ~ '^[0-9]{5}-[0-9]{4}$')
);

CREATE INDEX idx_fda_cache_fetched ON fda_cache(fetched_at);
```

**Purpose:** Persistent cache for FDA NDC API responses. Survives cold starts, shared across instances.

**Refresh Strategy:**

- Check `fetched_at` before using cached data
- If > 24 hours old, refresh from FDA API asynchronously
- Background job can refresh stale entries without blocking users

### RxNorm API Cache Table

```sql
CREATE TABLE rxnorm_cache (
  drug_name VARCHAR(500) PRIMARY KEY,
  rxcui VARCHAR(50) NOT NULL,
  normalized_name VARCHAR(500) NOT NULL,
  details JSONB,
  fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_rxnorm_cache_fetched ON rxnorm_cache(fetched_at);
```

**Purpose:** Persistent cache for RxNorm drug name lookups.

### Prescriptions Table (for future phases)

```sql
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  batch_id UUID,

  -- Status
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  -- 'pending', 'auto_approved', 'needs_review', 'reviewed', 'archived'

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reviewed_at TIMESTAMP WITH TIME ZONE,

  -- Original prescription data
  written_description TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  sig TEXT NOT NULL,
  days_supply INTEGER NOT NULL,
  provided_ndc VARCHAR(20),

  -- Prescription modifiers
  daw_code VARCHAR(2),
  fill_number VARCHAR(2) NOT NULL DEFAULT '00',
  refills_authorized INTEGER NOT NULL DEFAULT 0,
  prescription_origin VARCHAR(1) NOT NULL DEFAULT '3',
  -- 1=written, 2=telephone, 3=electronic, 4=fax

  -- Special flags
  is_compound BOOLEAN NOT NULL DEFAULT FALSE,
  compound_ingredients JSONB,
  is_controlled_substance BOOLEAN NOT NULL DEFAULT FALSE,
  dea_schedule VARCHAR(5),

  -- Validation results (computed)
  calculated_ndc VARCHAR(20),
  calculated_details JSONB,
  provided_details JSONB,

  -- Match analysis
  match_type VARCHAR(50),
  -- 'perfect', 'near_match', 'partial_match', 'mismatch', 'invalid_ndc'
  severity VARCHAR(50),
  -- 'valid', 'info', 'warning', 'critical'
  match_details JSONB,
  comparison_notes TEXT[],

  -- User decision
  decision VARCHAR(50),
  -- 'approve_calculated', 'approve_provided', 'reject'
  selected_ndc VARCHAR(20),
  notes TEXT,

  CONSTRAINT valid_status CHECK (status IN ('pending', 'auto_approved', 'needs_review', 'reviewed', 'archived')),
  CONSTRAINT valid_daw_code CHECK (daw_code IS NULL OR daw_code IN ('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A')),
  CONSTRAINT valid_dea_schedule CHECK (dea_schedule IS NULL OR dea_schedule IN ('I', 'II', 'III', 'IV', 'V'))
);

CREATE INDEX idx_prescriptions_user_id ON prescriptions(user_id);
CREATE INDEX idx_prescriptions_status ON prescriptions(status);
CREATE INDEX idx_prescriptions_batch_id ON prescriptions(batch_id);
CREATE INDEX idx_prescriptions_severity ON prescriptions(severity);
CREATE INDEX idx_prescriptions_created_at ON prescriptions(created_at);
```

### Audit Logs Table (for future phases)

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prescription_id UUID REFERENCES prescriptions(id) ON DELETE SET NULL,

  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  action VARCHAR(100) NOT NULL,
  -- 'validate_batch', 'review_prescription', 'accept_ndc', 'reject_ndc', 'auto_approve'

  details JSONB NOT NULL,

  CONSTRAINT valid_action CHECK (action IN (
    'validate_batch', 'review_prescription', 'accept_ndc',
    'reject_ndc', 'auto_approve', 'load_demo_data'
  ))
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_prescription_id ON audit_logs(prescription_id);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
```

---

## Implementation Tasks

### 1. Project Setup

```bash
# Create SvelteKit project
npm create svelte@latest .
# Choose: Skeleton project, TypeScript, ESLint, Prettier

# Install dependencies
npm install
npm install -D @types/bcrypt @types/pg
npm install bcrypt pg dotenv

# Install PostgreSQL client
# macOS: brew install postgresql
# Or use Docker: docker run --name ndc-postgres -e POSTGRES_PASSWORD=password -p 5432:5432 -d postgres
```

**Project Structure:**

```
/src
  /lib
    /server
      /db
        database.ts          # PostgreSQL connection
        migrations.ts        # Database migrations
      /auth
        password.ts          # Bcrypt utilities
        session.ts           # Session management
    /components
      Nav.svelte            # Navigation component
      Layout.svelte         # Main layout wrapper
  /routes
    +page.svelte           # Landing page
    +layout.svelte         # Root layout
    /signup
      +page.svelte         # Sign up form
      +page.server.ts      # Sign up logic
    /login
      +page.svelte         # Login form
      +page.server.ts      # Login logic
    /dashboard
      +page.svelte         # Dashboard (protected)
      +page.server.ts      # Dashboard data
    /api
      /auth
        logout/+server.ts  # Logout endpoint
  .env                     # Environment variables (gitignored)
```

### 2. Environment Configuration

Create `.env` file:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/ndc_calc
SESSION_SECRET=your-random-secret-here-change-in-production
NODE_ENV=development
```

Update `.gitignore`:

```
.env
.env.*
!.env.example
node_modules/
.svelte-kit/
build/
```

Create `.env.example`:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/ndc_calc
SESSION_SECRET=generate-a-random-secret
NODE_ENV=development
```

### 3. Database Connection

**File: `src/lib/server/db/database.ts`**

```typescript
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	max: 20,
	idleTimeoutMillis: 30000,
	connectionTimeoutMillis: 2000,
});

// Test connection
pool.on('connect', () => {
	console.log('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
	console.error('Unexpected error on idle client', err);
	process.exit(-1);
});

export async function query(text: string, params?: any[]) {
	const start = Date.now();
	const res = await pool.query(text, params);
	const duration = Date.now() - start;
	console.log('executed query', { text, duration, rows: res.rowCount });
	return res;
}
```

### 4. Database Migrations

**File: `src/lib/server/db/migrations.ts`**

```typescript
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

		// Create FDA API cache table
		await client.query(`
      CREATE TABLE IF NOT EXISTS fda_cache (
        ndc VARCHAR(20) PRIMARY KEY,
        product_data JSONB NOT NULL,
        fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        CONSTRAINT ndc_format CHECK (ndc ~ '^[0-9]{5}-[0-9]{4}$')
      );
    `);

		await client.query(`
      CREATE INDEX IF NOT EXISTS idx_fda_cache_fetched ON fda_cache(fetched_at);
    `);

		// Create RxNorm API cache table
		await client.query(`
      CREATE TABLE IF NOT EXISTS rxnorm_cache (
        drug_name VARCHAR(500) PRIMARY KEY,
        rxcui VARCHAR(50) NOT NULL,
        normalized_name VARCHAR(500) NOT NULL,
        details JSONB,
        fetched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

		await client.query(`
      CREATE INDEX IF NOT EXISTS idx_rxnorm_cache_fetched ON rxnorm_cache(fetched_at);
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
```

**Run migrations:** Create `scripts/migrate.ts`:

```typescript
import { runMigrations } from '../src/lib/server/db/migrations';
import { pool } from '../src/lib/server/db/database';

runMigrations()
	.then(() => {
		console.log('Migrations complete');
		return pool.end();
	})
	.catch((err) => {
		console.error('Migration error:', err);
		process.exit(1);
	});
```

Run: `npx tsx scripts/migrate.ts`

### 5. Cache Refresh Script

**File: `scripts/refresh-cache.ts`**

```typescript
import { query, pool } from '../src/lib/server/db/database';

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function refreshStaleCache() {
	console.log('Checking for stale cache entries...');

	// Find stale FDA cache entries
	const staleFDA = await query(
		`SELECT ndc FROM fda_cache
     WHERE fetched_at < NOW() - INTERVAL '24 hours'
     AND product_data IS NOT NULL
     LIMIT 10`
	);

	console.log(`Found ${staleFDA.rows.length} stale FDA cache entries`);

	// Find stale RxNorm cache entries
	const staleRxNorm = await query(
		`SELECT drug_name FROM rxnorm_cache
     WHERE fetched_at < NOW() - INTERVAL '24 hours'
     AND rxcui != ''
     LIMIT 10`
	);

	console.log(`Found ${staleRxNorm.rows.length} stale RxNorm cache entries`);

	// Note: Actual refresh would call FDA/RxNorm APIs here
	// For now, we just log what would be refreshed
	// Full implementation would be added in Phase 1 after API integration

	console.log('Cache refresh check complete');
}

refreshStaleCache()
	.then(() => {
		console.log('Done');
		return pool.end();
	})
	.catch((err) => {
		console.error('Refresh error:', err);
		process.exit(1);
	});
```

**Usage:**

- Run manually: `npx tsx scripts/refresh-cache.ts`
- Schedule with cron (production): `0 */6 * * * cd /app && npx tsx scripts/refresh-cache.ts`
- Or trigger on startup: Add to Docker ENTRYPOINT

**Note:** This script can run asynchronously without blocking user requests. It only processes a small batch (10 entries) per run to avoid overwhelming APIs.

### 6. Authentication Utilities

**File: `src/lib/server/auth/password.ts`**

```typescript
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
	return bcrypt.compare(password, hash);
}
```

**File: `src/lib/server/auth/session.ts`**

```typescript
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
```

### 6. Sign Up Route

**File: `src/routes/signup/+page.svelte`**

```svelte
<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	export let form: ActionData;
</script>

<div class="container">
	<h1>Sign Up</h1>

	<form method="POST" use:enhance>
		{#if form?.error}
			<div class="error">{form.error}</div>
		{/if}

		<label>
			Name
			<input type="text" name="name" required />
		</label>

		<label>
			Email
			<input type="email" name="email" required />
		</label>

		<label>
			Password
			<input type="password" name="password" required minlength="8" />
		</label>

		<label>
			Confirm Password
			<input type="password" name="confirmPassword" required minlength="8" />
		</label>

		<button type="submit">Sign Up</button>
	</form>

	<p>
		Already have an account? <a href="/login">Log in</a>
	</p>
</div>

<style>
	.container {
		max-width: 400px;
		margin: 2rem auto;
		padding: 2rem;
	}

	label {
		display: block;
		margin-bottom: 1rem;
	}

	input {
		display: block;
		width: 100%;
		padding: 0.5rem;
		margin-top: 0.25rem;
	}

	button {
		width: 100%;
		padding: 0.75rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
	}

	button:hover {
		background: #0052a3;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 4px;
		margin-bottom: 1rem;
	}
</style>
```

**File: `src/routes/signup/+page.server.ts`**

```typescript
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
		const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);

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
```

### 7. Login Route

**File: `src/routes/login/+page.svelte`**

```svelte
<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	export let form: ActionData;
</script>

<div class="container">
	<h1>Log In</h1>

	<form method="POST" use:enhance>
		{#if form?.error}
			<div class="error">{form.error}</div>
		{/if}

		<label>
			Email
			<input type="email" name="email" required />
		</label>

		<label>
			Password
			<input type="password" name="password" required />
		</label>

		<button type="submit">Log In</button>
	</form>

	<p>
		Don't have an account? <a href="/signup">Sign up</a>
	</p>
</div>

<style>
	.container {
		max-width: 400px;
		margin: 2rem auto;
		padding: 2rem;
	}

	label {
		display: block;
		margin-bottom: 1rem;
	}

	input {
		display: block;
		width: 100%;
		padding: 0.5rem;
		margin-top: 0.25rem;
	}

	button {
		width: 100%;
		padding: 0.75rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
	}

	button:hover {
		background: #0052a3;
	}

	.error {
		background: #ffebee;
		color: #c62828;
		padding: 0.75rem;
		border-radius: 4px;
		margin-bottom: 1rem;
	}
</style>
```

**File: `src/routes/login/+page.server.ts`**

```typescript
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
		const result = await query('SELECT id, password_hash FROM users WHERE email = $1', [email]);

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
		await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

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
```

### 8. Dashboard (Protected Route)

**File: `src/routes/dashboard/+page.server.ts`**

```typescript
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
```

**File: `src/routes/dashboard/+page.svelte`**

```svelte
<script lang="ts">
	import type { PageData } from './$types';

	export let data: PageData;
</script>

<div class="container">
	<header>
		<h1>Dashboard</h1>
		<p>Welcome, {data.user.name}!</p>
	</header>

	<div class="content">
		<div class="card">
			<h2>Prescription Queue</h2>
			<p>No prescriptions loaded yet.</p>
			<button disabled>Load Demo Data</button>
			<p class="note">Demo data will be available in Phase 1</p>
		</div>

		<div class="card">
			<h2>Archive</h2>
			<p>No archived prescriptions yet.</p>
		</div>
	</div>

	<form method="POST" action="/api/auth/logout">
		<button type="submit" class="logout">Log Out</button>
	</form>
</div>

<style>
	.container {
		max-width: 1200px;
		margin: 2rem auto;
		padding: 2rem;
	}

	header {
		margin-bottom: 2rem;
	}

	.content {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 2rem;
	}

	.card {
		border: 1px solid #ddd;
		border-radius: 8px;
		padding: 1.5rem;
	}

	button {
		padding: 0.75rem 1.5rem;
		background: #0066cc;
		color: white;
		border: none;
		border-radius: 4px;
		cursor: pointer;
	}

	button:disabled {
		background: #ccc;
		cursor: not-allowed;
	}

	button:hover:not(:disabled) {
		background: #0052a3;
	}

	.logout {
		background: #d32f2f;
		margin-top: 2rem;
	}

	.logout:hover {
		background: #b71c1c;
	}

	.note {
		font-size: 0.875rem;
		color: #666;
		margin-top: 0.5rem;
	}
</style>
```

### 9. Logout Endpoint

**File: `src/routes/api/auth/logout/+server.ts`**

```typescript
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
```

### 10. Landing Page

**File: `src/routes/+page.svelte`**

```svelte
<div class="container">
	<h1>NDC Validation & Quantity Calculator</h1>
	<p class="subtitle">Pharmacy prescription validation tool</p>

	<div class="actions">
		<a href="/login" class="button primary">Log In</a>
		<a href="/signup" class="button secondary">Sign Up</a>
	</div>

	<div class="info">
		<h2>What This Tool Does</h2>
		<ul>
			<li>Validates NDC codes from e-prescriptions</li>
			<li>Identifies mismatches and obsolete NDCs</li>
			<li>Handles controlled substances and compounds</li>
			<li>Maintains complete audit trail</li>
		</ul>
	</div>
</div>

<style>
	.container {
		max-width: 800px;
		margin: 4rem auto;
		padding: 2rem;
		text-align: center;
	}

	h1 {
		font-size: 2.5rem;
		margin-bottom: 0.5rem;
	}

	.subtitle {
		font-size: 1.25rem;
		color: #666;
		margin-bottom: 2rem;
	}

	.actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
		margin-bottom: 3rem;
	}

	.button {
		padding: 0.75rem 2rem;
		border-radius: 4px;
		text-decoration: none;
		font-weight: 500;
	}

	.button.primary {
		background: #0066cc;
		color: white;
	}

	.button.primary:hover {
		background: #0052a3;
	}

	.button.secondary {
		background: white;
		color: #0066cc;
		border: 2px solid #0066cc;
	}

	.button.secondary:hover {
		background: #f0f0f0;
	}

	.info {
		text-align: left;
		margin-top: 3rem;
		padding: 2rem;
		background: #f5f5f5;
		border-radius: 8px;
	}

	.info ul {
		list-style-position: inside;
	}

	.info li {
		margin: 0.5rem 0;
	}
</style>
```

### 11. Root Layout

**File: `src/routes/+layout.svelte`**

```svelte
<script lang="ts">
	import { page } from '$app/stores';
</script>

<div class="app">
	{#if $page.url.pathname.startsWith('/dashboard')}
		<nav class="nav">
			<div class="nav-content">
				<a href="/dashboard" class="logo">NDC Validator</a>
				<form method="POST" action="/api/auth/logout">
					<button type="submit" class="nav-button">Log Out</button>
				</form>
			</div>
		</nav>
	{/if}

	<main>
		<slot />
	</main>
</div>

<style>
	:global(body) {
		margin: 0;
		font-family:
			-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
	}

	.app {
		min-height: 100vh;
		background: #fafafa;
	}

	.nav {
		background: white;
		border-bottom: 1px solid #e0e0e0;
		padding: 1rem 2rem;
	}

	.nav-content {
		max-width: 1200px;
		margin: 0 auto;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.logo {
		font-size: 1.25rem;
		font-weight: 600;
		color: #0066cc;
		text-decoration: none;
	}

	.nav-button {
		padding: 0.5rem 1rem;
		background: transparent;
		border: 1px solid #ddd;
		border-radius: 4px;
		cursor: pointer;
	}

	.nav-button:hover {
		background: #f0f0f0;
	}

	main {
		min-height: calc(100vh - 60px);
	}
</style>
```

---

## Validation & Testing

### Manual Testing Checklist

1. **Sign Up Flow**
   - [ ] Navigate to `/signup`
   - [ ] Try to submit empty form (should show validation errors)
   - [ ] Try mismatched passwords (should show error)
   - [ ] Try password < 8 characters (should show error)
   - [ ] Successfully sign up with valid data
   - [ ] Should redirect to dashboard
   - [ ] Try to sign up again with same email (should show error)

2. **Login Flow**
   - [ ] Navigate to `/login`
   - [ ] Try wrong password (should show error)
   - [ ] Try non-existent email (should show error)
   - [ ] Successfully log in with correct credentials
   - [ ] Should redirect to dashboard
   - [ ] Should see welcome message with user name

3. **Session Management**
   - [ ] After login, refresh page (should stay logged in)
   - [ ] Check browser cookies (should have `session` cookie)
   - [ ] Try accessing `/dashboard` without logging in (should redirect to `/login`)
   - [ ] Log out (should redirect to `/login`)
   - [ ] Try accessing `/dashboard` after logout (should redirect to `/login`)

4. **Database Verification**

   ```sql
   -- Check users were created
   SELECT id, email, name, created_at FROM users;

   -- Check sessions
   SELECT user_id, expires_at, created_at FROM sessions;

   -- Check session expiry
   SELECT * FROM sessions WHERE expires_at > NOW();
   ```

### Automated Tests (Optional)

Create `tests/auth.test.ts`:

```typescript
import { expect, test } from '@playwright/test';

test('sign up flow', async ({ page }) => {
	await page.goto('/signup');
	await page.fill('input[name="name"]', 'Test User');
	await page.fill('input[name="email"]', 'test@example.com');
	await page.fill('input[name="password"]', 'password123');
	await page.fill('input[name="confirmPassword"]', 'password123');
	await page.click('button[type="submit"]');
	await expect(page).toHaveURL('/dashboard');
	await expect(page.locator('h1')).toContainText('Dashboard');
});

test('login flow', async ({ page }) => {
	await page.goto('/login');
	await page.fill('input[name="email"]', 'test@example.com');
	await page.fill('input[name="password"]', 'password123');
	await page.click('button[type="submit"]');
	await expect(page).toHaveURL('/dashboard');
});

test('logout flow', async ({ page }) => {
	// Login first
	await page.goto('/login');
	await page.fill('input[name="email"]', 'test@example.com');
	await page.fill('input[name="password"]', 'password123');
	await page.click('button[type="submit"]');

	// Logout
	await page.click('button:has-text("Log Out")');
	await expect(page).toHaveURL('/login');

	// Should not be able to access dashboard
	await page.goto('/dashboard');
	await expect(page).toHaveURL('/login');
});
```

---

## Success Criteria

✅ **Phase 0 is complete when:**

1. User can sign up with email/password
2. User can log in with credentials
3. User sees personalized dashboard after login
4. Session persists across page refreshes
5. User can log out
6. Protected routes redirect to login when not authenticated
7. Database has all tables created (even if some are unused until later phases)
8. No console errors
9. Code is organized and follows TypeScript best practices

---

## Common Issues & Solutions

**Issue:** Can't connect to PostgreSQL

- **Solution:** Ensure PostgreSQL is running, check DATABASE_URL in .env

**Issue:** bcrypt installation fails on Apple Silicon

- **Solution:** Install Xcode command line tools: `xcode-select --install`

**Issue:** Session not persisting

- **Solution:** Check cookie settings, ensure httpOnly and sameSite are set correctly

**Issue:** Database migrations fail

- **Solution:** Drop all tables and rerun: `DROP TABLE IF EXISTS audit_logs, prescriptions, sessions, users CASCADE;`

**Issue:** TypeScript errors in database queries

- **Solution:** Install types: `npm install -D @types/pg`

---

## Next Steps

Once Phase 0 is complete, proceed to:

- **Phase 1:** Core validation with standard prescriptions and demo data

**What to build next:**

- FDA NDC Directory API integration
- RxNorm API integration
- Prescription validation logic
- Demo data generator (20 simple prescriptions)
- Manual review UI
