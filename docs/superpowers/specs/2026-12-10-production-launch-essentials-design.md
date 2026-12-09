# Production Launch Essentials - Design Document

**Date:** 2026-12-10  
**Project:** Convention Booking System  
**Scope:** Three essential production readiness tasks

---

## Task 1: Fix TypeScript Path Aliases in Backend

### Problem
The backend uses TypeScript path aliases (e.g., `@config/*`, `@routes/*`) defined in `tsconfig.json`. When running `npm run build` (which runs `tsc`), the compiled JavaScript in `dist/` retains these aliases, causing `node dist/server.js` to fail with module resolution errors.

### Solution
1. Install `tsc-alias` as a devDependency
2. Update `backend/package.json` build script from `"build": "tsc"` to `"build": "tsc && tsc-alias"`
3. `tsc-alias` will rewrite import paths in the compiled output to relative paths

### Files to Modify
- `backend/package.json` - add devDependency and update build script

---

## Task 2: Password Management & Profile/Security Page

### Backend: Database Schema
Add `PasswordResetToken` model to Prisma schema:
```prisma
model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String   // bcrypt hash of the token
  expiresAt DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
}
```

### Backend: Auth Routes (`authRoutes.ts`)
Add three new endpoints:

1. **POST /api/auth/change-password** (authenticated)
   - Body: `{ currentPassword: string, newPassword: string }`
   - Validates current password, hashes new password (bcrypt, 12 rounds), updates user
   - Rate limited (5 requests per 15 min)

2. **POST /api/auth/forgot-password** (public)
   - Body: `{ email: string }`
   - Finds user by email (always returns success to prevent enumeration)
   - Generates secure random token (32 bytes), stores bcrypt hash in `PasswordResetToken`
   - Sends reset link via `notificationService.sendPasswordResetEmail()`
   - Token expires in 1 hour

3. **POST /api/auth/reset-password** (public)
   - Body: `{ token: string, password: string }`
   - Finds token by hash comparison, validates expiry and `used` flag
   - Hashes new password, updates user, marks token as used
   - Returns success

### Backend: Notification Service (`notification.service.ts`)
Add `sendPasswordResetEmail(payload)` method:
- Generates reset URL: `${config.frontendUrl}/reset-password?token=${rawToken}`
- When SMTP not configured: logs clearly to console:
  ```
  [Password Reset Link] To=user@example.com | Link=http://localhost:5173/reset-password?token=abc123...
  ```
- When SMTP configured: sends HTML email with reset link

### Frontend: New Pages
1. **ProfilePage.tsx** at `/profile` (OWNER, MANAGER)
   - Tab 1: Profile - name, email (read-only email, editable name)
   - Tab 2: Security - change password form (current, new, confirm)

2. **ForgotPasswordPage.tsx** at `/forgot-password` (public)
   - Email input, submit button
   - Success message: "If an account exists, a reset link has been sent"

3. **ResetPasswordPage.tsx** at `/reset-password?token=xxx` (public)
   - Password + confirm inputs, submit button
   - Validates token via API, shows success/error

### Frontend: Updates
- `AuthContext.tsx` - add `changePassword(current, new)` method
- `api.ts` - add endpoints for change-password, forgot-password, reset-password
- `App.tsx` - add new routes with appropriate protection
- `types/index.ts` - add types for new API responses

---

## Task 3: Image Upload for Organization Logo & Hall Photos

### Backend: Database Schema
Add `photos` field to `Hall` model:
```prisma
model Hall {
  // ... existing fields ...
  photos String[] @default([])
}
```

### Backend: Upload Routes (`uploadRoutes.ts`)
Create new route file with multer configuration:

**Storage Strategy:**
- Local disk storage (default, works out of the box):
  - Organization logos: `./uploads/orgs/{orgId}/logo-{timestamp}.{ext}`
  - Hall photos: `./uploads/halls/{hallId}/photo-{timestamp}-{index}.{ext}`
- Cloudinary fallback: if `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` env vars set, use Cloudinary instead

**Validation:**
- File types: `image/jpeg`, `image/png`, `image/webp`
- Max file size: 5MB
- Max files per upload: 1 for logo, 10 for hall photos

**Endpoints:**
1. **POST /api/upload/org-logo** (OWNER)
   - Single file upload (`logo`)
   - Updates `Organization.logo` with file URL/path
   - Returns `{ logo: string }`

2. **POST /api/upload/hall-photos** (OWNER)
   - Multiple files upload (`photos`, max 10)
   - Appends to `Hall.photos` array
   - Returns `{ photos: string[] }`

3. **DELETE /api/upload/hall-photos/:photoId** (OWNER)
   - Removes photo from `Hall.photos` array
   - Deletes file from disk (if local)

**Static Serving:**
- Add `app.use('/uploads', express.static('uploads'))` in `app.ts`
- Files accessible at `http://localhost:3000/uploads/orgs/...` or `http://localhost:3000/uploads/halls/...`

### Frontend: Updates
1. **OwnerSettingsPage.tsx** - Add logo upload section:
   - Drag & drop / click to upload
   - Preview current logo
   - Upload button with progress

2. **HallsPage.tsx** - Add photo upload for each hall:
   - Multiple file upload per hall
   - Gallery display of uploaded photos
   - Delete photo capability

3. **PublicVenuesPage.tsx** & **PublicVenueDetailPage.tsx** - Display hall photos:
   - Show first photo as thumbnail in venue cards
   - Photo gallery in venue detail page

4. **api.ts** - Add upload endpoints with FormData support

---

## Security Considerations

- All password operations use bcrypt with 12 rounds
- Password reset tokens are opaque, single-use, 1-hour expiry
- Forgot password always returns success (no user enumeration)
- File uploads validated by MIME type and size
- Upload routes protected by auth + role (OWNER only)
- Static file serving only for uploads directory (no directory traversal)

---

## Implementation Order

1. Task 1: TypeScript path aliases (quick, foundational)
2. Task 2: Password management (backend first, then frontend)
3. Task 3: Image upload (backend first, then frontend)

Each task can be verified independently before moving to the next.