const multer = require('multer');

// Allowed image MIME types
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// Keep file in memory briefly so we can stream it straight to Cloudinary
const storage = multer.memoryStorage();

// Validate uploaded file type before accepting it
function imageFileFilter(req, file, cb) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    const error = new Error('Invalid image type. Only JPG, PNG, and WEBP files are allowed.');
    error.statusCode = 400;
    return cb(error, false);
  }
  cb(null, true);
}

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: imageFileFilter,
});

// Middleware wrapper to convert Multer errors into clean 400 responses
const uploadSingleImage = (req, res, next) => {
  const handler = upload.single('image');

  handler(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      res.status(400);
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new Error('Image file is too large. Maximum allowed size is 5 MB.'));
      }
      return next(new Error(`Upload error: ${err.message}`));
    }

    res.status(err.statusCode || 400);
    return next(err);
  });
};

module.exports = { uploadSingleImage };
