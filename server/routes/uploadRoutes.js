const express = require('express');
const { uploadImage } = require('../controllers/uploadController');
const { protect } = require('../middleware/authMiddleware');
const { uploadSingleImage } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

// Form-data field name must be "image"
router.post('/image', uploadSingleImage, uploadImage);

module.exports = router;
