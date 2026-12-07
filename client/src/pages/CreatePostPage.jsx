import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Upload,
  Save,
  Clock,
  Send,
  Loader2,
  Hash,
  SearchCheck,
  X as XIcon,
} from 'lucide-react';
import { aiApi, postsApi, uploadApi, instagramApi, getErrorMessage } from '../services/api';
import { useAuth, useToast } from '../context/appContexts';
import { getTodayLocalDate, localDateAndTimeToUtcIso } from '../utils/dateUtils';
import PlatformPreviews from '../components/PlatformPreviews';

const TONES = ['Professional', 'Casual', 'Inspirational', 'Educational', 'Witty', 'Persuasive'];

export default function CreatePostPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('Professional');

  const [hook, setHook] = useState('');
  const [instagramCaption, setInstagramCaption] = useState('');
  const [seoSummary, setSeoSummary] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingAction, setSavingAction] = useState('');

  const parsedHashtags = hashtagsText
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));

  const handleGenerate = async () => {
    if (!topic.trim() || topic.trim().length < 2) {
      toast.error('Please enter a topic (at least 2 characters).');
      return;
    }

    setGenerating(true);
    try {
      const res = await aiApi.generate({
        topic: topic.trim(),
        tone,
        platforms: ['Instagram'],
      });
      const data = res.data || {};
      setHook(data.hook || '');
      setInstagramCaption(data.instagramCaption || '');
      setSeoSummary(data.seoSummary || '');
      setHashtagsText((data.hashtags || []).join(' '));
      toast.success(`Instagram content generated with ${res.modelUsed || 'Groq AI'}!`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to generate AI content.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const res = await uploadApi.uploadImage(file);
      setImageUrl(res.imageUrl);
      toast.success('Image uploaded to Cloudinary!');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Image upload failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const buildPostPayload = (status, scheduledAtIso = null) => ({
    topic: topic.trim(),
    tone,
    hook: hook.trim(),
    caption: instagramCaption.trim(),
    instagramCaption: instagramCaption.trim(),
    seoSummary: seoSummary.trim(),
    hashtags: parsedHashtags,
    imageUrl,
    platform: 'Instagram',
    status,
    ...(scheduledAtIso ? { scheduledAt: scheduledAtIso } : {}),
  });

  const handleSaveDraft = async () => {
    if (!topic.trim()) {
      toast.error('Topic is required to save a draft.');
      return;
    }

    setSavingAction('draft');
    try {
      const res = await postsApi.create(buildPostPayload('draft'));
      toast.success('Draft saved!');
      navigate(`/posts/${res.post._id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save draft.'));
    } finally {
      setSavingAction('');
    }
  };

  const handleSchedule = async () => {
    if (!topic.trim()) {
      toast.error('Topic is required.');
      return;
    }
    const utcIso = localDateAndTimeToUtcIso(scheduleDate, scheduleTime);
    if (!utcIso) {
      toast.error('Please pick both a future date and time.');
      return;
    }
    if (new Date(utcIso) <= new Date()) {
      toast.error('Scheduled date and time must be in the future.');
      return;
    }

    setSavingAction('schedule');
    try {
      const res = await postsApi.create(buildPostPayload('scheduled', utcIso));
      toast.success('Post scheduled successfully!');
      navigate(`/posts/${res.post._id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not schedule post.'));
    } finally {
      setSavingAction('');
    }
  };

  const handlePublishNow = async () => {
    if (!topic.trim()) {
      toast.error('Topic is required.');
      return;
    }
    if (!imageUrl) {
      toast.error('Please upload an image before publishing to Instagram.');
      return;
    }
    if (!instagramCaption.trim()) {
      toast.error('Please enter an Instagram caption before publishing.');
      return;
    }

    setSavingAction('publish');
    try {
      const created = await postsApi.create(buildPostPayload('draft'));
      await instagramApi.publishNow(created.post._id);
      toast.success('Published to Instagram!');
      navigate(`/posts/${created.post._id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Instagram publish failed.'));
    } finally {
      setSavingAction('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Content Studio</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Generate Instagram captions &amp; hashtags with Groq AI, upload your photo, preview, and schedule or publish.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Controls & Editor */}
        <div className="xl:col-span-7 space-y-5">
          {/* Prompt Generator Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Content Topic
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., 5 Ways AI Automates Social Media Marketing"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Target Platform</label>
                <div className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600 text-white">
                  Instagram Photo Post
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white py-2.5 px-4 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating with Groq AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Content
                </>
              )}
            </button>
          </div>

          {/* Image Upload Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-800">Post Image (Cloudinary)</label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>

            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/70 p-5 cursor-pointer transition-colors">
              {uploading ? (
                <div className="flex items-center gap-2 text-sm text-indigo-600 font-medium">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Uploading to Cloudinary...
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-slate-400 mb-1.5" />
                  <p className="text-sm font-medium text-slate-700">
                    {imageUrl ? 'Click to replace image' : 'Click to upload JPG, PNG, or WEBP (max 5 MB)'}
                  </p>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>

          {/* Editable Generated Content */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="font-semibold text-slate-900">Edit Generated Content</h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Attention Hook</label>
              <input
                type="text"
                value={hook}
                onChange={(e) => setHook(e.target.value)}
                placeholder="Scroll-stopping opening line..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Instagram Caption</label>
              <textarea
                rows={5}
                value={instagramCaption}
                onChange={(e) => setInstagramCaption(e.target.value)}
                placeholder="Write or refine your Instagram caption..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase mb-1">
                <Hash className="w-3.5 h-3.5" /> Hashtags
              </label>
              <input
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                placeholder="#AI #ContentMarketing #Automation"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {parsedHashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {parsedHashtags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase mb-1">
                <SearchCheck className="w-3.5 h-3.5" /> SEO Summary
              </label>
              <textarea
                rows={2}
                value={seoSummary}
                onChange={(e) => setSeoSummary(e.target.value)}
                placeholder="SEO-friendly meta summary..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Schedule & Actions Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="font-semibold text-slate-900">Publish or Schedule</h3>

            {!user?.igConnected && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                Instagram is not linked to your account yet.{' '}
                <Link to="/dashboard" className="font-semibold underline hover:text-amber-700">
                  Connect your Instagram on the Dashboard
                </Link>{' '}
                before clicking Publish Now.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Schedule Date</label>
                <input
                  type="date"
                  min={getTodayLocalDate()}
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Schedule Time (Local)</label>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={Boolean(savingAction)}
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                {savingAction === 'draft' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Draft
              </button>

              <button
                type="button"
                disabled={Boolean(savingAction)}
                onClick={handleSchedule}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60 cursor-pointer"
              >
                {savingAction === 'schedule' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                Schedule Post
              </button>

              <button
                type="button"
                disabled={Boolean(savingAction)}
                onClick={handlePublishNow}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {savingAction === 'publish' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Publish Now
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Instagram Preview */}
        <div className="xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Live Instagram Preview</h3>
            <span className="text-xs text-slate-500">Updates as you edit</span>
          </div>

          <PlatformPreviews
            hook={hook}
            instagramCaption={instagramCaption}
            hashtags={parsedHashtags}
            imageUrl={imageUrl}
            selectedPlatforms={['Instagram']}
            authorName={user?.igUsername || user?.name || 'Creator'}
          />
        </div>
      </div>
    </div>
  );
}
