const mongoose = require('mongoose');
const GenerationLog = require('../models/GenerationLog');
const Post = require('../models/Post');
const { generateSocialContent, DEFAULT_MODEL } = require('../services/groqService');

const ALLOWED_PLATFORMS = ['Instagram', 'LinkedIn', 'X'];

// @desc    Generate social media content with Groq AI
// @route   POST /api/ai/generate
// @access  Private
const generateContent = async (req, res, next) => {
  const body = req.body || {};
  const topic = body.topic ? String(body.topic).trim() : '';
  const tone = body.tone ? String(body.tone).trim() : 'Professional';
  const platforms = body.platforms || ['Instagram'];
  const postId = body.postId || null;

  try {
    if (!topic || topic.length < 2) {
      res.status(400);
      throw new Error('Topic is required and must be at least 2 characters.');
    }

    if (!Array.isArray(platforms) || platforms.length === 0) {
      res.status(400);
      throw new Error('Please provide at least one platform in an array.');
    }

    // Validate selected platforms
    const cleanPlatforms = [];
    for (const p of platforms) {
      const name = String(p).trim();
      if (!ALLOWED_PLATFORMS.includes(name)) {
        res.status(400);
        throw new Error(`Invalid platform "${name}". Allowed: ${ALLOWED_PLATFORMS.join(', ')}`);
      }
      if (!cleanPlatforms.includes(name)) {
        cleanPlatforms.push(name);
      }
    }

    // Optional: verify postId if linking generation to an existing post
    let validPostId = null;
    if (postId) {
      if (!mongoose.Types.ObjectId.isValid(postId)) {
        res.status(400);
        throw new Error('Invalid postId.');
      }
      const post = await Post.findById(postId);
      if (!post) {
        res.status(404);
        throw new Error('Post not found.');
      }
      if (post.userId.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('You are not allowed to access this post.');
      }
      validPostId = post._id;
    }

    const { modelUsed, content } = await generateSocialContent({
      topic,
      tone,
      platforms: cleanPlatforms,
    });

    // Save successful generation log in MongoDB
    const log = await GenerationLog.create({
      userId: req.user._id,
      postId: validPostId,
      promptTopic: topic,
      tone,
      platforms: cleanPlatforms,
      modelUsed,
      status: 'success',
    });

    res.status(200).json({
      success: true,
      message: 'Content generated successfully.',
      modelUsed,
      logId: log._id,
      data: content,
    });
  } catch (error) {
    // Log failed AI calls (skip input validation errors like 400/403/404)
    if (res.statusCode === 200 || error.statusCode) {
      await GenerationLog.create({
        userId: req.user._id,
        postId: null,
        promptTopic: topic || 'Unknown',
        tone,
        platforms: Array.isArray(platforms) ? platforms : [],
        modelUsed: process.env.GROQ_MODEL || DEFAULT_MODEL,
        status: 'failed',
        errorMessage: error.message,
      }).catch(() => { });
    }

    if (error.statusCode) {
      res.status(error.statusCode);
    } else if (res.statusCode === 200) {
      res.status(502);
    }
    next(error);
  }
};

// @desc    Get AI generation history and count for the logged-in user
// @route   GET /api/ai/logs
// @access  Private
const getGenerationLogs = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const logs = await GenerationLog.find({ userId: req.user._id })
      .sort('-createdAt')
      .limit(limit);

    const totalGenerations = await GenerationLog.countDocuments({ userId: req.user._id });
    const successfulGenerations = await GenerationLog.countDocuments({
      userId: req.user._id,
      status: 'success',
    });

    res.status(200).json({
      success: true,
      stats: { totalGenerations, successfulGenerations },
      logs,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  generateContent,
  getGenerationLogs,
};
