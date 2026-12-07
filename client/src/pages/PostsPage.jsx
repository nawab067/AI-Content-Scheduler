import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Send,
  CalendarClock,
  List,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { postsApi, instagramApi, getErrorMessage } from '../services/api';
import { useToast } from '../context/appContexts';
import { formatLocalDateTime } from '../utils/dateUtils';
import StatusBadge from '../components/StatusBadge';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
  { value: 'failed', label: 'Failed' },
];

export default function PostsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;

    const params = {
      page,
      limit: 9,
      sort: viewMode === 'queue' ? 'scheduledAt' : '-createdAt',
    };
    const effectiveStatus = viewMode === 'queue' ? 'scheduled' : statusFilter;
    if (effectiveStatus) params.status = effectiveStatus;
    if (searchQuery.trim()) params.search = searchQuery.trim();

    postsApi
      .getAll(params)
      .then((data) => {
        if (!active) return;
        setPosts(data.posts || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch((error) => {
        if (active) toast.error(getErrorMessage(error, 'Failed to fetch posts.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, statusFilter, searchQuery, viewMode, refreshTick, toast]);

  const reloadPosts = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleStatusChange = (val) => {
    setLoading(true);
    setPage(1);
    setStatusFilter(val);
    setViewMode('list');
    if (val) {
      setSearchParams({ status: val });
    } else {
      setSearchParams({});
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchQuery(searchInput);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this post permanently?')) return;

    setBusyId(id);
    try {
      await postsApi.delete(id);
      toast.success('Post deleted.');
      reloadPosts();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete post.'));
    } finally {
      setBusyId('');
    }
  };

  const handlePublishNow = async (id) => {
    setBusyId(id);
    try {
      await instagramApi.publishNow(id);
      toast.success('Published to Instagram!');
      reloadPosts();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to publish post.'));
      reloadPosts();
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Posts & Schedule Queue</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search, filter, edit, delete, or monitor your scheduled publishing queue.
          </p>
        </div>

        <Link
          to="/create"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          New AI Post
        </Link>
      </div>

      {/* Filters & View Switch */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Status tabs */}
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = viewMode === 'list' && statusFilter === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => handleStatusChange(tab.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setPage(1);
                setViewMode('queue');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'queue'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              Schedule Queue
            </button>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search topic or caption..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 text-white px-4 py-2 text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2.5">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <span className="text-sm font-medium">Loading posts...</span>
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <List className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-semibold text-slate-800">No matching posts found</h3>
          <p className="text-sm text-slate-500">
            Create a new post in AI Content Studio or clear your current filters.
          </p>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-semibold hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Create Post
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {posts.map((post) => (
              <div
                key={post._id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col"
              >
                {post.imageUrl ? (
                  <img
                    src={post.imageUrl}
                    alt={post.topic}
                    className="w-full h-40 object-cover bg-slate-100"
                  />
                ) : (
                  <div className="w-full h-24 bg-gradient-to-r from-indigo-50 to-slate-100 flex items-center justify-center text-xs font-medium text-slate-400">
                    No image attached
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                        {post.platform}
                      </span>
                      <StatusBadge status={post.status} />
                    </div>

                    <h3 className="font-semibold text-slate-900 line-clamp-1">{post.topic}</h3>

                    <p className="text-xs text-slate-600 line-clamp-2">
                      {post.instagramCaption || post.linkedinText || post.xText || post.hook || 'No caption yet.'}
                    </p>

                    {post.status === 'scheduled' && post.scheduledAt && (
                      <p className="text-xs font-medium text-amber-700">
                        Scheduled: {formatLocalDateTime(post.scheduledAt)}
                      </p>
                    )}

                    {post.status === 'failed' && post.failureReason && (
                      <p className="text-xs text-rose-600 line-clamp-2">
                        Error: {post.failureReason}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/posts/${post._id}`}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                      {post.status !== 'published' && (
                        <Link
                          to={`/posts/edit/${post._id}`}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                          title="Edit post"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={busyId === post._id}
                        onClick={() => handleDelete(post._id)}
                        className="p-2 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                        title="Delete post"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {post.status !== 'published' && (
                      <button
                        type="button"
                        disabled={busyId === post._id}
                        onClick={() => handlePublishNow(post._id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        {busyId === post._id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        Publish
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-600">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} posts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
