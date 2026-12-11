import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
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

      // For Json field, manually append to existing photos array
      const existingPhotos = (hall.photos as string[]) || [];
      const updatedPhotos = [...existingPhotos, ...newPhotoUrls];

      const updated = await prisma.hall.update({
        where: { id: hallId },
        data: { photos: updatedPhotos },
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

    // photos is a JSON field, cast to string[]
    const photos = (hall.photos as string[]) || [];
    if (photoIndex < 0 || photoIndex >= photos.length) {
      throw ApiError.badRequest('INVALID_INDEX', 'Photo index out of range');
    }

    const photoUrl = photos[photoIndex];
    const newPhotos = photos.filter((_, i) => i !== photoIndex);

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