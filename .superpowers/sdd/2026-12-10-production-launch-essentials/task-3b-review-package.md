# Task 3b Review Package

## Plan File
C:\laragon\www\convention-booking-system\docs\superpowers\plans\2026-12-10-production-launch-essentials.md

## Task Brief
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-3b-brief.md

## Implementer Report
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-3b-report.md

## Commit Range
BASE: 3884fbb
HEAD: a92ed3b

## Git Diff --stat (relevant files)
 backend/package.json                               |   2 +
 backend/src/app.ts                                 |   8 +
 backend/src/routes/uploadRoutes.ts                 | 137 +++++++
 backend/src/utils/upload.ts                        |  96 +++++

## Git Diff -U10 (relevant files)
```diff
diff --git a/backend/package.json b/backend/package.json
index 6aa34ba..c1a2de9 100644
--- a/backend/package.json
+++ b/backend/package.json
@@ -26,6 +26,7 @@
     "express-rate-limit": "^7.5.1",
     "helmet": "^7.1.0",
     "jsonwebtoken": "^9.0.3",
+    "multer": "^2.5.0",
     "nodemailer": "^10.6.4",
     "socket.io": "^4.7.5",
     "zod": "^3.22.4"
@@ -35,6 +36,7 @@
     "@types/cors": "^2.8.17",
     "@types/express": "^4.17.21",
     "@types/jsonwebtoken": "^9.0.10",
+    "@types/multer": "^2.3.0",
     "@types/node": "^20.11.0",
     "@types/nodemailer": "^8.0.2",
     "prisma": "^5.10.0",
```

```diff
diff --git a/backend/src/app.ts b/backend/src/app.ts
index d1375e3..019d977 100644
--- a/backend/src/app.ts
+++ b/backend/src/app.ts
@@ -1,6 +1,7 @@
 import express from 'express';
 import cors from 'cors';
 import helmet from 'helmet';
+import path from 'path';
 import { config } from '@config/index';
 import { errorHandler } from '@middleware/errorHandler';
 import { authMiddleware } from '@middleware/authMiddleware';
@@ -16,6 +17,7 @@ import { packageRouter } from '@routes/packageRoutes';
 import { reportRouter } from '@routes/reportRoutes';
 import { auditRouter } from '@routes/auditRoutes';
 import { cashHandoverRouter } from '@routes/cashHandoverRoutes';
+import { uploadRouter } from '@routes/uploadRoutes';

 export function createApp(): express.Application {
   const app = express();
@@ -44,6 +46,9 @@ export function createApp(): express.Application {
   app.use(express.json());
   app.use(express.urlencoded({ extended: true }));

+  // Static file serving for uploads
+  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
+
   // Public routes (no auth required)
   app.use('/api/health', healthRouter);
   app.use('/api/auth', authRouter);
@@ -60,6 +65,9 @@ export function createApp(): express.Application {
   app.use('/api/audit-logs', authMiddleware, auditRouter);
   app.use('/api/cash-handovers', authMiddleware, cashHandoverRouter);

+  // Upload routes (protected by auth + OWNER role)
+  app.use('/api/upload', authMiddleware, uploadRouter);
+
   app.use(errorHandler);

   return app;
```

```diff
diff --git a/backend/src/utils/upload.ts b/backend/src/utils/upload.ts
new file mode 100644
index 0000000..f228109
--- /dev/null
+++ b/backend/src/utils/upload.ts
@@ -0,0 +1,96 @@
+import multer from 'multer';
+import path from 'path';
+import fs from 'fs';
+import { Request } from 'express';
+import { config } from '@config/index';
+
+// Ensure upload directories exist
+const uploadDirs = ['uploads/orgs', 'uploads/halls'];
+for (const dir of uploadDirs) {
+  if (!fs.existsSync(dir)) {
+    fs.mkdirSync(dir, { recursive: true });
+  }
+}
+
+// File filter: images only
+const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
+  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
+  if (allowedMimes.includes(file.mimetype)) {
+    cb(null, true);
+  } else {
+    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
+  }
+};
+
+// Local disk storage
+const localStorage = multer.diskStorage({
+  destination: (req: Request, _file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
+    const orgId = req.user?.organizationId || 'temp';
+    const isOrgLogo = req.path.includes('org-logo');
+    const dir = isOrgLogo ? `uploads/orgs/${orgId}` : `uploads/halls/${req.body.hallId || 'temp'}`;
+    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
+    cb(null, dir);
+  },
+  filename: (req: Request, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
+    const ext = path.extname(file.originalname).toLowerCase();
+    const timestamp = Date.now();
+    const random = Math.random().toString(36).substring(2, 8);
+    const prefix = req.path.includes('org-logo') ? 'logo' : 'photo';
+    cb(null, `${prefix}-${timestamp}-${random}${ext}`);
+  },
+});
+
+// Cloudinary storage (optional)
+let cloudinaryStorage: multer.StorageEngine | null = null;
+if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
+  try {
+    const { v2: cloudinary } = require('cloudinary');
+    const { CloudinaryStorage } = require('multer-storage-cloudinary');
+
+    cloudinary.config({
+      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
+      api_key: process.env.CLOUDINARY_API_KEY,
+      api_secret: process.env.CLOUDINARY_API_SECRET,
+    });
+
+    cloudinaryStorage = new CloudinaryStorage({
+      cloudinary,
+      params: async (req: Request, _file: Express.Multer.File) => {
+        const orgId = req.user?.organizationId || 'temp';
+        const isOrgLogo = req.path.includes('org-logo');
+        const folder = isOrgLogo ? `hall-sync/orgs/${orgId}` : `hall-sync/halls/${req.body.hallId || 'temp'}`;
+        return {
+          folder,
+          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
+          transformation: [{ width: 1920, height: 1080, crop: 'limit', quality: 'auto' }],
+        };
+      },
+    });
+  } catch (e) {
+    console.warn('[Upload] Cloudinary configured but failed to initialize, falling back to local storage');
+  }
+}
+
+// Export configured multer instances
+export const uploadOrgLogo = multer({
+  storage: cloudinaryStorage || localStorage,
+  fileFilter,
+  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
+}).single('logo');
+
+export const uploadHallPhotos = multer({
+  storage: cloudinaryStorage || localStorage,
+  fileFilter,
+  limits: { fileSize: 5 * 1024 * 1024, files: 10 }, // 5MB each, max 10 files
+}).array('photos', 10);
+
+// Helper to get public URL for uploaded file
+export function getFileUrl(req: Request, file: Express.Multer.File): string {
+  if (file.path?.startsWith('http')) {
+    return file.path; // Cloudinary URL
+  }
+  // Local file: construct URL
+  const baseUrl = `${req.protocol}://${req.get('host')}`;
+  const relativePath = file.path.replace(/\\/g, '/').replace('uploads/', '');
+  return `${baseUrl}/uploads/${relativePath}`;
+}
```

```diff
diff --git a/backend/src/routes/uploadRoutes.ts b/backend/src/routes/uploadRoutes.ts
new file mode 100644
index 0000000..26a7458
--- /dev/null
+++ b/backend/src/routes/uploadRoutes.ts
@@ -0,0 +1,137 @@
+import { Router, Request, Response, NextFunction } from 'express';
+import multer from 'multer';
+import { prisma } from '@config/database';
+import { requireRole } from '@middleware/authMiddleware';
+import { ApiError } from '@utils/apiError';
+import { success } from '@utils/apiResponse';
+import { uploadOrgLogo, uploadHallPhotos, getFileUrl } from '@utils/upload';
+
+export const uploadRouter = Router();
+
+// All upload routes require OWNER role
+uploadRouter.use(requireRole('OWNER'));
+
+// POST /api/upload/org-logo
+uploadRouter.post('/org-logo', (req: Request, res: Response, next: NextFunction) => {
+  uploadOrgLogo(req, res, async (err) => {
+    if (err) {
+      if (err instanceof multer.MulterError) {
+        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
+      }
+      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
+    }
+
+    if (!req.file) {
+      return next(ApiError.badRequest('NO_FILE', 'No file uploaded'));
+    }
+
+    try {
+      const fileUrl = getFileUrl(req, req.file);
+      const orgId = req.user!.organizationId;
+
+      const updated = await prisma.organization.update({
+        where: { id: orgId },
+        data: { logo: fileUrl },
+        select: { logo: true },
+      });
+
+      res.json(success({ logo: updated.logo }));
+    } catch (e) {
+      next(e);
+    }
+  });
+});
+
+// POST /api/upload/hall-photos
+uploadRouter.post('/hall-photos', (req: Request, res: Response, next: NextFunction) => {
+  uploadHallPhotos(req, res, async (err) => {
+    if (err) {
+      if (err instanceof multer.MulterError) {
+        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
+      }
+      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
+    }
+
+    if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
+      return next(ApiError.badRequest('NO_FILES', 'No files uploaded'));
+    }
+
+    try {
+      const hallId = req.body.hallId;
+      if (!hallId) {
+        return next(ApiError.badRequest('HALL_ID_REQUIRED', 'hallId is required in form data'));
+      }
+
+      // Verify hall belongs to organization
+      const hall = await prisma.hall.findFirst({
+        where: { id: hallId, organizationId: req.user!.organizationId },
+      });
+      if (!hall) {
+        return next(ApiError.notFound('HALL_NOT_FOUND', 'Hall not found'));
+      }
+
+      const files = req.files as Express.Multer.File[];
+      const newPhotoUrls = files.map((file) => getFileUrl(req, file));
+
+      const updated = await prisma.hall.update({
+        where: { id: hallId },
+        data: { photos: { push: newPhotoUrls } }, // Append to array
+        select: { photos: true },
+      });
+
+      res.json(success({ photos: updated.photos }));
+    } catch (e) {
+      next(e);
+    }
+  });
+});
+
+// DELETE /api/upload/hall-photos/:photoIndex
+uploadRouter.delete('/hall-photos/:photoIndex', async (req: Request, res: Response, next: NextFunction) => {
+  try {
+    const hallId = req.body.hallId;
+    const photoIndex = parseInt(req.params.photoIndex, 10);
+
+    if (!hallId || isNaN(photoIndex)) {
+      throw ApiError.badRequest('INVALID_PARAMS', 'hallId and valid photoIndex required');
+    }
+
+    const hall = await prisma.hall.findFirst({
+      where: { id: hallId, organizationId: req.user!.organizationId },
+    });
+    if (!hall) {
+      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
+    }
+
+    // photos is a JSON field, cast to string[]
+    const photos = (hall.photos as string[]) || [];
+    if (photoIndex < 0 || photoIndex >= photos.length) {
+      throw ApiError.badRequest('INVALID_INDEX', 'Photo index out of range');
+    }
+
+    const photoUrl = photos[photoIndex];
+    const newPhotos = photos.filter((_, i) => i !== photoIndex);
+
+    // Delete local file if it's a local upload
+    if (photoUrl.includes('/uploads/')) {
+      const fs = require('fs');
+      const path = require('path');
+      const relativePath = photoUrl.split('/uploads/')[1];
+      const filePath = path.join(process.cwd(), 'uploads', relativePath);
+      if (fs.existsSync(filePath)) {
+        fs.unlinkSync(filePath);
+      }
+    }
+    // Note: Cloudinary deletion would require additional API call
+
+    const updated = await prisma.hall.update({
+      where: { id: hallId },
+      data: { photos: newPhotos },
+      select: { photos: true },
+    });
+
+    res.json(success({ photos: updated.photos, deleted: photoUrl }));
+  } catch (err) {
+    next(err);
+  }
+});
```

## Global Constraints (from plan)
- Follow existing code style: path aliases, Zod validation, ApiError/ApiResponse utilities, authMiddleware + requireRole
- File uploads: multer with disk storage, validate MIME type + size, static serving via `/uploads`
- Local storage (default, works out of the box), Cloudinary fallback if env vars set
- File validation: image/jpeg, image/png, image/webp, max 5MB
- Upload routes protected by auth + role (OWNER only)

## Task Requirements (from brief)
1. Create upload.ts with multer config (local + Cloudinary fallback)
2. Create uploadRoutes.ts with three endpoints (org-logo, hall-photos, delete)
3. Update app.ts with static serving and router mount
4. Install multer and @types/multer
5. Verify build passes

## Implementer Report Summary
- Status: DONE
- Commits: a92ed3b
- Test: PASS (npm run build successful)
- Concerns: None