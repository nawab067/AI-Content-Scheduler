const mongoose = require('mongoose');

const generationLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      default: null,
    },
    promptTopic: {
      type: String,
      required: [true, 'Prompt topic is required'],
      trim: true,
      maxlength: [300, 'Prompt topic cannot exceed 300 characters'],
    },
    tone: {
      type: String,
      default: 'Professional',
      trim: true,
    },
    platforms: {
      type: [String],
      default: [],
    },
    modelUsed: {
      type: String,
      required: [true, 'Model name is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['success', 'failed'],
      required: true,
      index: true,
    },
    errorMessage: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

generationLogSchema.index({ userId: 1, createdAt: -1 });

generationLogSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('GenerationLog', generationLogSchema);
