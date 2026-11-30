import { useState } from 'react';
import {
  ArrowLeft,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_OWNER_EMAIL } from '../../services/firestoreService';
import { AdminCustomersPanel } from './AdminCustomersPanel';
import { AdminOverviewPanel } from './AdminOverviewPanel';
import { AdminSettingsPanel } from './AdminSettingsPanel';
import { AdminSupportPanel } from './AdminSupportPanel';

interface AdminDashboardProps {
  brandName: string;
  onExitAdmin: () => void;
  onOpenLogin: () => void;
}

type AdminSection = 'overview' | 'settings' | 'customers' | 'support';

/**
 * Protected /admin dashboard shell for SINO_PETTS (Stage A).
 * Restricts UI rendering to verified administrator embenohp@gmail.com while
 * delegating all data and settings authorization enforcement to firestore.rules.
 */
export function AdminDashboard({
  brandName,
  onExitAdmin,
  onOpenLogin,
}: AdminDashboardProps) {
  const { user, authReady, isAdmin, logout, isBusy } = useAuth();
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // 1. Wait until Firebase Auth state has resolved before deciding route access
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050B14] text-slate-200 flex items-center justify-center p-6">
        <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <Loader2 className="h-8 w-8 text-[#1E90FF] animate-spin mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-2xl font-bold text-white">
            Verifying Administrator Session
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Checking Firebase Authentication state before unlocking /admin...
          </p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated users must authenticate first (redirected to login modal)
  if (!user) {
    return (
      <div className="min-h-screen bg-[#050B14] text-slate-200 flex items-center justify-center p-6">
        <div className="bg-[#0A1220] border border-white/10 rounded-2xl p-7 sm:p-8 max-w-md w-full space-y-5 shadow-2xl">
          <div className="h-12 w-12 rounded-xl bg-[#1E90FF]/10 border border-[#1E90FF]/25 flex items-center justify-center">
            <Lock className="h-6 w-6 text-[#1E90FF]" aria-hidden="true" />
          </div>

          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#1E90FF]">
              Protected Route · /admin
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-white">
              Administrator Sign-In Required
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              Sign in with the verified administrator account to access the {brandName}{' '}
              administration dashboard.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenLogin}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] text-xs font-semibold text-white transition-colors"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign In to Admin
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050B14] border border-white/15 hover:border-white/30 text-xs font-semibold text-slate-200 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Ordinary customers or unverified emails are strictly denied
  if (!isAdmin) {
    const isAdminEmailUnverified = user.email === ADMIN_OWNER_EMAIL && !user.emailVerified;

    return (
      <div className="min-h-screen bg-[#050B14] text-slate-200 flex items-center justify-center p-6">
        <div className="bg-[#0A1220] border border-rose-500/30 rounded-2xl p-7 sm:p-8 max-w-lg w-full space-y-5 shadow-2xl">
          <div className="h-12 w-12 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6 text-rose-400" aria-hidden="true" />
          </div>

          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-rose-400">
              403 · Access Denied
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold text-white">
              Administrator Authorization Required
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isAdminEmailUnverified ? (
                <>
                  Your email address (<span className="font-mono text-white">{user.email}</span>) is
                  not yet verified. Verify your email address and refresh your session before
                  accessing administrative tools.
                </>
              ) : (
                <>
                  Signed in as <span className="font-mono text-white">{user.email}</span>. Ordinary
                  customer accounts do not have permission to access <span className="font-mono">/admin</span> or
                  modify storefront settings.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={onExitAdmin}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] text-xs font-semibold text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Return to Storefront
            </button>

            {isAdminEmailUnverified && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050B14] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 transition-colors"
              >
                Open Account Verification
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void logout()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050B14] border border-white/15 hover:border-rose-500/40 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Verified Administrator Console
  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'settings', label: 'Website Settings', icon: Settings },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'support', label: 'Support Messages', icon: MessageSquare },
  ];

  const handleSelectSection = (section: AdminSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#050B14] text-slate-200 flex flex-col lg:flex-row">
      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#0A1220] border-b border-white/10 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-serif text-lg font-bold text-white truncate">{brandName}</p>
          <p className="text-[11px] font-mono text-[#1E90FF]">Admin Console</p>
        </div>

        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? 'Close admin navigation' : 'Open admin navigation'}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#050B14] border border-white/15 text-slate-200 hover:text-white"
        >
          {mobileNavOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </header>

      {/* Mobile Collapsible Navigation */}
      {mobileNavOpen && (
        <div className="lg:hidden bg-[#0A1220] border-b border-white/10 px-4 py-4 space-y-3">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono pb-2 border-b border-white/10">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{user.email}</span>
          </div>

          <nav aria-label="Mobile Admin Navigation" className="grid grid-cols-1 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectSection(item.id)}
                  className={`min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#1673D6] text-white'
                      : 'bg-[#050B14] text-slate-300 border border-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onExitAdmin}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#050B14] border border-white/15 text-xs font-semibold text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Storefront
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void logout()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#050B14] border border-white/15 text-xs font-semibold text-slate-300"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 shrink-0 bg-[#0A1220] border-r border-white/10 p-6 justify-between">
        <div className="space-y-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-[#1E90FF]">
              SINO_PETTS · /admin
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-white truncate">{brandName}</h2>
            <div className="mt-3 px-3 py-2 rounded-xl bg-[#050B14] border border-emerald-500/25 flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-mono truncate">{user.email}</span>
            </div>
          </div>

          <nav aria-label="Admin Navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectSection(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#1673D6] text-white shadow-lg shadow-[#1E90FF]/20'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-6 border-t border-white/10">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050B14] border border-white/15 hover:border-[#1E90FF] text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Storefront
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void logout()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-transparent border border-white/10 hover:border-rose-500/40 text-xs font-semibold text-slate-400 hover:text-rose-200 transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <main id="admin-main" className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto">
        {activeSection === 'overview' && (
          <AdminOverviewPanel onOpenSettings={() => handleSelectSection('settings')} />
        )}
        {activeSection === 'settings' && <AdminSettingsPanel />}
        {activeSection === 'customers' && <AdminCustomersPanel />}
        {activeSection === 'support' && <AdminSupportPanel />}
      </main>
    </div>
  );
}
