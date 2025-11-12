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
