import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";

const uploadsDir = path.join(process.cwd(), 'uploads', 'images');
const optimizedDir = path.join(process.cwd(), 'uploads', 'optimized');
const thumbnailsDir = path.join(process.cwd(), 'uploads', 'thumbnails');

[uploadsDir, optimizedDir, thumbnailsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

async function optimizeImage(inputPath: string, outputPath: string, quality: number = 80, maxWidth: number = 800): Promise<void> {
  try {
    await sharp(inputPath)
      .resize(maxWidth, null, { withoutEnlargement: true, fit: 'inside' })
      .jpeg({ quality, progressive: true })
      .toFile(outputPath);
  } catch (error) {
    console.error('Image optimization failed:', error);
    fs.copyFileSync(inputPath, outputPath);
  }
}

async function optimizeImagePng(inputPath: string, outputPath: string, maxWidth: number = 800): Promise<void> {
  try {
    await sharp(inputPath)
      .resize(maxWidth, null, { withoutEnlargement: true, fit: 'inside' })
      .png({ compressionLevel: 6 })
      .toFile(outputPath);
  } catch (error) {
    console.error('PNG optimization failed:', error);
    fs.copyFileSync(inputPath, outputPath);
  }
}

async function isPngImage(inputPath: string): Promise<boolean> {
  try {
    const metadata = await sharp(inputPath).metadata();
    return metadata.format === 'png';
  } catch {
    return path.extname(inputPath).toLowerCase() === '.png';
  }
}

const THUMBNAIL_SIZE = 400;

async function generateThumbnail(inputPath: string, outputPath: string, size: number = THUMBNAIL_SIZE): Promise<void> {
  try {
    await sharp(inputPath)
      .resize(size, size, { fit: 'cover', position: 'center' })
      .jpeg({ quality: 82, progressive: true })
      .toFile(outputPath);
  } catch (error) {
    console.error('Thumbnail generation failed:', error);
    fs.copyFileSync(inputPath, outputPath);
  }
}

async function needsThumbnailRegeneration(thumbnailPath: string, targetSize: number = THUMBNAIL_SIZE): Promise<boolean> {
  if (!fs.existsSync(thumbnailPath)) return true;
  try {
    const meta = await sharp(thumbnailPath).metadata();
    return !meta.width || !meta.height || meta.width < targetSize || meta.height < targetSize;
  } catch {
    return true;
  }
}

const storage_multer = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

export const upload = multer({
  storage: storage_multer,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

export const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    if (
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.mimetype === 'application/vnd.ms-excel' ||
      file.originalname.endsWith('.xlsx') ||
      file.originalname.endsWith('.xls')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed!'));
    }
  }
});

export async function processUploadedImage(req: any, res: any, next: any) {
  if (!req.file) return next();
  try {
    const originalPath = req.file.path;
    const filename = req.file.filename;
    const nameWithoutExt = path.parse(filename).name;

    // Preserve PNG as PNG (never convert to JPEG) to keep transparency intact.
    // For any other format, optimise to JPEG.
    const metadata = await sharp(originalPath).metadata();
    const isPng = metadata.format === 'png';
    const outputExt = isPng ? 'png' : 'jpg';

    const optimizedPath = path.join(optimizedDir, `${nameWithoutExt}.${outputExt}`);
    const thumbnailPath = path.join(thumbnailsDir, `${nameWithoutExt}.jpg`);

    if (isPng) {
      // Re-compress PNG without touching colour space or alpha channel
      await sharp(originalPath)
        .resize(800, null, { withoutEnlargement: true, fit: 'inside' })
        .png({ compressionLevel: 6 })
        .toFile(optimizedPath);
    } else {
      await optimizeImage(originalPath, optimizedPath, 80, 800);
    }

    await generateThumbnail(originalPath, thumbnailPath, THUMBNAIL_SIZE);

    const originalSize = fs.statSync(originalPath).size;
    const optimizedSize = fs.statSync(optimizedPath).size;

    console.log(`📸 Image optimized: ${filename} (${isPng ? 'PNG preserved' : 'JPEG'})`);
    console.log(`   Original: ${(originalSize / 1024).toFixed(1)}KB → Optimized: ${(optimizedSize / 1024).toFixed(1)}KB`);

    req.file.optimizedPath = `/uploads/optimized/${nameWithoutExt}.${outputExt}`;
    req.file.thumbnailPath = `/uploads/thumbnails/${nameWithoutExt}.jpg`;
    req.file.originalPath = req.file.path;
    next();
  } catch (error) {
    console.error('Image processing failed:', error);
    next();
  }
}

export { optimizeImage, optimizeImagePng, isPngImage, generateThumbnail, needsThumbnailRegeneration, THUMBNAIL_SIZE, uploadsDir, optimizedDir, thumbnailsDir };
