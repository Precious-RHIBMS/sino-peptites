import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Loader2,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminUpdateCustomerProfile,
  getCustomerProfile,
  getUserPreferences,
  listAllCustomers,
} from '../../services/firestoreService';
import { CustomerProfile, UserPreferences } from '../../types';

const CUSTOMERS_PER_PAGE = 10;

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

function formatDateValue(value: unknown): string {
  const ms = toEpochMs(value);
  if (!ms) return 'Not available';
  return new Date(ms).toLocaleString();
}

/**
 * Stage B Customer Management panel for verified administrators.
 * Reads /users and /userPreferences and permits editing only allowed profile fields
 * (displayName, phone, preferredCountry) while preserving emailVerified and identity fields.
 */
export function AdminCustomersPanel() {
  const { user, isAdmin } = useAuth();
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Selected customer inspection & preferences
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [selectedPrefs, setSelectedPrefs] = useState<UserPreferences | null>(null);
  const [prefsLoading, setPrefsLoading] = useState<boolean>(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);

  // Permitted editable profile fields (emailVerified is intentionally excluded)
  const [editName, setEditName] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editCountry, setEditCountry] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      await user.getIdToken();
      const rows = await listAllCustomers();
      rows.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      setCustomers(rows);
    } catch (err) {
      setCustomers([]);
      setError(parseSafeError(err, 'Unable to load customer profiles from Firestore.'));
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadCustomers();
  }, [isAdmin, loadCustomers]);

  const loadCustomerDetails = useCallback(
    async (customer: CustomerProfile) => {
      setSelectedCustomer(customer);
      setEditName(customer.displayName || '');
      setEditPhone(customer.phone || '');
      setEditCountry(customer.preferredCountry || '');
      setSaveError(null);
      setSaveSuccess(null);
      setPrefsError(null);
      setSelectedPrefs(null);
      setPrefsLoading(true);

      try {
        const [freshProfile, prefs] = await Promise.all([
          getCustomerProfile(customer.uid).catch(() => null),
          getUserPreferences(customer.uid),
        ]);
        if (freshProfile) {
          setSelectedCustomer(freshProfile);
          setEditName(freshProfile.displayName || '');
          setEditPhone(freshProfile.phone || '');
          setEditCountry(freshProfile.preferredCountry || '');
          setCustomers((prev) =>
            prev.map((item) => (item.uid === freshProfile.uid ? freshProfile : item))
          );
        }
        setSelectedPrefs(prefs);
      } catch (err) {
        setPrefsError(
          parseSafeError(err, 'Unable to load customer preferences from /userPreferences.')
        );
      } finally {
        setPrefsLoading(false);
      }
    },
    []
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.displayName || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / CUSTOMERS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * CUSTOMERS_PER_PAGE;
    return filteredCustomers.slice(start, start + CUSTOMERS_PER_PAGE);
  }, [filteredCustomers, safePage]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !isAdmin) return;

    setSaveError(null);
    setSaveSuccess(null);

    const cleanName = editName.trim();
    const cleanPhone = editPhone.trim();
    const cleanCountry = editCountry.trim();

    if (cleanName.length < 1 || cleanName.length > 100) {
      setSaveError('Display name must be between 1 and 100 characters.');
      return;
    }
    if (cleanPhone.length > 30) {
      setSaveError('Phone number cannot exceed 30 characters.');
      return;
    }
    if (cleanCountry.length < 2 || cleanCountry.length > 80) {
      setSaveError('Preferred country must be between 2 and 80 characters.');
      return;
    }

    setSaving(true);
    try {
      await adminUpdateCustomerProfile(selectedCustomer.uid, {
        displayName: cleanName,
        phone: cleanPhone,
        preferredCountry: cleanCountry,
      });

      const refreshed = await getCustomerProfile(selectedCustomer.uid).catch(() => null);
      const updatedRecord: CustomerProfile = refreshed ?? {
        ...selectedCustomer,
        displayName: cleanName,
        phone: cleanPhone,
        preferredCountry: cleanCountry,
        updatedAt: new Date(),
      };

      setSelectedCustomer(updatedRecord);
      setCustomers((prev) =>
        prev.map((item) => (item.uid === updatedRecord.uid ? updatedRecord : item))
      );
      setSaveSuccess('Customer profile updated in Firestore (/users).');
    } catch (err) {
      setSaveError(parseSafeError(err, 'Unable to update customer profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#1E90FF]">
            Directory · /users &amp; /userPreferences
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-white">
            Customer Management
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Inspect registered customer profiles, view synced preferences, and edit permitted contact details.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadCustomers()}
          className="self-start sm:self-center min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A1220] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-4 w-4 text-[#1E90FF] ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh Customers
        </button>
      </div>

      {/* Search & Summary Strip */}
      <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="admin-customer-search" className="sr-only">
            Search customers by name or email
          </label>
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="admin-customer-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customers by name or email..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#050B14] text-white placeholder:text-slate-400 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
          <Users className="h-4 w-4 text-[#1E90FF]" aria-hidden="true" />
          <span>
            {filteredCustomers.length}{' '}
            {filteredCustomers.length === 1 ? 'customer' : 'customers'}
            {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ' registered'}
          </span>
        </div>
      </div>

      {/* Firestore Error State */}
      {error && (
        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-white">Unable to Access Customer Directory</p>
            <p className="mt-1 break-words">{error}</p>
          </div>
        </div>
      )}

      {/* Main Split Layout: List + Detail/Preferences Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Customer List Column */}
        <div className="xl:col-span-7 bg-[#0A1220] border border-white/10 rounded-2xl overflow-hidden shadow-xl shadow-black/25">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-16 rounded-xl bg-white/5 border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Users className="h-9 w-9 text-slate-500 mx-auto" aria-hidden="true" />
              <p className="font-serif text-lg font-bold text-white">
                {customers.length === 0
                  ? 'No Registered Customers Found'
                  : 'No Customers Match Your Search'}
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {customers.length === 0
                  ? 'Customer records appear here once accounts register in /users.'
                  : 'Try adjusting your name or email search filter.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-white/10">
                {paginatedCustomers.map((customer) => {
                  const isSelected = selectedCustomer?.uid === customer.uid;
                  return (
                    <li key={customer.uid}>
                      <button
                        type="button"
                        onClick={() => void loadCustomerDetails(customer)}
                        className={`w-full text-left p-4 sm:px-5 transition-colors flex items-start sm:items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#1E90FF]/15 border-l-4 border-[#1E90FF]'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white truncate">
                              {customer.displayName || 'Unnamed Customer'}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono uppercase border ${
                                customer.emailVerified
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                  : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                              }`}
                            >
                              {customer.emailVerified ? 'Verified' : 'Unverified'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 truncate font-mono">
                            {customer.email}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {customer.preferredCountry}
                            {customer.phone ? ` · ${customer.phone}` : ''}
                          </p>
                        </div>

                        <span className="shrink-0 text-xs font-semibold text-[#1E90FF]">
                          {isSelected ? 'Inspecting' : 'View'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Pagination */}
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
                    {Array.from({ length: totalPages }).map((_, index) => {
                      const pageNum = index + 1;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                            pageNum === safePage
                              ? 'bg-[#1673D6] border-[#1E90FF] text-white'
                              : 'bg-[#0A1220] border-white/15 text-slate-300 hover:border-[#1E90FF]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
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

        {/* Customer Detail, Preferences & Permitted Profile Editor Column */}
        <div className="xl:col-span-5 bg-[#0A1220] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl shadow-black/25">
          {!selectedCustomer ? (
            <div className="py-12 text-center space-y-3">
              <User className="h-9 w-9 text-slate-500 mx-auto" aria-hidden="true" />
              <h2 className="font-serif text-lg font-bold text-white">
                Select a Customer
              </h2>
              <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                Choose a customer from the directory to view their Firestore profile, synced preferences, and permitted editable fields.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#1E90FF]">
                    Customer Profile
                  </p>
                  <h2 className="mt-0.5 font-serif text-xl font-bold text-white truncate">
                    {selectedCustomer.displayName}
                  </h2>
                  <p className="mt-0.5 text-xs font-mono text-slate-400 break-all">
                    UID: {selectedCustomer.uid}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Close customer details"
                  onClick={() => setSelectedCustomer(null)}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#050B14] border border-white/10 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Immutable Identity & Verification Metadata */}
              <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Mail className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                    Email Address
                  </span>
                  <span className="font-mono text-white truncate max-w-[60%]">
                    {selectedCustomer.email}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <MailCheck className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                    Email Verification
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      selectedCustomer.emailVerified ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {selectedCustomer.emailVerified ? 'Verified (Read-Only)' : 'Pending (Read-Only)'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Registered</span>
                  <span className="font-mono text-slate-300">
                    {formatDateValue(selectedCustomer.createdAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Profile Updated</span>
                  <span className="font-mono text-slate-300">
                    {formatDateValue(selectedCustomer.updatedAt)}
                  </span>
                </div>
              </div>

              {/* /userPreferences Readout */}
              <div className="bg-[#050B14] border border-white/10 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                  <span>Stored Preferences (/userPreferences)</span>
                </div>

                {prefsLoading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400 py-1">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E90FF]" aria-hidden="true" />
                    Loading preferences...
                  </div>
                ) : prefsError ? (
                  <p className="text-xs text-rose-300">{prefsError}</p>
                ) : !selectedPrefs ? (
                  <p className="text-xs text-slate-400">
                    No saved preferences document for this customer yet.
                  </p>
                ) : (
                  <dl className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div>
                      <dt className="text-slate-400">Preferred Country</dt>
                      <dd className="text-white font-medium mt-0.5">
                        {selectedPrefs.preferredCountry}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Cookie Consent</dt>
                      <dd className="font-mono text-slate-200 mt-0.5 uppercase">
                        {selectedPrefs.cookieConsent}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Email Notifications</dt>
                      <dd className="text-slate-200 mt-0.5">
                        {selectedPrefs.emailNotifications ? 'Enabled' : 'Disabled'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">WhatsApp Updates</dt>
                      <dd className="text-slate-200 mt-0.5">
                        {selectedPrefs.whatsappUpdates ? 'Enabled' : 'Disabled'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>

              {/* Permitted Profile Fields Form */}
              <form onSubmit={handleSaveProfile} className="space-y-3.5 pt-2 border-t border-white/10">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Update Permitted Profile Fields
                </h3>

                {saveError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
                    <span>{saveError}</span>
                  </div>
                )}

                {saveSuccess && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2 text-xs text-emerald-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="adm-cust-name" className="block text-xs font-medium text-slate-200 mb-1">
                    Display Name
                  </label>
                  <input
                    id="adm-cust-name"
                    type="text"
                    required
                    minLength={1}
                    maxLength={100}
                    value={editName}
                    onChange={(e) => {
                      setEditName(e.target.value);
                      setSaveSuccess(null);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                  />
                </div>

                <div>
                  <label htmlFor="adm-cust-phone" className="block text-xs font-medium text-slate-200 mb-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                      Phone
                    </span>
                  </label>
                  <input
                    id="adm-cust-phone"
                    type="tel"
                    maxLength={30}
                    value={editPhone}
                    onChange={(e) => {
                      setEditPhone(e.target.value);
                      setSaveSuccess(null);
                    }}
                    placeholder="Optional contact number"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#050B14] text-white placeholder:text-slate-500 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                  />
                </div>

                <div>
                  <label htmlFor="adm-cust-country" className="block text-xs font-medium text-slate-200 mb-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#1E90FF]" aria-hidden="true" />
                      Preferred Country
                    </span>
                  </label>
                  <input
                    id="adm-cust-country"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={editCountry}
                    onChange={(e) => {
                      setEditCountry(e.target.value);
                      setSaveSuccess(null);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#050B14] text-white rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] disabled:opacity-60 text-xs font-semibold text-white transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving Profile...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      Save Permitted Changes
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
