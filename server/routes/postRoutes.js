const express = require('express');
const {
  createPost,
  getPosts,
  getPostStats,
  getPostById,
  updatePost,
  deletePost,
} = require('../controllers/postController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// All post endpoints require authentication
router.use(protect);

router.get('/stats', getPostStats);
router.route('/').post(createPost).get(getPosts);
router.route('/:id').get(getPostById).put(updatePost).delete(deletePost);

module.exports = router;
