import { BarChart3, Sparkles } from 'lucide-react';

export default function AnalyticsCharts({ counts = {}, aiStats = {} }) {
  const totalPosts = counts.total || 0;

  const statusBars = [
    { label: 'Published', value: counts.published || 0, color: 'bg-emerald-500' },
    { label: 'Scheduled', value: counts.scheduled || 0, color: 'bg-amber-500' },
    { label: 'Drafts', value: counts.draft || 0, color: 'bg-slate-400' },
    { label: 'Failed', value: counts.failed || 0, color: 'bg-rose-500' },
  ];

  const totalAi = aiStats.totalGenerations || 0;
  const successAi = aiStats.successfulGenerations || 0;
  const failedAi = Math.max(0, totalAi - successAi);
  const aiSuccessPct = totalAi > 0 ? Math.round((successAi / totalAi) * 100) : 0;

  const aiBars = [
    { label: 'Successful Generations', value: successAi, color: 'bg-indigo-600' },
    { label: 'Failed Generations', value: failedAi, color: 'bg-rose-500' },
    { label: 'Published to Instagram', value: counts.published || 0, color: 'bg-pink-500' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Status Distribution Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            <h3 className="font-semibold text-slate-900">Instagram Post Status</h3>
          </div>
          <span className="text-xs text-slate-500">{totalPosts} total</span>
        </div>

        <div className="space-y-3.5">
          {statusBars.map((bar) => {
            const pct = totalPosts > 0 ? Math.round((bar.value / totalPosts) * 100) : 0;
            return (
              <div key={bar.label}>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>{bar.label}</span>
                  <span>
                    {bar.value} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI & Publishing Analytics Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <h3 className="font-semibold text-slate-900">AI Generation & Publishing</h3>
          </div>
          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
            AI Success: {aiSuccessPct}%
          </span>
        </div>

        <div className="space-y-3.5">
          {aiBars.map((bar) => {
            const maxVal = Math.max(totalAi, totalPosts, 1);
            const pct = Math.min(100, Math.round((bar.value / maxVal) * 100));
            return (
              <div key={bar.label}>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>{bar.label}</span>
                  <span>{bar.value}</span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
