const express = require('express');
const {
  connectInstagram,
  instagramCallback,
  publishPostNow,
  disconnectInstagram,
} = require('../controllers/instagramController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/connect', protect, connectInstagram);
router.post('/disconnect', protect, disconnectInstagram);
router.get('/callback', instagramCallback);
router.post('/publish/:id', protect, publishPostNow);

module.exports = router;
