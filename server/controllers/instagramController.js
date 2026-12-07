const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const {
  getFacebookAuthUrl,
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  fetchInstagramAccount,
  publishPostToInstagram,
} = require('../services/instagramService');

// @desc    Connect Instagram account (via direct Meta token or OAuth login URL)
// @route   POST /api/instagram/connect
// @access  Private
const connectInstagram = async (req, res, next) => {
  try {
    const body = req.body || {};
    const providedToken = body.accessToken ? String(body.accessToken).trim() : '';
    const manualIgAccountId = body.igAccountId ? String(body.igAccountId).trim() : null;

    // Mode 1: Direct token supplied (useful for Meta Developer Dashboard testing)
    if (providedToken) {
      let tokenToSave = providedToken;
      let expiresAt = null;

      if (!/^IG/i.test(providedToken) && process.env.META_APP_ID && process.env.META_APP_SECRET) {
        try {
          const upgraded = await exchangeForLongLivedToken(providedToken);
          tokenToSave = upgraded.accessToken;
          expiresAt = upgraded.expiresAt;
        } catch {
          // If the token came from Graph API Explorer or Unified Login directly, keep using it
          tokenToSave = providedToken;
          expiresAt = null;
        }
      }

      const account = await fetchInstagramAccount(tokenToSave, manualIgAccountId);

      const user = await User.findById(req.user._id).select('+igAccessToken');
      user.igAccountId = account.igAccountId;
      user.igUsername = account.igUsername;
      user.igAccessToken = tokenToSave;
      user.igTokenExpiresAt = expiresAt;
      await user.save();

      return res.status(200).json({
        success: true,
        message: 'Instagram account connected successfully.',
        igAccountId: user.igAccountId,
        igUsername: user.igUsername,
        igTokenExpiresAt: user.igTokenExpiresAt,
      });
    }

    // Mode 2: Start official Meta OAuth flow using a signed state token
    if (!process.env.JWT_SECRET) {
      res.status(500);
      throw new Error('JWT_SECRET is missing in server/.env.');
    }

    const stateToken = jwt.sign(
      { userId: req.user._id.toString(), purpose: 'ig_oauth' },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    const authUrl = getFacebookAuthUrl(stateToken);

    res.status(200).json({
      success: true,
      message: 'Open authUrl in your browser to authorize your Instagram Business account.',
      authUrl,
    });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    next(error);
  }
};

// @desc    Handle Meta OAuth redirect callback and save Instagram credentials
// @route   GET /api/instagram/callback
// @access  Public (verified by signed OAuth state JWT)
const instagramCallback = async (req, res, next) => {
  try {
    const { code, state, error: metaError, error_description: metaErrorDesc } = req.query;

    if (metaError) {
      res.status(400);
      throw new Error(metaErrorDesc || `Meta authorization cancelled: ${metaError}`);
    }

    if (!code || !state) {
      res.status(400);
      throw new Error('Missing authorization code or state parameter.');
    }

    const decoded = jwt.verify(String(state), process.env.JWT_SECRET);
    if (!decoded || decoded.purpose !== 'ig_oauth' || !decoded.userId) {
      res.status(401);
      throw new Error('Invalid OAuth state parameter.');
    }

    const user = await User.findById(decoded.userId).select('+igAccessToken');
    if (!user) {
      res.status(404);
      throw new Error('User account not found.');
    }

    const { accessToken, expiresAt } = await exchangeCodeForToken(String(code));
    const account = await fetchInstagramAccount(accessToken);

    user.igAccountId = account.igAccountId;
    user.igUsername = account.igUsername;
    user.igAccessToken = accessToken;
    user.igTokenExpiresAt = expiresAt;
    await user.save();

    // Redirect back to the React dashboard if triggered from a browser OAuth flow
    if (req.query.format !== 'json' && process.env.CLIENT_URL) {
      return res.redirect(`${process.env.CLIENT_URL}/dashboard?igConnected=true`);
    }

    res.status(200).json({
      success: true,
      message: 'Instagram account connected via OAuth successfully.',
      igAccountId: user.igAccountId,
      igUsername: user.igUsername,
      igTokenExpiresAt: user.igTokenExpiresAt,
    });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    next(error);
  }
};

// @desc    Publish a specific post to Instagram immediately
// @route   POST /api/instagram/publish/:id
// @access  Private
const publishPostNow = async (req, res, next) => {
  try {
    const postId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      res.status(400);
      throw new Error('Invalid post ID.');
    }

    const post = await Post.findById(postId);
    if (!post) {
      res.status(404);
      throw new Error('Post not found.');
    }

    if (post.userId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('You are not allowed to publish this post.');
    }

    if (post.status === 'published') {
      res.status(400);
      throw new Error('This post has already been published.');
    }

    const user = await User.findById(req.user._id).select('+igAccessToken');

    try {
      const { igMediaId } = await publishPostToInstagram(post, user);

      post.status = 'published';
      post.publishedAt = new Date();
      post.igMediaId = igMediaId;
      post.failureReason = null;
      post.isPublishing = false;
      post.processingStartedAt = null;
      await post.save();

      res.status(200).json({
        success: true,
        message: 'Post published to Instagram successfully.',
        igMediaId,
        post,
      });
    } catch (publishError) {
      post.status = 'failed';
      post.failureReason = publishError.message || 'Instagram publishing failed.';
      post.isPublishing = false;
      post.processingStartedAt = null;
      await post.save();

      res.status(publishError.statusCode || 502);
      throw publishError;
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Disconnect Instagram account from the user profile
// @route   POST /api/instagram/disconnect
// @access  Private
const disconnectInstagram = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+igAccessToken');
    user.igAccountId = null;
    user.igUsername = null;
    user.igAccessToken = null;
    user.igTokenExpiresAt = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Instagram account disconnected.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  connectInstagram,
  instagramCallback,
  publishPostNow,
  disconnectInstagram,
};
