# Task 2a Brief: Password Reset Token Model (Prisma Schema)

## Task Description
Add PasswordResetToken model to Prisma schema for the password reset flow (opaque token in DB with userId, tokenHash, expiresAt, used flag).

## Files to Modify
- `backend/prisma/schema.prisma` - add PasswordResetToken model after User model

## Requirements (from plan)

### Step 1: Add PasswordResetToken model to schema.prisma
```prisma
// backend/prisma/schema.prisma - add after User model (around line 72)

model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String
  expiresAt DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
}
```

### Step 2: Generate Prisma client and push schema
Run: `cd backend && npx prisma generate && npx prisma db push`
Expected: Success, new table created

## Global Constraints
- Follow existing code style: path aliases, Prisma conventions
- Password hashing: bcrypt with 12 rounds (consistent with authRoutes.ts)
- Prisma: run `prisma generate` and `prisma db push` after schema changes

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2a-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)