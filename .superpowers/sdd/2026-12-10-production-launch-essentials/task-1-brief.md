# Task 1 Brief: Fix TypeScript Path Aliases

## Task Description
Fix production TypeScript path aliases in /backend: install tsc-alias as a devDependency and update "build": "tsc && tsc-alias" in backend/package.json so node dist/server.js runs cleanly without module resolution errors.

## Files to Modify
- `backend/package.json` - add devDependency and update build script

## Requirements (from plan)

### Step 1: Install tsc-alias as devDependency
```bash
cd backend && npm install --save-dev tsc-alias
```

### Step 2: Update build script in package.json
```json
// backend/package.json
{
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc && tsc-alias",
    "start": "node dist/server.js",
    ...
  },
  "devDependencies": {
    ...,
    "tsc-alias": "^1.8.0"
  }
}
```

### Step 3: Verify build works
Run: `cd backend && npm run build && node dist/server.js`
Expected: Server starts without "Cannot find module" errors for path aliases

## Global Constraints
- Follow existing code style
- No breaking changes to existing functionality
- TypeScript path aliases must resolve correctly in production build

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-1-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)