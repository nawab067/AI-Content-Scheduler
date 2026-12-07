import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Save, Clock, Upload, Send } from 'lucide-react';
import { postsApi, uploadApi, instagramApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/appContexts';
import {
  getTodayLocalDate,
  isoToLocalDateAndTime,
  localDateAndTimeToUtcIso,
} from '../utils/dateUtils';
import StatusBadge from '../components/StatusBadge';

export default function EditPostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [status, setStatus] = useState('draft');
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('Professional');
  const [hook, setHook] = useState('');
  const [instagramCaption, setInstagramCaption] = useState('');
  const [seoSummary, setSeoSummary] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  useEffect(() => {
    let active = true;

    async function loadPost() {
      try {
        const res = await postsApi.getById(id);
        const post = res.post;
        if (!active) return;

        setStatus(post.status);
        setTopic(post.topic || '');
        setTone(post.tone || 'Professional');
        setHook(post.hook || '');
        setInstagramCaption(post.instagramCaption || post.caption || '');
        setSeoSummary(post.seoSummary || '');
        setHashtagsText((post.hashtags || []).join(' '));
        setImageUrl(post.imageUrl || '');

        const local = isoToLocalDateAndTime(post.scheduledAt);
        setScheduleDate(local.date);
        setScheduleTime(local.time);
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, 'Could not load post.'));
          navigate('/posts');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPost();
    return () => {
      active = false;
    };
  }, [id, navigate, toast]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const res = await uploadApi.uploadImage(file, id);
      setImageUrl(res.imageUrl);
      toast.success('Image uploaded and attached!');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Image upload failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (targetStatus) => {
    if (!topic.trim()) {
      toast.error('Topic cannot be empty.');
      return;
    }

    let scheduledAtIso = null;
    if (targetStatus === 'scheduled') {
      scheduledAtIso = localDateAndTimeToUtcIso(scheduleDate, scheduleTime);
      if (!scheduledAtIso || new Date(scheduledAtIso) <= new Date()) {
        toast.error('Please pick a future date and time to schedule.');
        return;
      }
    }

    setSaving(true);
    try {
      await postsApi.update(id, {
        topic: topic.trim(),
        tone: tone.trim(),
        platform: 'Instagram',
        hook: hook.trim(),
        caption: instagramCaption.trim(),
        instagramCaption: instagramCaption.trim(),
        seoSummary: seoSummary.trim(),
        hashtags: hashtagsText,
        imageUrl,
        status: targetStatus,
        scheduledAt: scheduledAtIso,
      });

      toast.success(targetStatus === 'scheduled' ? 'Post scheduled!' : 'Changes saved!');
      navigate(`/posts/${id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Update failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNow = async () => {
    setSaving(true);
    try {
      await postsApi.update(id, {
        topic: topic.trim(),
        tone: tone.trim(),
        platform: 'Instagram',
        hook: hook.trim(),
        caption: instagramCaption.trim(),
        instagramCaption: instagramCaption.trim(),
        seoSummary: seoSummary.trim(),
        hashtags: hashtagsText,
        imageUrl,
      });
      await instagramApi.publishNow(id);
      toast.success('Post published to Instagram!');
      navigate(`/posts/${id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Instagram publish failed.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <span className="text-sm font-medium">Loading post editor...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/posts/${id}`}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Edit Post</h1>
            <p className="text-xs text-slate-500">Update captions, image, or schedule time</p>
          </div>
        </div>

        <StatusBadge status={status} />
      </div>

      {status === 'published' ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-sm text-emerald-900">
          This post has already been published to Instagram and can no longer be edited.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Platform</label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700">
                Instagram
              </div>
            </div>
          </div>

          {/* Image Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600 uppercase">Post Image</label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              {imageUrl && (
                <img src={imageUrl} alt="Current visual" className="w-28 h-28 object-cover rounded-xl border border-slate-200" />
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Uploading...' : imageUrl ? 'Replace Image' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Hook</label>
            <input
              type="text"
              value={hook}
              onChange={(e) => setHook(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Instagram Caption</label>
            <textarea
              rows={5}
              value={instagramCaption}
              onChange={(e) => setInstagramCaption(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Hashtags</label>
            <input
              type="text"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">SEO Summary</label>
            <textarea
              rows={2}
              value={seoSummary}
              onChange={(e) => setSeoSummary(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Schedule Date</label>
              <input
                type="date"
                min={getTodayLocalDate()}
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Schedule Time (Local)</label>
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save as Draft
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('scheduled')}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60 cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              Save & Schedule
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handlePublishNow}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Publish Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
