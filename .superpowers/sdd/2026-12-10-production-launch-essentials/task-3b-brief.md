# Task 3b Brief: Backend Upload Routes with Multer

## Task Description
Create upload utility with multer configuration and upload routes for organization logo and hall photos.

## Files to Create/Modify
- Create: `backend/src/utils/upload.ts` (multer config)
- Create: `backend/src/routes/uploadRoutes.ts`
- Modify: `backend/src/app.ts` (add static serving + mount router)
- Install: `multer` and `@types/multer`

## Requirements (from plan)

### Step 1: Create upload utility with multer config
```typescript
// backend/src/utils/upload.ts
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '@config/index';

// Ensure upload directories exist
const uploadDirs = ['uploads/orgs', 'uploads/halls'];
for (const dir of uploadDirs) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// File filter: images only
const fileFilter = (req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
  }
};

// Local disk storage
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const orgId = req.user?.organizationId || 'temp';
    const isOrgLogo = req.path.includes('org-logo');
    const dir = isOrgLogo ? `uploads/orgs/${orgId}` : `uploads/halls/${req.body.hallId || 'temp'}`;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const prefix = req.path.includes('org-logo') ? 'logo' : 'photo';
    cb(null, `${prefix}-${timestamp}-${random}${ext}`);
  },
});

// Cloudinary storage (optional)
let cloudinaryStorage: multer.StorageEngine | null = null;
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  try {
    const { v2: cloudinary } = require('cloudinary');
    const { CloudinaryStorage } = require('multer-storage-cloudinary');

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    cloudinaryStorage = new CloudinaryStorage({
      cloudinary,
      params: async (req, file) => {
        const orgId = req.user?.organizationId || 'temp';
        const isOrgLogo = req.path.includes('org-logo');
        const folder = isOrgLogo ? `hall-sync/orgs/${orgId}` : `hall-sync/halls/${req.body.hallId || 'temp'}`;
        return {
          folder,
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          transformation: [{ width: 1920, height: 1080, crop: 'limit', quality: 'auto' }],
        };
      },
    });
  } catch (e) {
    console.warn('[Upload] Cloudinary configured but failed to initialize, falling back to local storage');
  }
}

// Export configured multer instances
export const uploadOrgLogo = multer({
  storage: cloudinaryStorage || localStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).single('logo');

export const uploadHallPhotos = multer({
  storage: cloudinaryStorage || localStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 }, // 5MB each, max 10 files
}).array('photos', 10);

// Helper to get public URL for uploaded file
export function getFileUrl(req: Express.Request, file: Express.Multer.File): string {
  if (file.path?.startsWith('http')) {
    return file.path; // Cloudinary URL
  }
  // Local file: construct URL
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const relativePath = file.path.replace(/\\/g, '/').replace('uploads/', '');
  return `${baseUrl}/uploads/${relativePath}`;
}
```

### Step 2: Create uploadRoutes.ts
```typescript
// backend/src/routes/uploadRoutes.ts
import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';
import { uploadOrgLogo, uploadHallPhotos, getFileUrl } from '@utils/upload';

export const uploadRouter = Router();

// All upload routes require OWNER role
uploadRouter.use(requireRole('OWNER'));

// POST /api/upload/org-logo
uploadRouter.post('/org-logo', (req: Request, res: Response, next: NextFunction) => {
  uploadOrgLogo(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
      }
      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
    }

    if (!req.file) {
      return next(ApiError.badRequest('NO_FILE', 'No file uploaded'));
    }

    try {
      const fileUrl = getFileUrl(req, req.file);
      const orgId = req.user!.organizationId;

      const updated = await prisma.organization.update({
        where: { id: orgId },
        data: { logo: fileUrl },
        select: { logo: true },
      });

      res.json(success({ logo: updated.logo }));
    } catch (e) {
      next(e);
    }
  });
});

// POST /api/upload/hall-photos
uploadRouter.post('/hall-photos', (req: Request, res: Response, next: NextFunction) => {
  uploadHallPhotos(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
      }
      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
    }

    if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
      return next(ApiError.badRequest('NO_FILES', 'No files uploaded'));
    }

    try {
      const hallId = req.body.hallId;
      if (!hallId) {
        return next(ApiError.badRequest('HALL_ID_REQUIRED', 'hallId is required in form data'));
      }

      // Verify hall belongs to organization
      const hall = await prisma.hall.findFirst({
        where: { id: hallId, organizationId: req.user!.organizationId },
      });
      if (!hall) {
        return next(ApiError.notFound('HALL_NOT_FOUND', 'Hall not found'));
      }

      const files = req.files as Express.Multer.File[];
      const newPhotoUrls = files.map((file) => getFileUrl(req, file));

      const updated = await prisma.hall.update({
        where: { id: hallId },
        data: { photos: { push: newPhotoUrls } }, // Append to array
        select: { photos: true },
      });

      res.json(success({ photos: updated.photos }));
    } catch (e) {
      next(e);
    }
  });
});

// DELETE /api/upload/hall-photos/:photoIndex
uploadRouter.delete('/hall-photos/:photoIndex', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hallId = req.body.hallId;
    const photoIndex = parseInt(req.params.photoIndex, 10);

    if (!hallId || isNaN(photoIndex)) {
      throw ApiError.badRequest('INVALID_PARAMS', 'hallId and valid photoIndex required');
    }

    const hall = await prisma.hall.findFirst({
      where: { id: hallId, organizationId: req.user!.organizationId },
    });
    if (!hall) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }

    if (photoIndex < 0 || photoIndex >= hall.photos.length) {
      throw ApiError.badRequest('INVALID_INDEX', 'Photo index out of range');
    }

    const photoUrl = hall.photos[photoIndex];
    const newPhotos = hall.photos.filter((_, i) => i !== photoIndex);

    // Delete local file if it's a local upload
    if (photoUrl.includes('/uploads/')) {
      const fs = require('fs');
      const path = require('path');
      const relativePath = photoUrl.split('/uploads/')[1];
      const filePath = path.join(process.cwd(), 'uploads', relativePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    // Note: Cloudinary deletion would require additional API call

    const updated = await prisma.hall.update({
      where: { id: hallId },
      data: { photos: newPhotos },
      select: { photos: true },
    });

    res.json(success({ photos: updated.photos, deleted: photoUrl }));
  } catch (err) {
    next(err);
  }
});
```

### Step 3: Update app.ts to serve uploads and mount router
```typescript
// backend/src/app.ts - add imports
import path from 'path';
import { uploadRouter } from '@routes/uploadRoutes';

// In createApp(), after express.json():
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Mount upload router (after auth routes, before error handler)
app.use('/api/upload', authMiddleware, uploadRouter);
```

### Step 4: Install multer and types
Run: `cd backend && npm install multer && npm install --save-dev @types/multer`

### Step 5: Test uploads
Run: `cd backend && npm run dev`
Test with curl (after server starts)

## Global Constraints
- Follow existing code style: path aliases, Zod validation, ApiError/ApiResponse utilities, authMiddleware + requireRole
- File uploads: multer with disk storage, validate MIME type + size, static serving via `/uploads`
- Local storage (default, works out of the box), Cloudinary fallback if env vars set
- File validation: image/jpeg, image/png, image/webp, max 5MB
- Upload routes protected by auth + role (OWNER only)

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-3b-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)