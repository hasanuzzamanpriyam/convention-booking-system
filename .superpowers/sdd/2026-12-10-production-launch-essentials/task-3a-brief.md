# Task 3a Brief: Hall Photos Schema Update

## Task Description
Add photos field (String[]) to Hall model in Prisma schema.

## Files to Modify
- `backend/prisma/schema.prisma` - add photos field to Hall model

## Requirements (from plan)

### Step 1: Add photos field to Hall model
```prisma
// backend/prisma/schema.prisma - in Hall model (around line 88)

model Hall {
  id             String   @id @default(cuid())
  organizationId String
  parentHallId   String?
  name           String
  capacity       Int
  basePrice      Decimal  @db.Decimal(12, 2)
  description    String?  @db.Text
  photos         String[] @default([])  // <-- ADD THIS LINE
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  // ... rest unchanged
}
```

### Step 2: Generate and push
Run: `cd backend && npx prisma generate && npx prisma db push`

## Global Constraints
- Follow existing Prisma conventions
- Run `prisma generate` and `prisma db push` after schema changes

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-3a-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)