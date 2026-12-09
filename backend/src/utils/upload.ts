import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { config } from '@config/index';

// Ensure upload directories exist
const uploadDirs = ['uploads/orgs', 'uploads/halls'];
for (const dir of uploadDirs) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// File filter: images only
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
  }
};

// Local disk storage
const localStorage = multer.diskStorage({
  destination: (req: Request, _file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
    const orgId = req.user?.organizationId || 'temp';
    const isOrgLogo = req.path.includes('org-logo');
    const dir = isOrgLogo ? `uploads/orgs/${orgId}` : `uploads/halls/${req.body.hallId || 'temp'}`;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req: Request, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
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
      params: async (req: Request, _file: Express.Multer.File) => {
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
export function getFileUrl(req: Request, file: Express.Multer.File): string {
  if (file.path?.startsWith('http')) {
    return file.path; // Cloudinary URL
  }
  // Local file: construct URL
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const relativePath = file.path.replace(/\\/g, '/').replace('uploads/', '');
  return `${baseUrl}/uploads/${relativePath}`;
}