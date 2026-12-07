const mongoose = require('mongoose');
const Post = require('../models/Post');
const { uploadImageBuffer } = require('../services/cloudinaryService');

// @desc    Upload an image to Cloudinary (and optionally attach URL to a post)
// @route   POST /api/upload/image
// @access  Private
const uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400);
      throw new Error('Please attach an image file using the "image" field.');
    }

    // Optional: if postId is sent, verify the post exists and belongs to the user first
    const postId = (req.body && req.body.postId) || req.query.postId || null;
    let targetPost = null;

    if (postId) {
      if (!mongoose.Types.ObjectId.isValid(postId)) {
        res.status(400);
        throw new Error('Invalid postId format.');
      }

      targetPost = await Post.findById(postId);
      if (!targetPost) {
        res.status(404);
        throw new Error('Post not found.');
      }

      if (targetPost.userId.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('You are not allowed to update this post.');
      }
    }

    // Upload image buffer to Cloudinary and get public HTTPS URL
    const { imageUrl, publicId } = await uploadImageBuffer(req.file.buffer);

    // Save the public image URL on the MongoDB post if postId was provided
    if (targetPost) {
      targetPost.imageUrl = imageUrl;
      await targetPost.save();
    }

    res.status(200).json({
      success: true,
      message: targetPost
        ? 'Image uploaded and saved to post successfully.'
        : 'Image uploaded successfully.',
      imageUrl,
      publicId,
      ...(targetPost && { post: targetPost }),
    });
  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

module.exports = {
  uploadImage,
};
