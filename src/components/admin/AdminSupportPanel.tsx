import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Globe,
  Inbox,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminUpdateSupportMessageStatus,
  getAllowedNextSupportStatus,
  getCustomerProfile,
  listAllSupportMessages,
  subscribeToAllSupportMessages,
} from '../../services/firestoreService';
import { CustomerProfile, SupportMessage, SupportMessageStatus } from '../../types';

const MESSAGES_PER_PAGE = 10;

type StatusFilter = 'all' | SupportMessageStatus;

function parseSafeError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        return parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
      }
    } catch {
      // Not JSON-formatted FirestoreErrorInfo
    }
    return err.message;
  }
  return fallback;
}

function toEpochMs(value: unknown): number {
  if (!value) return 0;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

function formatDateTime(value: unknown): string {
  const ms = toEpochMs(value);
  if (!ms) return 'Not recorded';
  return new Date(ms).toLocaleString();
}

function formatStatusLabel(status: SupportMessageStatus): string {
  if (status === 'in_progress') return 'In Progress';
  if (status === 'resolved') return 'Resolved';
  return 'Open';
}

function getStatusBadgeClasses(status: SupportMessageStatus): string {
  if (status === 'resolved') {
    return 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300';
  }
  if (status === 'in_progress') {
    return 'bg-sky-500/15 border-sky-500/30 text-sky-300';
  }
  return 'bg-amber-500/15 border-amber-500/30 text-amber-200';
}

/**
 * Stage B Support Message Management panel backed by /supportMessages.
 * Enforces strict Open -> In Progress and In Progress -> Resolved transitions
 * and leaves original customer content immutable per firestore.rules.
 */
export function AdminSupportPanel() {
  const { user, isAdmin } = useAuth();
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [authorProfile, setAuthorProfile] = useState<CustomerProfile | null>(null);
  const [authorLoading, setAuthorLoading] = useState<boolean>(false);

  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const sortNewestFirst = useCallback((rows: SupportMessage[]) => {
    return [...rows].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
  }, []);

  // Real-time admin subscription when authorized
  useEffect(() => {
    if (!user || !isAdmin) return undefined;
    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToAllSupportMessages(
      (rows) => {
        setMessages(sortNewestFirst(rows));
        setLoading(false);
        setError(null);
      },
      (err) => {
        setMessages([]);
        setLoading(false);
        setError(
          parseSafeError(err, 'Permission denied or unable to load /supportMessages.')
        );
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user, isAdmin, sortNewestFirst]);

  const handleManualRefresh = async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      await user.getIdToken();
      const rows = await listAllSupportMessages();
      setMessages(sortNewestFirst(rows));
    } catch (err) {
      setError(parseSafeError(err, 'Unable to refresh support messages from Firestore.'));
    } finally {
      setLoading(false);
    }
  };

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedId) ?? null,
    [messages, selectedId]
  );

  // Load supplementary customer contact info (/users/{userId}) when opening a message
  useEffect(() => {
    if (!selectedMessage?.userId || !isAdmin) {
      setAuthorProfile(null);
      return undefined;
    }
    let active = true;
    setAuthorLoading(true);
    getCustomerProfile(selectedMessage.userId)
      .then((prof) => {
        if (active) setAuthorProfile(prof);
      })
      .catch(() => {
        if (active) setAuthorProfile(null);
      })
      .finally(() => {
        if (active) setAuthorLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedMessage?.userId, isAdmin]);

  const distinctCustomers = useMemo(() => {
    const map = new Map<string, { userId: string; label: string }>();
    messages.forEach((msg) => {
      if (!msg.userId) return;
      if (!map.has(msg.userId)) {
        map.set(msg.userId, {
          userId: msg.userId,
          label: `${msg.senderName || 'Customer'} (${msg.senderEmail})`,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [messages]);

  const statusCounts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let resolved = 0;
    messages.forEach((m) => {
      if (m.status === 'open') open += 1;
      else if (m.status === 'in_progress') inProgress += 1;
      else if (m.status === 'resolved') resolved += 1;
    });
    return {
      all: messages.length,
      open,
      in_progress: inProgress,
      resolved,
    };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (statusFilter !== 'all' && msg.status !== statusFilter) return false;
      if (customerFilter !== 'all' && msg.userId !== customerFilter) return false;
      if (!q) return true;
      return (
        (msg.subject || '').toLowerCase().includes(q) ||
        (msg.message || '').toLowerCase().includes(q) ||
        (msg.senderName || '').toLowerCase().includes(q) ||
        (msg.senderEmail || '').toLowerCase().includes(q) ||
        (msg.id || '').toLowerCase().includes(q)
      );
    });
  }, [messages, statusFilter, customerFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredMessages.length / MESSAGES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, customerFilter]);

  const paginatedMessages = useMemo(() => {
    const start = (safePage - 1) * MESSAGES_PER_PAGE;
    return filteredMessages.slice(start, start + MESSAGES_PER_PAGE);
  }, [filteredMessages, safePage]);

  const handleOpenMessage = (msg: SupportMessage) => {
    setSelectedId(msg.id ?? null);
    setActionError(null);
    setActionSuccess(null);
  };

  const handleAdvanceStatus = async () => {
    if (!selectedMessage?.id || !isAdmin) return;
    const nextStatus = getAllowedNextSupportStatus(selectedMessage.status);
    if (!nextStatus) return;

    setUpdatingStatus(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      await adminUpdateSupportMessageStatus({
        messageId: selectedMessage.id,
        currentStatus: selectedMessage.status,
        nextStatus,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === selectedMessage.id
            ? { ...m, status: nextStatus, updatedAt: new Date() }
            : m
        )
      );
      setActionSuccess(
        `Ticket status updated to ${formatStatusLabel(nextStatus)}.`
      );
    } catch (err) {
      setActionError(parseSafeError(err, 'Unable to update support message status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const nextPermittedStatus = selectedMessage
    ? getAllowedNextSupportStatus(selectedMessage.status)
    : null;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#1E90FF]">
            Inbox · /supportMessages
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-white">
            Support Message Management
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Inspect incoming customer inquiries and advance lifecycle status strictly along permitted transitions.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleManualRefresh()}
          className="self-start sm:self-center min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A1220] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-4 w-4 text-[#1E90FF] ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh Tickets
        </button>
      </div>

      {/* Status Filter Tabs + Search + Customer Filter */}
      <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter support tickets by status">
          {(
            [
              { id: 'all', label: `All (${statusCounts.all})` },
              { id: 'open', label: `Open (${statusCounts.open})` },
              { id: 'in_progress', label: `In Progress (${statusCounts.in_progress})` },
              { id: 'resolved', label: `Resolved (${statusCounts.resolved})` },
            ] as { id: StatusFilter; label: string }[]
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#1673D6] border-[#1E90FF] text-white'
                    : 'bg-[#050B14] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <label htmlFor="admin-support-search" className="sr-only">
              Search support messages
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-support-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, message, customer, or ticket ID..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <div className="relative flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#1E90FF] shrink-0" aria-hidden="true" />
            <label htmlFor="admin-support-customer-filter" className="sr-only">
              Filter by customer
            </label>
            <select
              id="admin-support-customer-filter"
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
            >
              <option value="all" className="bg-[#0A1220]">
                All Customers ({distinctCustomers.length})
              </option>
              {distinctCustomers.map((c) => (
                <option key={c.userId} value={c.userId} className="bg-[#0A1220]">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Permission / Query Error State */}
      {error && (
        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-white">Unable to Load Support Messages</p>
            <p className="mt-1 break-words">{error}</p>
          </div>
        </div>
      )}

      {/* Split Inbox & Message Viewer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Ticket List */}
        <div className="xl:col-span-6 bg-[#0A1220] border border-white/10 rounded-2xl overflow-hidden shadow-xl shadow-black/25">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-20 rounded-xl bg-white/5 border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Inbox className="h-9 w-9 text-slate-500 mx-auto" aria-hidden="true" />
              <p className="font-serif text-lg font-bold text-white">
                {messages.length === 0
                  ? 'No Support Messages Yet'
                  : 'No Support Messages Match Filters'}
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {messages.length === 0
                  ? 'Customer inquiries submitted through the account portal will appear here.'
                  : 'Clear or adjust the status, customer, or search filters to view tickets.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-white/10">
                {paginatedMessages.map((msg) => {
                  const isSelected = Boolean(msg.id && msg.id === selectedMessage?.id);
                  return (
                    <li key={msg.id || `${msg.userId}-${msg.subject}`}>
                      <button
                        type="button"
                        onClick={() => handleOpenMessage(msg)}
                        className={`w-full text-left p-4 sm:px-5 transition-colors space-y-2 ${
                          isSelected
                            ? 'bg-[#1E90FF]/15 border-l-4 border-[#1E90FF]'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-sm font-semibold text-white line-clamp-1">
                            {msg.subject}
                          </h2>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono uppercase shrink-0 border ${getStatusBadgeClasses(
                              msg.status
                            )}`}
                          >
                            {formatStatusLabel(msg.status)}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                          {msg.message}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-0.5">
                          <span className="truncate">
                            {msg.senderName} · <span className="font-mono">{msg.senderEmail}</span>
                          </span>
                          <span className="font-mono shrink-0">
                            {formatDateTime(msg.createdAt)}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {totalPages > 1 && (
                <div className="border-t border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#050B14]/60">
                  <span className="text-xs font-mono text-slate-400">
                    Page {safePage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0A1220] border border-white/15 text-xs font-semibold text-slate-200 hover:border-[#1E90FF] disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0A1220] border border-white/15 text-xs font-semibold text-slate-200 hover:border-[#1E90FF] disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Full Message Detail & Status Controls */}
        <div className="xl:col-span-6 bg-[#0A1220] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl shadow-black/25">
          {!selectedMessage ? (
            <div className="py-12 text-center space-y-3">
              <MessageSquare className="h-9 w-9 text-slate-500 mx-auto" aria-hidden="true" />
              <h2 className="font-serif text-lg font-bold text-white">
                Select a Support Message
              </h2>
              <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                Open any ticket from the inbox to inspect the complete customer message, contact details, and lifecycle controls.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Ticket Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono uppercase border ${getStatusBadgeClasses(
                        selectedMessage.status
                      )}`}
                    >
                      {formatStatusLabel(selectedMessage.status)}
                    </span>
                    {selectedMessage.id && (
                      <span className="text-[11px] font-mono text-slate-400 break-all">
                        ID: {selectedMessage.id}
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-bold text-white break-words">
                    {selectedMessage.subject}
                  </h2>
                </div>

                <button
                  type="button"
                  aria-label="Close message details"
                  onClick={() => setSelectedId(null)}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#050B14] border border-white/10 text-slate-300 hover:text-white shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Customer Contact Information */}
              <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold uppercase tracking-wider text-slate-300">
                    Customer Contact Information
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomerFilter((prev) =>
                        prev === selectedMessage.userId ? 'all' : selectedMessage.userId
                      )
                    }
                    className="text-[11px] font-semibold text-[#1E90FF] hover:underline"
                  >
                    {customerFilter === selectedMessage.userId
                      ? 'Show All Customers'
                      : 'Filter by This Customer'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="flex items-center gap-2 text-slate-200 min-w-0">
                    <User className="h-3.5 w-3.5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                    <span className="truncate">{selectedMessage.senderName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-200 min-w-0">
                    <Mail className="h-3.5 w-3.5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                    <a
                      href={`mailto:${selectedMessage.senderEmail}`}
                      className="font-mono truncate hover:text-[#1E90FF]"
                    >
                      {selectedMessage.senderEmail}
                    </a>
                  </div>
                  {authorLoading ? (
                    <div className="flex items-center gap-2 text-slate-400 sm:col-span-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E90FF]" aria-hidden="true" />
                      Checking customer profile contact info...
                    </div>
                  ) : (
                    authorProfile && (
                      <>
                        <div className="flex items-center gap-2 text-slate-300 min-w-0">
                          <Phone className="h-3.5 w-3.5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {authorProfile.phone || 'No phone provided'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300 min-w-0">
                          <Globe className="h-3.5 w-3.5 text-[#1E90FF] shrink-0" aria-hidden="true" />
                          <span className="truncate">{authorProfile.preferredCountry}</span>
                        </div>
                      </>
                    )
                  )}
                </div>
              </div>

              {/* Complete Immutable Customer Message */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer Message (Read-Only)
                </p>
                <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                  {selectedMessage.message}
                </div>
              </div>

              {/* Timestamps */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5">
                  <span className="text-slate-400 inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                    Submitted
                  </span>
                  <p className="mt-1 font-mono text-slate-200">
                    {formatDateTime(selectedMessage.createdAt)}
                  </p>
                </div>
                <div className="bg-[#050B14] border border-white/10 rounded-xl px-3.5 py-2.5">
                  <span className="text-slate-400 inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                    Last Updated
                  </span>
                  <p className="mt-1 font-mono text-slate-200">
                    {formatDateTime(selectedMessage.updatedAt)}
                  </p>
                </div>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-200"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
                  <span>{actionError}</span>
                </div>
              )}

              {actionSuccess && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2 text-xs text-emerald-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Strict Firestore Lifecycle Status Transition Control */}
              <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  {nextPermittedStatus ? (
                    <span>
                      Permitted transition:{' '}
                      <span className="font-mono text-slate-200">
                        {formatStatusLabel(selectedMessage.status)} →{' '}
                        {formatStatusLabel(nextPermittedStatus)}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Ticket resolved and locked by Firestore security rules.
                    </span>
                  )}
                </div>

                {nextPermittedStatus && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleAdvanceStatus()}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] disabled:opacity-60 text-xs font-semibold text-white transition-colors shrink-0"
                  >
                    {updatingStatus ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <span>
                          {nextPermittedStatus === 'in_progress'
                            ? 'Mark In Progress'
                            : 'Mark Resolved'}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
