import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { BadRequestError } from '@/lib/errors';
import { env } from '@/lib/env';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/csv',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.csv']);

export interface SavedFileInfo {
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string;
}

export async function validateAndSaveFile(file: File): Promise<SavedFileInfo> {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new BadRequestError('A valid file is required.');
  }

  if (file.size <= 0) {
    throw new BadRequestError('Uploaded file cannot be empty.');
  }

  if (file.size > env.maxFileSizeBytes) {
    throw new BadRequestError(
      `File size exceeds maximum allowed limit of ${Math.round(env.maxFileSizeBytes / (1024 * 1024))} MB.`
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new BadRequestError(
      `Unsupported file extension "${ext}". Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}.`
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new BadRequestError(
      `Unsupported MIME type "${file.type}". Allowed: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}.`
    );
  }

  const uploadRoot = path.resolve(process.cwd(), env.uploadDir);
  await fs.mkdir(uploadRoot, { recursive: true });

  const safeFileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const fullPath = path.join(uploadRoot, safeFileName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  return {
    fileName: safeFileName,
    originalName: path.basename(file.name),
    mimeType: file.type,
    fileSizeBytes: file.size,
    storagePath: `/uploads/${safeFileName}`,
  };
}
