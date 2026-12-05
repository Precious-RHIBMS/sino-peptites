import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HardDrive,
  Inbox,
  MessageSquare,
  Package,
  RefreshCw,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { configuredStorageBucket } from '../../lib/firebase';
import {
  resolveBankTransferDetails,
  resolveBtcReceiverAddress,
} from '../../lib/paymentConfig';
import { StorageAvailabilityStatus, checkStorageBucketAvailable } from '../../lib/storage';
import { PRODUCTS, STORE_CONFIG } from '../../products.js';
import { getAdminOverviewStats } from '../../services/firestoreService';
import { AdminOverviewStats } from '../../types';

interface AdminOverviewPanelProps {
  onOpenSettings: () => void;
}

function parseFirestoreErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        return parsed.path ? `${parsed.error} (path: ${parsed.path})` : parsed.error;
      }
    } catch {
      // Fall through to plain message
    }
    return err.message;
  }
  return 'Unable to load admin overview statistics from Firestore.';
}

/**
 * Stage A Overview panel presenting live Firestore customer & support metrics,
 * catalogue product totals, settings/public sync status, and Firebase Storage readiness.
 */
export function AdminOverviewPanel({ onOpenSettings }: AdminOverviewPanelProps) {
  const { user, isAdmin, websiteSettings } = useAuth();
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [statsLoading, setStatsLoading] = useState<boolean>(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [storageStatus, setStorageStatus] = useState<StorageAvailabilityStatus | null>(null);
  const [storageLoading, setStorageLoading] = useState<boolean>(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadStorageStatus = useCallback(async () => {
    setStorageLoading(true);
    try {
      const result = await checkStorageBucketAvailable();
      setStorageStatus(result);
    } finally {
      setStorageLoading(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    if (!user || !isAdmin) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      await user.getIdToken();
      const data = await getAdminOverviewStats();
      setStats(data);
      setLastUpdated(new Date());
    } catch (err) {
      setStats(null);
      setStatsError(parseFirestoreErrorMessage(err));
    } finally {
      setStatsLoading(false);
    }
  }, [user, isAdmin]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadStats(), loadStorageStatus()]);
  }, [loadStats, loadStorageStatus]);

  useEffect(() => {
    if (!isAdmin) return;
    void refreshAll();
  }, [isAdmin, refreshAll]);

  const effectiveBrandName = websiteSettings?.brandName || STORE_CONFIG.brandName;
  const effectiveEmail = websiteSettings?.supportEmail || STORE_CONFIG.contact.email;
  const announcementActive = websiteSettings?.announcementEnabled ?? true;
  const effectiveBtcAddress = resolveBtcReceiverAddress(websiteSettings?.btcReceiverAddress);
  const effectiveBankDetails = resolveBankTransferDetails(websiteSettings);

  const metricCards = [
    {
      label: 'Registered Customers',
      value: stats ? stats.totalCustomers.toLocaleString() : '—',
      helper: 'Firestore /users collection',
      icon: Users,
      accent: 'text-[#1E90FF] bg-[#1E90FF]/10 border-[#1E90FF]/25',
    },
    {
      label: 'Total Support Messages',
      value: stats ? stats.totalSupportMessages.toLocaleString() : '—',
      helper: 'All submitted tickets',
      icon: MessageSquare,
      accent: 'text-[#1E90FF] bg-[#1E90FF]/10 border-[#1E90FF]/25',
    },
    {
      label: 'Open Support Messages',
      value: stats ? stats.openSupportMessages.toLocaleString() : '—',
      helper: 'Awaiting review',
      icon: Inbox,
      accent: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
    },
    {
      label: 'In-Progress Support',
      value: stats ? stats.inProgressSupportMessages.toLocaleString() : '—',
      helper: 'Currently being handled',
      icon: Clock,
      accent: 'text-sky-300 bg-sky-500/10 border-sky-500/25',
    },
    {
      label: 'Resolved Support',
      value: stats ? stats.resolvedSupportMessages.toLocaleString() : '—',
      helper: 'Closed inquiries',
      icon: CheckCircle2,
      accent: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      label: 'Catalogue Products',
      value: PRODUCTS.length.toLocaleString(),
      helper: 'Active catalog items',
      icon: Package,
      accent: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/25',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#1E90FF]">
            Operations Overview
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-white">
            Storefront &amp; Platform Metrics
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Live readouts enforced by Firestore security rules for{' '}
            <span className="font-mono text-slate-300">{user?.email}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          {lastUpdated && (
            <span className="hidden md:inline text-xs font-mono text-slate-400">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            disabled={statsLoading || storageLoading}
            onClick={() => void refreshAll()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A1220] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#1E90FF] ${statsLoading || storageLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh Metrics
          </button>
        </div>
      </div>

      {/* Firestore Authorization / Query Error Banner */}
      {statsError && (
        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-white">Firestore Query Rejected or Unavailable</p>
            <p className="mt-1 break-words text-rose-200/90">{statsError}</p>
          </div>
        </div>
      )}

      {/* 6 Primary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          const isCatalog = card.label === 'Catalogue Products';
          const showSkeleton = !isCatalog && statsLoading;
          return (
            <div
              key={card.label}
              className="bg-[#0A1220] border border-white/10 rounded-2xl p-5 shadow-lg shadow-black/25 flex items-start justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                {showSkeleton ? (
                  <div className="mt-2 h-8 w-20 rounded-lg bg-white/10 animate-pulse" />
                ) : (
                  <p className="mt-2 font-serif text-3xl font-bold text-white tabular-nums">
                    {card.value}
                  </p>
                )}
                <p className="mt-1.5 text-[11px] font-mono text-slate-400">{card.helper}</p>
              </div>
              <div
                className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Infrastructure & Settings Status Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Firebase Storage Availability */}
        <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-lg shadow-black/25 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    storageStatus?.available
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  <HardDrive className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-white">
                    Firebase Storage Availability
                  </h2>
                  <p className="text-xs font-mono text-slate-400 break-all">
                    {configuredStorageBucket || 'No storage bucket configured'}
                  </p>
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider shrink-0 border ${
                  storageLoading
                    ? 'bg-white/5 border-white/10 text-slate-300'
                    : storageStatus?.available
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                }`}
              >
                {storageLoading
                  ? 'Checking'
                  : storageStatus?.available
                    ? 'Available'
                    : 'Unavailable'}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {storageLoading
                ? 'Checking live Firebase Storage bucket endpoint...'
                : storageStatus?.available
                  ? `Firebase Storage bucket responded cleanly (HTTP ${storageStatus.statusCode ?? 200}) and is ready for product media.`
                  : storageStatus?.reason ||
                    'Firebase Storage is not enabled or configured for this project yet.'}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Live bucket health check
            </span>
            <button
              type="button"
              disabled={storageLoading}
              onClick={() => void loadStorageStatus()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#050B14] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-60 transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#1E90FF] ${storageLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Re-check Bucket
            </button>
          </div>
        </div>

        {/* Website Settings Summary */}
        <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-lg shadow-black/25 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#1E90FF]/10 border border-[#1E90FF]/25 text-[#1E90FF] flex items-center justify-center shrink-0">
                  <Settings className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold text-white">
                    Public Website Settings
                  </h2>
                  <p className="text-xs font-mono text-slate-400">Firestore /settings/public</p>
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider shrink-0 border ${
                  websiteSettings
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-slate-800 border-white/15 text-slate-300'
                }`}
              >
                {websiteSettings ? 'Firestore Active' : 'Using Defaults'}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5">
                <dt className="text-slate-400">Brand Name</dt>
                <dd className="mt-0.5 font-semibold text-white truncate">{effectiveBrandName}</dd>
              </div>
              <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5">
                <dt className="text-slate-400">Support Email</dt>
                <dd className="mt-0.5 font-mono text-slate-200 truncate">{effectiveEmail}</dd>
              </div>
              <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5 sm:col-span-2 flex items-center justify-between gap-2">
                <dt className="text-slate-400">Top Announcement Bar</dt>
                <dd
                  className={`font-mono font-semibold ${
                    announcementActive ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {announcementActive ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
              <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5 sm:col-span-2">
                <dt className="text-slate-400">Bitcoin Payment Address (Admin-Only Edit)</dt>
                <dd className="mt-0.5 font-mono text-emerald-300 break-all">{effectiveBtcAddress}</dd>
              </div>
              <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5 sm:col-span-2">
                <dt className="text-slate-400">Bank Transfer Details (Admin-Only Edit)</dt>
                <dd
                  className={`mt-0.5 font-mono break-words ${
                    effectiveBankDetails ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {effectiveBankDetails
                    ? `${effectiveBankDetails.bankName} · ${effectiveBankDetails.accountName} (${effectiveBankDetails.accountNumber})`
                    : 'Not configured — add details in Website Settings'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              {websiteSettings
                ? 'Storefront synced with Firestore'
                : 'Save settings once to initialize Firestore'}
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-xs font-semibold text-white transition-colors"
            >
              Manage Settings
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
