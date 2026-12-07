const cloudinary = require('cloudinary').v2;

// Ensure Cloudinary credentials exist in server/.env
function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    const error = new Error(
      'Cloudinary credentials are missing. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.'
    );
    error.statusCode = 500;
    throw error;
  }

  cloudinary.config({
    cloud_name: cloudName.trim(),
    api_key: apiKey.trim(),
    api_secret: apiSecret.trim(),
  });
}

// Upload an in-memory image buffer to Cloudinary and return its public URL
function uploadImageBuffer(fileBuffer, folder = 'ai-content-scheduler') {
  configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          const isForbidden = error.http_code === 403 || String(error.message).includes('403');
          const msg = isForbidden
            ? 'Cloudinary denied the upload (403). Your API key is missing "create" (upload) permission or your Cloudinary account email is unverified.'
            : `Cloudinary upload failed: ${error.message}`;
          const uploadErr = new Error(msg);
          uploadErr.statusCode = 502;
          return reject(uploadErr);
        }

        resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(fileBuffer);
  });
}

module.exports = {
  uploadImageBuffer,
};
