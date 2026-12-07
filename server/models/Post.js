const mongoose = require('mongoose');

const POST_STATUSES = ['draft', 'scheduled', 'published', 'failed'];
const POST_PLATFORMS = ['Instagram', 'LinkedIn', 'X', 'All'];

const postSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
      minlength: [2, 'Topic must be at least 2 characters'],
      maxlength: [300, 'Topic cannot exceed 300 characters'],
    },
    tone: {
      type: String,
      default: 'Professional',
      trim: true,
      maxlength: [60, 'Tone cannot exceed 60 characters'],
    },
    hook: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Hook cannot exceed 500 characters'],
    },
    caption: {
      type: String,
      default: '',
      trim: true,
      maxlength: [5000, 'Caption cannot exceed 5000 characters'],
    },
    instagramCaption: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2200, 'Instagram caption cannot exceed 2200 characters'],
    },
    linkedinText: {
      type: String,
      default: '',
      trim: true,
      maxlength: [3000, 'LinkedIn text cannot exceed 3000 characters'],
    },
    xText: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'X text cannot exceed 500 characters'],
    },
    seoSummary: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'SEO summary cannot exceed 1000 characters'],
    },
    hashtags: {
      type: [String],
      default: [],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    platform: {
      type: String,
      enum: {
        values: POST_PLATFORMS,
        message: `Platform must be one of: ${POST_PLATFORMS.join(', ')}`,
      },
      default: 'Instagram',
    },
    status: {
      type: String,
      enum: {
        values: POST_STATUSES,
        message: `Status must be one of: ${POST_STATUSES.join(', ')}`,
      },
      default: 'draft',
      index: true,
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    igMediaId: {
      type: String,
      default: null,
      trim: true,
    },
    failureReason: {
      type: String,
      default: null,
      trim: true,
    },
    isPublishing: {
      type: Boolean,
      default: false,
    },
    processingStartedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for user dashboard queries and cron scheduler polling
postSchema.index({ userId: 1, createdAt: -1 });
postSchema.index({ status: 1, scheduledAt: 1, isPublishing: 1 });

postSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.isPublishing;
    delete ret.processingStartedAt;
    return ret;
  },
});

module.exports = mongoose.model('Post', postSchema);
module.exports.POST_STATUSES = POST_STATUSES;
module.exports.POST_PLATFORMS = POST_PLATFORMS;
