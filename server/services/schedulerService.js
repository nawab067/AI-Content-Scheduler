const cron = require('node-cron');
const Post = require('../models/Post');
const User = require('../models/User');
const { publishPostToInstagram } = require('./instagramService');

let cronTask = null;
let isJobRunning = false;

// Release locks older than 5 minutes in case the server crashed mid-publish
const STALE_LOCK_MS = 5 * 60 * 1000;

async function releaseStaleLocks() {
  const cutoff = new Date(Date.now() - STALE_LOCK_MS);
  await Post.updateMany(
    {
      status: 'scheduled',
      isPublishing: true,
      processingStartedAt: { $lte: cutoff },
    },
    {
      $set: { isPublishing: false, processingStartedAt: null },
    }
  );
}

// Atomically claim one due post so it can never be published twice
async function claimNextDuePost() {
  const nowUtc = new Date();

  return Post.findOneAndUpdate(
    {
      status: 'scheduled',
      scheduledAt: { $lte: nowUtc },
      isPublishing: { $ne: true },
    },
    {
      $set: {
        isPublishing: true,
        processingStartedAt: nowUtc,
      },
    },
    {
      returnDocument: 'after',
      sort: { scheduledAt: 1 },
    }
  );
}

// Default publishing step: publishes scheduled posts via the official Meta Instagram Graph API
async function defaultPublishHandler(post) {
  const user = await User.findById(post.userId).select('+igAccessToken');

  if (!user) {
    throw new Error('Post owner account no longer exists.');
  }

  return publishPostToInstagram(post, user);
}

// Process all scheduled posts whose scheduledAt time (UTC) has arrived
async function processScheduledPosts(publishFn = defaultPublishHandler) {
  if (isJobRunning) {
    return { skipped: true, processed: 0 };
  }

  isJobRunning = true;
  let processed = 0;

  try {
    await releaseStaleLocks();

    while (true) {
      const post = await claimNextDuePost();
      if (!post) {
        break;
      }

      processed += 1;

      try {
        const result = await publishFn(post);

        post.status = 'published';
        post.publishedAt = new Date();
        post.igMediaId = result && result.igMediaId ? result.igMediaId : null;
        post.failureReason = null;
        post.isPublishing = false;
        post.processingStartedAt = null;
        await post.save();

        console.log(`[Scheduler] Published post ${post._id} at ${post.publishedAt.toISOString()}`);
      } catch (publishError) {
        // Keep all post content intact and record why publishing failed
        post.status = 'failed';
        post.failureReason = publishError.message || 'Scheduled publishing failed.';
        post.isPublishing = false;
        post.processingStartedAt = null;
        await post.save();

        console.error(`[Scheduler] Post ${post._id} failed: ${post.failureReason}`);
      }
    }

    return { skipped: false, processed };
  } catch (error) {
    console.error('[Scheduler] Cron run error:', error.message);
    return { skipped: false, processed, error: error.message };
  } finally {
    isJobRunning = false;
  }
}

// Start the background cron job (runs every minute) and recover any missed jobs on startup
function startScheduler(publishFn = defaultPublishHandler) {
  if (cronTask) {
    return cronTask;
  }

  // Catch up immediately on any posts missed while the server was offline
  processScheduledPosts(publishFn).catch((err) => {
    console.error('[Scheduler] Startup catch-up failed:', err.message);
  });

  // Check every minute: "* * * * *"
  cronTask = cron.schedule('* * * * *', () => {
    processScheduledPosts(publishFn);
  });

  console.log('[Scheduler] Cron job started (checking every minute in UTC).');
  return cronTask;
}

function stopScheduler() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}

module.exports = {
  startScheduler,
  stopScheduler,
  processScheduledPosts,
  claimNextDuePost,
  releaseStaleLocks,
};
