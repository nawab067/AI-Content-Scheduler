import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Clock,
  CheckCircle2,
  Sparkles,
  Plus,
  Calendar,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { postsApi, getErrorMessage } from '../services/api';
import { useAuth, useToast } from '../context/appContexts';
import { formatLocalDateTime } from '../utils/dateUtils';
import StatusBadge from '../components/StatusBadge';
import AnalyticsCharts from '../components/AnalyticsCharts';
import InstagramConnectCard from '../components/InstagramConnectCard';

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (searchParams.get('igConnected') === 'true') {
      toast.success('Instagram account connected via Meta OAuth!');
      refreshUser();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, refreshUser, toast]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const data = await postsApi.getStats();
        if (active) setStats(data);
      } catch (error) {
        if (active) toast.error(getErrorMessage(error, 'Failed to load dashboard stats.'));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <span className="text-sm font-medium">Loading analytics dashboard...</span>
      </div>
    );
  }

  const counts = stats?.counts || {};
  const aiStats = stats?.aiStats || {};
  const recentPosts = stats?.recentPosts || [];
  const upcomingScheduled = stats?.upcomingScheduled || [];

  const metricCards = [
    {
      label: 'Total Posts',
      value: counts.total ?? 0,
      icon: FileText,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Scheduled Posts',
      value: counts.scheduled ?? 0,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Published Posts',
      value: counts.published ?? 0,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'AI Generations',
      value: aiStats.totalGenerations ?? 0,
      icon: Sparkles,
      tone: 'bg-purple-50 text-purple-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user?.name?.split(' ')[0] || 'Creator'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitor your AI content pipeline, scheduled queue, and Instagram publishing status.
          </p>
        </div>

        <Link
          to="/create"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Quick Create Post
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{card.label}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1.5">{card.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Instagram Connect Card */}
      <InstagramConnectCard />

      {/* Analytics Charts */}
      <AnalyticsCharts
        counts={counts}
        byPlatform={stats?.byPlatform || {}}
        aiStats={aiStats}
      />

      {/* Recent & Upcoming Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Posts */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Recent Posts</h3>
            <Link to="/posts" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentPosts.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500">
              No posts yet.{' '}
              <Link to="/create" className="text-indigo-600 font-semibold hover:underline">
                Generate your first AI post
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPosts.map((post) => (
                <Link
                  key={post._id}
                  to={`/posts/${post._id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{post.topic}</p>
                    <p className="text-xs text-slate-500">
                      {post.platform} • {formatLocalDateTime(post.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={post.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Scheduled Posts */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600" />
              <h3 className="font-semibold text-slate-900">Upcoming Scheduled Posts</h3>
            </div>
            <Link to="/posts?status=scheduled" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
              Queue <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingScheduled.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500">
              No scheduled posts in the queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingScheduled.map((post) => (
                <Link
                  key={post._id}
                  to={`/posts/${post._id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{post.topic}</p>
                    <p className="text-xs text-amber-700 font-medium">
                      Scheduled: {formatLocalDateTime(post.scheduledAt)}
                    </p>
                  </div>
                  <StatusBadge status={post.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
