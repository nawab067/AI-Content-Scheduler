import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Send, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { postsApi, instagramApi, getErrorMessage } from '../services/api';
import { useAuth, useToast } from '../context/appContexts';
import { formatLocalDateTime } from '../utils/dateUtils';
import StatusBadge from '../components/StatusBadge';
import PlatformPreviews from '../components/PlatformPreviews';

export default function PostDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await postsApi.getById(id);
        if (active) setPost(res.post);
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, 'Post not found.'));
          navigate('/posts');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [id, navigate, toast]);

  const handleDelete = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    setBusy(true);
    try {
      await postsApi.delete(id);
      toast.success('Post deleted.');
      navigate('/posts');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Delete failed.'));
      setBusy(false);
    }
  };

  const handlePublishNow = async () => {
    setBusy(true);
    try {
      const res = await instagramApi.publishNow(id);
      setPost(res.post);
      toast.success('Published to Instagram!');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Instagram publish failed.'));
      const refreshed = await postsApi.getById(id).catch(() => null);
      if (refreshed?.post) setPost(refreshed.post);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <span className="text-sm font-medium">Loading post details...</span>
      </div>
    );
  }

  if (!post) return null;

  const previewPlatforms = ['Instagram'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/posts"
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">{post.topic}</h1>
              <StatusBadge status={post.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tone: {post.tone} • Platform: Instagram • Created {formatLocalDateTime(post.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {post.status !== 'published' && (
            <>
              <Link
                to={`/posts/edit/${post._id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="w-4 h-4" /> Edit
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={handlePublishNow}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Publish Now
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 bg-white text-sm font-semibold hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      {/* Status banners */}
      {post.status === 'failed' && post.failureReason && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-sm text-rose-800">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Publishing Failed</p>
            <p>{post.failureReason}</p>
          </div>
        </div>
      )}

      {post.status === 'published' && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Published to Instagram</p>
            <p>
              Published at {formatLocalDateTime(post.publishedAt)}
              {post.igMediaId && ` • Meta Media ID: ${post.igMediaId}`}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Metadata & SEO */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="font-semibold text-slate-900">Post Metadata</h3>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={post.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Scheduled Time</span>
                <span className="font-medium text-slate-900">{formatLocalDateTime(post.scheduledAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Published Time</span>
                <span className="font-medium text-slate-900">{formatLocalDateTime(post.publishedAt)}</span>
              </div>
            </div>

            {post.seoSummary && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase mb-1">SEO Summary</p>
                <p className="text-sm text-slate-700 leading-relaxed">{post.seoSummary}</p>
              </div>
            )}

            {post.hashtags?.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Hashtags</p>
                <div className="flex flex-wrap gap-1.5">
                  {post.hashtags.map((tag) => (
                    <span key={tag} className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Platform Previews */}
        <div className="lg:col-span-7">
          <PlatformPreviews
            hook={post.hook}
            instagramCaption={post.instagramCaption || post.caption}
            linkedinText={post.linkedinText}
            xText={post.xText}
            hashtags={post.hashtags}
            imageUrl={post.imageUrl}
            selectedPlatforms={previewPlatforms}
            authorName={user?.igUsername || user?.name || 'Creator'}
          />
        </div>
      </div>
    </div>
  );
}
