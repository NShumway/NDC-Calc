# Phase 5: Polish & Deploy

## Overview

This final phase adds production-ready features, comprehensive testing, error handling, and deployment to GCP Cloud Run. By the end, the application is ready for real-world use.

## Goals

✅ NDC format validator and auto-fixer
✅ Personal analytics dashboard
✅ Audit log export functionality
✅ Comprehensive error handling
✅ Loading states and UX polish
✅ Testing suite (unit + integration)
✅ API response time optimization
✅ GCP Cloud Run deployment
✅ Documentation (README, API docs, user guide)

---

## Prerequisites

- Phases 0-4 complete
- 100 prescriptions in demo data
- All features working locally
- Database migrations stable

---

## NDC Format Validator/Fixer

**File: `src/lib/utils/ndc-formatter.ts`**

```typescript
export interface NDCFormatResult {
  original: string;
  formatted: string;
  format: '10-digit' | '11-digit' | '12-digit' | 'invalid';
  segments: {
    labeler: string;
    product: string;
    package: string;
  } | null;
  valid: boolean;
  errors: string[];
}

export function analyzeNDC(ndc: string): NDCFormatResult {
  const result: NDCFormatResult = {
    original: ndc,
    formatted: '',
    format: 'invalid',
    segments: null,
    valid: false,
    errors: [],
  };

  // Remove all non-digits
  const digits = ndc.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 12) {
    result.errors.push(`Invalid length: ${digits.length} digits (expected 10-12)`);
    return result;
  }

  // Determine format and normalize to 11 digits (5-4-2)
  let normalized: string;

  if (digits.length === 10) {
    // Could be 4-4-2, 5-3-2, or 5-4-1
    // Most common: 5-4-1 (pad last segment)
    result.format = '10-digit';
    normalized = digits.substring(0, 9) + '0' + digits.substring(9);
  } else if (digits.length === 11) {
    result.format = '11-digit';
    normalized = digits;
  } else if (digits.length === 12) {
    // 6-4-2 format, remove leading zero from first segment
    result.format = '12-digit';
    normalized = digits.substring(1);
  } else {
    result.errors.push('Unable to normalize NDC format');
    return result;
  }

  // Format as 5-4-2
  const labeler = normalized.substring(0, 5);
  const product = normalized.substring(5, 9);
  const packageCode = normalized.substring(9, 11);

  result.formatted = `${labeler}-${product}-${packageCode}`;
  result.segments = {
    labeler,
    product,
    package: packageCode,
  };
  result.valid = true;

  return result;
}

export function formatNDC(ndc: string): string {
  const result = analyzeNDC(ndc);
  return result.valid ? result.formatted : ndc;
}
```

**File: `src/routes/tools/ndc-formatter/+page.svelte`**

```svelte
<script lang="ts">
  import { analyzeNDC, type NDCFormatResult } from '$lib/utils/ndc-formatter';

  let input = '';
  let result: NDCFormatResult | null = null;

  function analyze() {
    if (!input.trim()) {
      result = null;
      return;
    }
    result = analyzeNDC(input);
  }

  function clear() {
    input = '';
    result = null;
  }
</script>

<div class="container">
  <h1>NDC Format Validator</h1>
  <p class="subtitle">Validate and format National Drug Codes</p>

  <div class="tool">
    <label>
      Enter NDC (any format):
      <input
        type="text"
        bind:value={input}
        on:input={analyze}
        placeholder="12345-678-90 or 1234567890"
      />
    </label>

    {#if result}
      <div class="result {result.valid ? 'valid' : 'invalid'}">
        <h3>{result.valid ? '✓ Valid NDC' : '✗ Invalid NDC'}</h3>

        <div class="result-section">
          <div><strong>Original:</strong> {result.original}</div>
          {#if result.valid}
            <div><strong>Formatted (5-4-2):</strong> <code>{result.formatted}</code></div>
            <div><strong>Format:</strong> {result.format}</div>
            {#if result.segments}
              <div class="segments">
                <strong>Segments:</strong>
                <ul>
                  <li>Labeler: <code>{result.segments.labeler}</code></li>
                  <li>Product: <code>{result.segments.product}</code></li>
                  <li>Package: <code>{result.segments.package}</code></li>
                </ul>
              </div>
            {/if}
          {/if}

          {#if result.errors.length > 0}
            <div class="errors">
              <strong>Errors:</strong>
              <ul>
                {#each result.errors as error}
                  <li>{error}</li>
                {/each}
              </ul>
            </div>
          {/if}
        </div>

        {#if result.valid}
          <button on:click={() => navigator.clipboard.writeText(result.formatted)} class="button">
            Copy Formatted NDC
          </button>
        {/if}
      </div>
    {/if}

    <button on:click={clear} class="button secondary">Clear</button>
  </div>

  <a href="/dashboard" class="back-link">← Back to Dashboard</a>
</div>

<style>
  .container {
    max-width: 800px;
    margin: 2rem auto;
    padding: 2rem;
  }

  .subtitle {
    color: #666;
    margin-bottom: 2rem;
  }

  .tool {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 2rem;
    margin-bottom: 2rem;
  }

  label {
    display: block;
    margin-bottom: 1rem;
  }

  input {
    width: 100%;
    padding: 0.75rem;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 1rem;
    margin-top: 0.5rem;
  }

  .result {
    margin-top: 2rem;
    padding: 1.5rem;
    border-radius: 4px;
  }

  .result.valid {
    background: #c8e6c9;
    border: 2px solid #2e7d32;
  }

  .result.invalid {
    background: #ffcdd2;
    border: 2px solid #c62828;
  }

  .result-section {
    margin: 1rem 0;
  }

  .result-section > div {
    margin: 0.5rem 0;
  }

  code {
    background: rgba(0, 0, 0, 0.1);
    padding: 0.25rem 0.5rem;
    border-radius: 3px;
    font-family: 'Courier New', monospace;
  }

  .segments ul,
  .errors ul {
    margin: 0.5rem 0;
    padding-left: 1.5rem;
  }

  .button {
    padding: 0.75rem 1.5rem;
    background: #0066cc;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    margin-right: 1rem;
  }

  .button:hover {
    background: #0052a3;
  }

  .button.secondary {
    background: white;
    color: #0066cc;
    border: 2px solid #0066cc;
  }

  .back-link {
    color: #0066cc;
    text-decoration: none;
  }

  .back-link:hover {
    text-decoration: underline;
  }
</style>
```

---

## Personal Analytics

**File: `src/routes/analytics/+page.server.ts`**

```typescript
import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
  const sessionToken = cookies.get('session');
  if (!sessionToken) throw redirect(303, '/login');

  const user = await getSessionUser(sessionToken);
  if (!user) throw redirect(303, '/login');

  // Get statistics
  const totalResult = await query(
    'SELECT COUNT(*) as count FROM prescriptions WHERE user_id = $1',
    [user.id]
  );

  const reviewedResult = await query(
    'SELECT COUNT(*) as count FROM prescriptions WHERE user_id = $1 AND status = $2',
    [user.id, 'archived']
  );

  const criticalResult = await query(
    'SELECT COUNT(*) as count FROM prescriptions WHERE user_id = $1 AND severity = $2',
    [user.id, 'critical']
  );

  const autoApprovedResult = await query(
    'SELECT COUNT(*) as count FROM prescriptions WHERE user_id = $1 AND status = $2',
    [user.id, 'auto_approved']
  );

  // Get breakdown by match type
  const matchTypeResult = await query(
    `SELECT match_type, COUNT(*) as count
     FROM prescriptions
     WHERE user_id = $1
     GROUP BY match_type
     ORDER BY count DESC`,
    [user.id]
  );

  // Get recent activity
  const recentResult = await query(
    `SELECT DATE(created_at) as date, COUNT(*) as count
     FROM prescriptions
     WHERE user_id = $1
     GROUP BY DATE(created_at)
     ORDER BY date DESC
     LIMIT 30`,
    [user.id]
  );

  return {
    user,
    stats: {
      total: parseInt(totalResult.rows[0]?.count || '0'),
      reviewed: parseInt(reviewedResult.rows[0]?.count || '0'),
      critical: parseInt(criticalResult.rows[0]?.count || '0'),
      autoApproved: parseInt(autoApprovedResult.rows[0]?.count || '0'),
    },
    matchTypes: matchTypeResult.rows,
    recentActivity: recentResult.rows,
  };
};
```

**File: `src/routes/analytics/+page.svelte`**

```svelte
<script lang="ts">
  import type { PageData } from './$types';

  export let data: PageData;

  $: autoApprovalRate =
    data.stats.total > 0
      ? ((data.stats.autoApproved / data.stats.total) * 100).toFixed(1)
      : '0';
</script>

<div class="container">
  <h1>Personal Analytics</h1>
  <p>Statistics for {data.user.name}</p>

  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-number">{data.stats.total}</div>
      <div class="stat-label">Total Prescriptions</div>
    </div>

    <div class="stat-card">
      <div class="stat-number">{data.stats.reviewed}</div>
      <div class="stat-label">Reviewed & Archived</div>
    </div>

    <div class="stat-card">
      <div class="stat-number">{data.stats.autoApproved}</div>
      <div class="stat-label">Auto-Approved</div>
    </div>

    <div class="stat-card">
      <div class="stat-number">{autoApprovalRate}%</div>
      <div class="stat-label">Auto-Approval Rate</div>
    </div>

    <div class="stat-card critical">
      <div class="stat-number">{data.stats.critical}</div>
      <div class="stat-label">Critical Issues</div>
    </div>
  </div>

  <div class="section">
    <h2>Match Type Breakdown</h2>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Match Type</th>
            <th>Count</th>
            <th>Percentage</th>
          </tr>
        </thead>
        <tbody>
          {#each data.matchTypes as matchType}
            <tr>
              <td class="match-type">{matchType.match_type.replace('_', ' ')}</td>
              <td>{matchType.count}</td>
              <td>
                {data.stats.total > 0
                  ? ((parseInt(matchType.count) / data.stats.total) * 100).toFixed(1)
                  : '0'}%
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <div class="section">
    <h2>Recent Activity</h2>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Prescriptions Processed</th>
          </tr>
        </thead>
        <tbody>
          {#each data.recentActivity as activity}
            <tr>
              <td>{new Date(activity.date).toLocaleDateString()}</td>
              <td>{activity.count}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <a href="/dashboard" class="button">Back to Dashboard</a>
</div>

<style>
  .container {
    max-width: 1200px;
    margin: 2rem auto;
    padding: 2rem;
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin: 2rem 0;
  }

  .stat-card {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 1.5rem;
    text-align: center;
  }

  .stat-card.critical {
    border-color: #c62828;
  }

  .stat-number {
    font-size: 2.5rem;
    font-weight: 700;
    color: #0066cc;
  }

  .stat-card.critical .stat-number {
    color: #c62828;
  }

  .stat-label {
    font-size: 0.875rem;
    color: #666;
    margin-top: 0.5rem;
  }

  .section {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 2rem;
    margin: 2rem 0;
  }

  .table-container {
    overflow-x: auto;
    margin-top: 1rem;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 1rem;
    text-align: left;
    border-bottom: 1px solid #e0e0e0;
  }

  th {
    background: #f5f5f5;
    font-weight: 600;
  }

  .match-type {
    text-transform: capitalize;
  }

  .button {
    display: inline-block;
    padding: 0.75rem 1.5rem;
    background: #0066cc;
    color: white;
    border-radius: 4px;
    text-decoration: none;
    margin-top: 2rem;
  }

  .button:hover {
    background: #0052a3;
  }
</style>
```

---

## Comprehensive Error Handling

**File: `src/lib/server/utils/error-handler.ts`**

```typescript
export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function handleAPIError(error: unknown): {
  message: string;
  statusCode: number;
} {
  if (error instanceof AppError) {
    return {
      message: error.message,
      statusCode: error.statusCode,
    };
  }

  if (error instanceof Error) {
    console.error('Unexpected error:', error);
    return {
      message: 'An unexpected error occurred',
      statusCode: 500,
    };
  }

  return {
    message: 'Unknown error',
    statusCode: 500,
  };
}
```

**Wrap API routes:**

```typescript
// Example: src/routes/api/demo/load/+server.ts
export const POST: RequestHandler = async ({ cookies }) => {
  try {
    // ... existing code
  } catch (error) {
    const { message, statusCode } = handleAPIError(error);
    return json({ error: message }, { status: statusCode });
  }
};
```

---

## Testing Suite

**File: `tests/validation.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { analyzeNDC } from '$lib/utils/ndc-formatter';
import { parseSIG, calculateQuantityNeeded } from '$lib/server/utils/sig-parser';

describe('NDC Formatter', () => {
  it('formats 11-digit NDC correctly', () => {
    const result = analyzeNDC('68180051301');
    expect(result.formatted).toBe('68180-0513-01');
    expect(result.valid).toBe(true);
  });

  it('formats 10-digit NDC with padding', () => {
    const result = analyzeNDC('6818051301');
    expect(result.valid).toBe(true);
    expect(result.formatted).toBe('68180-5130-01');
  });

  it('handles NDC with dashes', () => {
    const result = analyzeNDC('68180-0513-01');
    expect(result.formatted).toBe('68180-0513-01');
    expect(result.valid).toBe(true);
  });

  it('rejects invalid length', () => {
    const result = analyzeNDC('12345');
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe('SIG Parser', () => {
  it('parses "once daily"', () => {
    const result = parseSIG('Take 1 tablet once daily');
    expect(result.quantity).toBe(1);
    expect(result.frequency).toBe(1);
  });

  it('parses "twice daily"', () => {
    const result = parseSIG('Take 2 tablets twice daily');
    expect(result.quantity).toBe(2);
    expect(result.frequency).toBe(2);
  });

  it('detects "as needed"', () => {
    const result = parseSIG('Take 1 tablet as needed');
    expect(result.asNeeded).toBe(true);
  });

  it('calculates quantity correctly', () => {
    const quantity = calculateQuantityNeeded('Take 1 tablet twice daily', 30);
    expect(quantity).toBe(60); // 1 * 2 * 30
  });
});
```

**Run tests:**
```bash
npm install -D vitest @vitest/ui
npx vitest
```

---

## GCP Cloud Run Deployment

### 1. Create Dockerfile

**File: `Dockerfile`**

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/build build/
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules node_modules/

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "build"]
```

### 2. Create .dockerignore

**File: `.dockerignore`**

```
node_modules
.svelte-kit
.git
.env
.env.*
!.env.example
*.md
.vscode
.idea
```

### 3. Deploy Script

**File: `scripts/deploy.sh`**

```bash
#!/bin/bash

# Configuration
PROJECT_ID="your-gcp-project-id"
REGION="us-central1"
SERVICE_NAME="ndc-validator"
DATABASE_URL="your-cloud-sql-connection-string"

# Build and push image
gcloud builds submit --tag gcr.io/$PROJECT_ID/$SERVICE_NAME

# Deploy to Cloud Run
gcloud run deploy $SERVICE_NAME \
  --image gcr.io/$PROJECT_ID/$SERVICE_NAME \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --set-env-vars "DATABASE_URL=$DATABASE_URL" \
  --set-env-vars "NODE_ENV=production" \
  --memory 1Gi \
  --cpu 1 \
  --max-instances 10

echo "Deployment complete!"
echo "Service URL:"
gcloud run services describe $SERVICE_NAME --region $REGION --format 'value(status.url)'
```

Make executable:
```bash
chmod +x scripts/deploy.sh
```

### 4. Cloud SQL Setup

```bash
# Create PostgreSQL instance
gcloud sql instances create ndc-postgres \
  --database-version=POSTGRES_15 \
  --tier=db-f1-micro \
  --region=us-central1

# Create database
gcloud sql databases create ndc_calc --instance=ndc-postgres

# Get connection string
gcloud sql instances describe ndc-postgres --format='value(connectionName)'
```

---

## Documentation

**File: `README.md`**

```markdown
# NDC Validation & Quantity Calculator

Pharmacy prescription validation tool that validates NDC codes from e-prescriptions and calculates accurate dispense quantities.

## Features

- ✅ Validate NDC codes via FDA NDC Directory
- ✅ Normalize drug names via RxNorm
- ✅ Handle DAW (Dispense As Written) codes
- ✅ Track refill authorization
- ✅ Detect controlled substances (DEA schedules)
- ✅ Validate compound prescriptions
- ✅ Auto-approve perfect matches
- ✅ Complete audit trail
- ✅ Batch processing (100+ prescriptions)
- ✅ Personal analytics dashboard

## Tech Stack

- **Frontend**: SvelteKit + Svelte
- **Backend**: SvelteKit API routes
- **Database**: PostgreSQL
- **APIs**: FDA NDC Directory, RxNorm, FDA Orange Book
- **Deployment**: GCP Cloud Run

## Local Development

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- npm or pnpm

### Setup

1. Clone repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create `.env` file:
   ```env
   DATABASE_URL=postgresql://username:password@localhost:5432/ndc_calc
   SESSION_SECRET=your-random-secret
   NODE_ENV=development
   ```

4. Run database migrations:
   ```bash
   npx tsx scripts/migrate.ts
   ```

5. Start development server:
   ```bash
   npm run dev
   ```

6. Open http://localhost:5173

### Running Tests

```bash
npm test
```

## Deployment

See `docs/deployment.md` for detailed deployment instructions.

## License

MIT
```

---

## Success Criteria

✅ **Phase 5 is complete when:**

1. NDC format validator tool works
2. Personal analytics dashboard shows statistics
3. Error handling covers all API routes
4. Loading states displayed for all async operations
5. Testing suite passes (>80% coverage)
6. Application deploys successfully to GCP Cloud Run
7. Documentation complete (README, deployment guide)
8. Performance optimized (<2s response times)
9. No critical bugs in production
10. Audit logs exportable

---

## Production Checklist

Before launching:

- [ ] All environment variables configured
- [ ] Database backups enabled
- [ ] API rate limiting configured
- [ ] Error monitoring setup (e.g., Sentry)
- [ ] SSL/HTTPS enforced
- [ ] Session security reviewed
- [ ] CORS configured correctly
- [ ] Audit logging tested
- [ ] User acceptance testing complete
- [ ] Performance benchmarks met
- [ ] Documentation reviewed

---

## Post-Launch

**Monitor:**
- API response times
- Error rates
- User session durations
- Most common NDC issues

**Future Enhancements (Phase 6+):**
- CSV batch upload
- Prescriber quality tracking
- Mobile responsiveness
- Advanced analytics
- Email notifications
- API for external integrations

---

**Congratulations! The NDC Validation & Quantity Calculator is production-ready.**
