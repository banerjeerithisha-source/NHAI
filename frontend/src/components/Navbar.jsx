import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, Play, ShieldCheck, Sun, X } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'hero', label: 'Overview' },
  { id: 'layers', label: 'Architecture' },
  { id: 'chainage', label: 'Corridor Span' },
  { id: 'workbench', label: 'Workbench' },
  { id: 'export', label: 'Export' },
];

export default function Navbar({ activeSection, onRunAudit, isAuditing, theme, onToggleTheme }) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (y > 140 && y > lastY.current + 6 && !mobileOpen) {
        setHidden(true);
      } else if (y < lastY.current - 6 || y <= 80) {
        setHidden(false);
      }
      lastY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [mobileOpen]);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-500 ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      } ${
        scrolled || mobileOpen
          ? 'bg-[#080d14]/95 backdrop-blur-md border-b border-[#94a3b8]/15 shadow-lg'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="h-[72px] px-4 md:px-10 flex items-center justify-between gap-2">
        {/* Brand */}
        <a href="#hero" className="flex items-center gap-2.5 sm:gap-3 group min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center text-[#080d14] shadow-md shrink-0 group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold text-[#f1f5f9] leading-none truncate">
              NHAI DPR ENGINE
            </div>
            <div className="hidden sm:block font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#06b6d4] mt-0.5">
              NH-753B · HACKATHON 8.0
            </div>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`font-mono-tech text-xs px-3.5 py-2 rounded-lg transition-all duration-300 ${
                  active
                    ? 'bg-[#162130] text-[#f59e0b] font-semibold border border-[#f59e0b]/30'
                    : 'text-[#94a3b8] hover:text-[#f1f5f9] hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle light/dark mode"
            className="w-9 h-9 rounded-lg border border-[#94a3b8]/25 bg-[#0f1722] flex items-center justify-center text-[#f1f5f9] hover:border-[#f59e0b] transition-colors cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4 text-[#f59e0b]" />
            )}
          </button>

          <button
            onClick={onRunAudit}
            disabled={isAuditing}
            className="btn-amber text-xs py-2.5 px-3 sm:px-4"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">{isAuditing ? 'Auditing...' : 'Run Audit'}</span>
            <span className="sm:hidden">{isAuditing ? '...' : 'Audit'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden w-9 h-9 rounded-lg border border-[#94a3b8]/25 bg-[#0f1722] flex items-center justify-center text-[#f1f5f9] cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav className="lg:hidden px-4 pb-4 pt-2 border-t border-[#94a3b8]/15 flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={() => setMobileOpen(false)}
                className={`font-mono-tech text-xs px-3.5 py-2.5 rounded-lg transition-colors ${
                  active
                    ? 'bg-[#162130] text-[#f59e0b] font-semibold border border-[#f59e0b]/30'
                    : 'text-[#94a3b8] hover:text-[#f1f5f9]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
}
