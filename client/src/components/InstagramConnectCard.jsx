import { useState } from 'react';
import { Link2, Unlink, KeyRound, ExternalLink, Loader2 } from 'lucide-react';
import { InstagramIcon } from './SocialIcons';
import { instagramApi, getErrorMessage } from '../services/api';
import { useAuth, useToast } from '../context/appContexts';
import { formatLocalDateTime } from '../utils/dateUtils';

export default function InstagramConnectCard() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [tokenInput, setTokenInput] = useState('');
  const [igAccountIdInput, setIgAccountIdInput] = useState('');
  const [showTokenBox, setShowTokenBox] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleOAuthConnect = async () => {
    setBusy(true);
    try {
      const res = await instagramApi.connect({});
      if (res.authUrl) {
        window.location.href = res.authUrl;
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
      setBusy(false);
    }
  };

  const handleTokenConnect = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) {
      toast.error('Please paste your Meta EAA access token.');
      return;
    }

    setBusy(true);
    try {
      const payload = { accessToken: tokenInput.trim() };
      if (igAccountIdInput.trim()) {
        payload.igAccountId = igAccountIdInput.trim();
      }
      const res = await instagramApi.connect(payload);
      toast.success(res.message || 'Instagram connected!');
      setTokenInput('');
      setIgAccountIdInput('');
      setShowTokenBox(false);
      await refreshUser();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await instagramApi.disconnect();
      toast.info('Instagram account disconnected.');
      await refreshUser();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              user?.igConnected
                ? 'bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <InstagramIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900">Instagram Publishing Connection</h3>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  user?.igConnected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {user?.igConnected ? 'Connected' : 'Not Connected'}
              </span>
            </div>

            {user?.igConnected ? (
              <p className="text-xs text-slate-600 mt-1">
                Linked account:{' '}
                <span className="font-semibold text-slate-900">
                  @{user.igUsername || user.igAccountId}
                </span>{' '}
                (ID: {user.igAccountId})
                {user.igTokenExpiresAt && ` • Token valid until ${formatLocalDateTime(user.igTokenExpiresAt)}`}
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-1">
                Connect an Instagram Business or Creator account to enable one-click and scheduled auto-publishing.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user?.igConnected ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlink className="w-3.5 h-3.5" />}
              Disconnect
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleOAuthConnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                Connect via Meta OAuth
              </button>
              <button
                type="button"
                onClick={() => setShowTokenBox((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showTokenBox ? 'Hide Token Input' : 'Use Developer Token'}
              </button>
            </>
          )}
        </div>
      </div>

      {showTokenBox && !user?.igConnected && (
        <form onSubmit={handleTokenConnect} className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Paste Meta / Instagram Access Token (EAA... or IG...)"
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="text"
            value={igAccountIdInput}
            onChange={(e) => setIgAccountIdInput(e.target.value)}
            placeholder="IG Account ID (optional)"
            className="sm:w-52 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
            Verify & Save
          </button>
        </form>
      )}
    </div>
  );
}
