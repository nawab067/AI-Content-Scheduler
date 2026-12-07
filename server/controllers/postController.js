const mongoose = require('mongoose');
const Post = require('../models/Post');
const GenerationLog = require('../models/GenerationLog');
const { POST_STATUSES, POST_PLATFORMS } = require('../models/Post');

// Helper: clean up hashtags into an array of unique "#tag" strings
function formatHashtags(input) {
  if (!input) return [];

  const rawList = Array.isArray(input)
    ? input
    : String(input).split(/[\s,]+/);

  const cleaned = [];
  for (const item of rawList) {
    const tag = String(item).trim();
    if (!tag) continue;
    const formatted = tag.startsWith('#') ? tag : `#${tag}`;
    if (!cleaned.includes(formatted)) {
      cleaned.push(formatted);
    }
  }
  return cleaned;
}

// Helper: validate schedule date when status is "scheduled"
function checkScheduleDate(status, scheduledAt, res) {
  if (status === 'scheduled') {
    if (!scheduledAt) {
      res.status(400);
      throw new Error('Please choose a scheduledAt date and time.');
    }

    const date = new Date(scheduledAt);
    if (Number.isNaN(date.getTime())) {
      res.status(400);
      throw new Error('Invalid scheduledAt date format.');
    }

    if (date <= new Date()) {
      res.status(400);
      throw new Error('Scheduled date and time must be in the future.');
    }

    return date;
  }

  // If a date was still provided on a draft, validate its format
  if (scheduledAt) {
    const date = new Date(scheduledAt);
    if (Number.isNaN(date.getTime())) {
      res.status(400);
      throw new Error('Invalid scheduledAt date format.');
    }
    return date;
  }

  return null;
}

// Helper: find a post by ID and make sure the logged-in user owns it
async function getOwnedPostOrFail(postId, userId, res) {
  if (!mongoose.Types.ObjectId.isValid(postId)) {
    res.status(400);
    throw new Error('Invalid post ID.');
  }

  const post = await Post.findById(postId);
  if (!post) {
    res.status(404);
    throw new Error('Post not found.');
  }

  if (post.userId.toString() !== userId.toString()) {
    res.status(403);
    throw new Error('You are not allowed to access this post.');
  }

  return post;
}

// @desc    Create a new post (draft or scheduled)
// @route   POST /api/posts
// @access  Private
const createPost = async (req, res, next) => {
  try {
    const body = req.body || {};
    const status = body.status || 'draft';

    if (!body.topic || !String(body.topic).trim()) {
      res.status(400);
      throw new Error('Topic is required.');
    }

    if (status !== 'draft' && status !== 'scheduled') {
      res.status(400);
      throw new Error("Status can only be 'draft' or 'scheduled' when creating a post.");
    }

    if (body.platform && !POST_PLATFORMS.includes(body.platform)) {
      res.status(400);
      throw new Error(`Platform must be one of: ${POST_PLATFORMS.join(', ')}`);
    }

    const validDate = checkScheduleDate(status, body.scheduledAt, res);

    const post = await Post.create({
      userId: req.user._id,
      topic: String(body.topic).trim(),
      tone: body.tone ? String(body.tone).trim() : 'Professional',
      hook: body.hook ? String(body.hook).trim() : '',
      caption: body.caption ? String(body.caption).trim() : '',
      instagramCaption: body.instagramCaption ? String(body.instagramCaption).trim() : '',
      linkedinText: body.linkedinText ? String(body.linkedinText).trim() : '',
      xText: body.xText ? String(body.xText).trim() : '',
      seoSummary: body.seoSummary ? String(body.seoSummary).trim() : '',
      hashtags: formatHashtags(body.hashtags),
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : '',
      platform: body.platform || 'Instagram',
      status,
      scheduledAt: validDate,
    });

    res.status(201).json({
      success: true,
      message: 'Post created successfully.',
      post,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all posts for the logged-in user (with pagination & filters)
// @route   GET /api/posts
// @access  Private
const getPosts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    // Always restrict query to the logged-in user
    const filter = { userId: req.user._id };

    if (req.query.status) {
      if (!POST_STATUSES.includes(req.query.status)) {
        res.status(400);
        throw new Error(`Invalid status. Allowed: ${POST_STATUSES.join(', ')}`);
      }
      filter.status = req.query.status;
    }

    if (req.query.platform) {
      if (!POST_PLATFORMS.includes(req.query.platform)) {
        res.status(400);
        throw new Error(`Invalid platform. Allowed: ${POST_PLATFORMS.join(', ')}`);
      }
      filter.platform = req.query.platform;
    }

    if (req.query.search && String(req.query.search).trim()) {
      const safeText = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(safeText, 'i');
      filter.$or = [
        { topic: regex },
        { hook: regex },
        { caption: regex },
        { instagramCaption: regex },
        { linkedinText: regex },
        { xText: regex },
      ];
    }

    const allowedSorts = ['createdAt', '-createdAt', 'scheduledAt', '-scheduledAt'];
    const sort = allowedSorts.includes(req.query.sort) ? req.query.sort : '-createdAt';

    const posts = await Post.find(filter).sort(sort).skip(skip).limit(limit);
    const total = await Post.countDocuments(filter);
    const totalPages = Math.ceil(total / limit) || 1;

    res.status(200).json({
      success: true,
      count: posts.length,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
      posts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get dashboard statistics and analytics for the logged-in user
// @route   GET /api/posts/stats
// @access  Private
const getPostStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [
      total,
      draft,
      scheduled,
      published,
      failed,
      instagramCount,
      linkedinCount,
      xCount,
      allPlatformCount,
      totalGenerations,
      successfulGenerations,
      recentPosts,
      upcomingScheduled,
    ] = await Promise.all([
      Post.countDocuments({ userId }),
      Post.countDocuments({ userId, status: 'draft' }),
      Post.countDocuments({ userId, status: 'scheduled' }),
      Post.countDocuments({ userId, status: 'published' }),
      Post.countDocuments({ userId, status: 'failed' }),
      Post.countDocuments({ userId, platform: 'Instagram' }),
      Post.countDocuments({ userId, platform: 'LinkedIn' }),
      Post.countDocuments({ userId, platform: 'X' }),
      Post.countDocuments({ userId, platform: 'All' }),
      GenerationLog.countDocuments({ userId }),
      GenerationLog.countDocuments({ userId, status: 'success' }),
      Post.find({ userId }).sort('-createdAt').limit(5),
      Post.find({ userId, status: 'scheduled' }).sort('scheduledAt').limit(5),
    ]);

    res.status(200).json({
      success: true,
      counts: {
        total,
        draft,
        scheduled,
        published,
        failed,
      },
      byPlatform: {
        Instagram: instagramCount,
        LinkedIn: linkedinCount,
        X: xCount,
        All: allPlatformCount,
      },
      aiStats: {
        totalGenerations,
        successfulGenerations,
      },
      recentPosts,
      upcomingScheduled,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single post by ID
// @route   GET /api/posts/:id
// @access  Private
const getPostById = async (req, res, next) => {
  try {
    const post = await getOwnedPostOrFail(req.params.id, req.user._id, res);
    res.status(200).json({ success: true, post });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a post by ID
// @route   PUT /api/posts/:id
// @access  Private
const updatePost = async (req, res, next) => {
  try {
    const post = await getOwnedPostOrFail(req.params.id, req.user._id, res);

    if (post.status === 'published') {
      res.status(400);
      throw new Error('Published posts cannot be edited.');
    }

    const body = req.body || {};

    if (body.topic !== undefined) {
      if (!String(body.topic).trim()) {
        res.status(400);
        throw new Error('Topic cannot be empty.');
      }
      post.topic = String(body.topic).trim();
    }

    if (body.platform !== undefined) {
      if (!POST_PLATFORMS.includes(body.platform)) {
        res.status(400);
        throw new Error(`Platform must be one of: ${POST_PLATFORMS.join(', ')}`);
      }
      post.platform = body.platform;
    }

    if (body.status !== undefined && body.status !== 'draft' && body.status !== 'scheduled') {
      res.status(400);
      throw new Error("Status can only be updated to 'draft' or 'scheduled'.");
    }

    const nextStatus = body.status !== undefined ? body.status : post.status;
    const nextDate = body.scheduledAt !== undefined ? body.scheduledAt : post.scheduledAt;

    if (body.status !== undefined || body.scheduledAt !== undefined) {
      post.scheduledAt = checkScheduleDate(nextStatus, nextDate, res);
      post.status = nextStatus;
      post.failureReason = null;
      post.isPublishing = false;
      post.processingStartedAt = null;
    }

    if (body.tone !== undefined) post.tone = String(body.tone).trim();
    if (body.hook !== undefined) post.hook = String(body.hook).trim();
    if (body.caption !== undefined) post.caption = String(body.caption).trim();
    if (body.instagramCaption !== undefined) post.instagramCaption = String(body.instagramCaption).trim();
    if (body.linkedinText !== undefined) post.linkedinText = String(body.linkedinText).trim();
    if (body.xText !== undefined) post.xText = String(body.xText).trim();
    if (body.seoSummary !== undefined) post.seoSummary = String(body.seoSummary).trim();
    if (body.hashtags !== undefined) post.hashtags = formatHashtags(body.hashtags);
    if (body.imageUrl !== undefined) post.imageUrl = String(body.imageUrl).trim();

    const updatedPost = await post.save();

    res.status(200).json({
      success: true,
      message: 'Post updated successfully.',
      post: updatedPost,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a post by ID
// @route   DELETE /api/posts/:id
// @access  Private
const deletePost = async (req, res, next) => {
  try {
    const post = await getOwnedPostOrFail(req.params.id, req.user._id, res);
    await post.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully.',
      deletedId: req.params.id,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPost,
  getPosts,
  getPostStats,
  getPostById,
  updatePost,
  deletePost,
};
