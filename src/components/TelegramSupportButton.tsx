/**
 * Floating Telegram customer support button anchored cleanly above the
 * Research Assistant trigger at the bottom-right corner without overlapping
 * navigation, cart drawer, modals, or other floating elements.
 */
export function TelegramSupportButton() {
  return (
    <div className="fixed bottom-[4.75rem] right-4 z-[35]">
      <a
        href="https://t.me/sinobiotech2"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact Support on Telegram"
        title="Contact Support on Telegram"
        className="group relative inline-flex items-center justify-center h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-[#229ED9] hover:bg-[#2AABEE] text-white border border-white/25 shadow-xl shadow-black/45 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-105 hover:shadow-[0_10px_26px_-6px_rgba(34,158,217,0.65)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E90FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050B14]"
      >
        {/* Subtle desktop hover tooltip */}
        <span
          aria-hidden="true"
          className="hidden sm:inline-flex items-center whitespace-nowrap pointer-events-none absolute right-full mr-3 px-3 py-1.5 rounded-lg bg-[#0A1220] border border-white/15 text-xs font-medium text-slate-100 shadow-lg opacity-0 translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0"
        >
          Telegram Support
        </span>

        {/* Telegram paper-plane icon */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5 sm:h-6 sm:w-6 -translate-x-[1px] transition-transform duration-200 group-hover:translate-x-0 group-hover:-translate-y-0.5"
        >
          <path
            d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z"
            fill="currentColor"
          />
        </svg>
      </a>
    </div>
  );
}
