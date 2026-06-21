const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const fs = require('fs');

const uploadDir = path.resolve(config.uploadDir);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userDir = path.join(uploadDir, req.user?.id || 'public');
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format file tidak didukung. Gunakan JPEG, PNG, WebP, atau AVIF.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.maxFileSize },
});

// Image compression middleware using sharp
async function compressImage(req, res, next) {
  if (!req.files || req.files.length === 0) return next();
  
  const sharp = require('sharp');
  const fs = require('fs');
  const path = require('path');
  
  try {
    for (const file of req.files) {
      const filePath = file.path;
      const ext = path.extname(file.originalname).toLowerCase();
      
      // Compress and convert to WebP for modern format
      const compressedPath = filePath.replace(ext, '.webp');
      await sharp(filePath)
        .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(compressedPath);
      
      // Also create a thumbnail
      const thumbPath = filePath.replace(ext, '-thumb.webp');
      await sharp(filePath)
        .resize(400, 300, { fit: 'cover' })
        .webp({ quality: 70 })
        .toFile(thumbPath);
      
      // Remove original, keep compressed + thumb
      fs.unlinkSync(filePath);
      
      // Update file info
      file.filename = path.basename(compressedPath);
      file.path = compressedPath;
      file.thumbnailPath = thumbPath;
    }
    next();
  } catch (err) {
    console.error('Image compression error:', err.message);
    next(); // Continue even if compression fails
  }
}

module.exports = upload;
module.exports.compressImage = compressImage;
