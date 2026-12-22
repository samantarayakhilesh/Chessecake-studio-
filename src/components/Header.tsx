import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type AppTab = 'storefront' | 'inventory';

interface HeaderProps {
  cartCount: number;
  activeTab: AppTab;
  isStaff: boolean;
  outOrLowCount: number;
  onSelectTab: (tab: AppTab, hash?: string) => void;
  onOpenCart: () => void;
}

const STOREFRONT_LINKS = [
  { href: '#specials', label: 'Daily Specials' },
  { href: '#menu', label: 'Full Menu' },
  { href: '#craft', label: 'Our Craft' },
  { href: '#visit', label: 'Visit' },
];

export function Header({
  cartCount,
  activeTab,
  isStaff,
  outOrLowCount,
  onSelectTab,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleNavClick(e: React.MouseEvent<HTMLAnchorElement>, hash: string) {
    e.preventDefault();
    setMobileOpen(false);
    onSelectTab('storefront', hash);
  }

  return (
    <header className="sticky top-0 z-40 h-[68px] bg-[var(--color-canvas)]/92 backdrop-blur-md border-b border-[var(--color-line)]">
      <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-10 flex items-center justify-between gap-6">
        {/* Zone 1: Single text wordmark */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setMobileOpen(false);
            onSelectTab('storefront');
          }}
          className="font-display text-[21px] sm:text-[24px] font-medium tracking-[-0.02em] text-[var(--color-ink)] whitespace-nowrap shrink-0"
        >
          The Cheesecake Studio
        </a>

        {/* Zone 2: Concise single-line nav links (Inventory strictly for staff) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[13px] font-medium tracking-[0.01em] text-[var(--color-ink-muted)]"
        >
          {STOREFRONT_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className="nav-link-underline whitespace-nowrap shrink-0 hover:text-[var(--color-ink)] transition-colors duration-200"
            >
              {link.label}
            </a>
          ))}
          {isStaff && (
            <button
              type="button"
              onClick={() => onSelectTab('inventory')}
              aria-current={activeTab === 'inventory' ? 'page' : undefined}
              className={`nav-link-underline whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer tabular-nums ${
                activeTab === 'inventory'
                  ? 'text-[var(--color-ink)] font-semibold'
                  : 'hover:text-[var(--color-ink)]'
              }`}
            >
              Inventory
              {outOrLowCount > 0 ? ` (${outOrLowCount})` : ''}
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-[13px] font-medium tracking-[0.01em] text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            aria-label={`Open order bag with ${cartCount} items`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[var(--color-ink)] hover:bg-[var(--color-surface)] rounded-[3px] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="w-5 h-5" strokeWidth={1.6} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.6} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-[var(--color-canvas)] border-b border-[var(--color-line)] px-5 py-2 flex flex-col"
        >
          {STOREFRONT_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className={`py-3.5 font-display text-lg font-normal text-[var(--color-ink)] ${
                isStaff ? 'border-b border-[var(--color-line)]' : 'border-b last:border-b-0 border-[var(--color-line)]'
              }`}
            >
              {link.label}
            </a>
          ))}
          {isStaff && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSelectTab('inventory');
              }}
              className="py-3.5 text-left font-display text-lg font-normal text-[var(--color-ink)] flex items-center justify-between cursor-pointer"
            >
              <span>Inventory</span>
              {outOrLowCount > 0 && (
                <span className="font-sans text-xs text-[var(--color-wheat)] tabular-nums">
                  {outOrLowCount} low / out
                </span>
              )}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
