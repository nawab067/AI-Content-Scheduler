const express = require('express');
const { generateContent, getGenerationLogs } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/generate', generateContent);
router.get('/logs', getGenerationLogs);

module.exports = router;
