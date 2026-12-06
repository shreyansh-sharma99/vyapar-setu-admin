import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Users,
  Store,
  Boxes,
  ShoppingCart,
  Receipt,
  BarChart3,
  Settings,
  UserCog,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from 'lucide-react';
import { canAccessPath } from '@/utility/shopPermissions';
import { Button, DropdownMenu } from '@/components/ui';
import BusinessSwitcher from '@/components/business/BusinessSwitcher';

/*
 * Side menu: logo + collapse button, the business switcher, "Create Sales Invoice", then every
 * module with its icon and name. Modules with pages open in place (one at a time; the current
 * module opens by itself). Collapsed (desktop) it is an icon rail and a module's pages open in a
 * fly-out. On phones the full menu slides in as a drawer.
 */

const sections = [
  {
    title: 'General',
    items: [
      { name: 'Dashboard', icon: LayoutDashboard, href: '/' },
      { name: 'Customers', icon: Users, href: '/customers' },
      {
        name: 'Catalog',
        icon: Store,
        submenu: [
          { name: 'Products', href: '/products' },
          { name: 'Services', href: '/services' },
          { name: 'Categories', href: '/categories' },
          { name: 'Subcategories', href: '/subcategories' },
          { name: 'Brands', href: '/brands' },
          { name: 'Manufacturers', href: '/manufacturers' },
          { name: 'Import / Export', href: '/products/import-export' },
          { name: 'Print Barcode Labels', href: '/products/labels' },
        ],
      },
      {
        name: 'Inventory',
        icon: Boxes,
        submenu: [
          { name: 'Stock Overview', href: '/inventory' },
          { name: 'Adjust Stock', href: '/inventory/adjust' },
          { name: 'Damaged Stock', href: '/inventory/damaged' },
          { name: 'Stock Valuation', href: '/inventory/valuation' },
          { name: 'Stock Movement History', href: '/inventory/audit-report' },
        ],
      },
    ],
  },
  {
    title: 'Billing',
    items: [
      {
        name: 'Sales Management',
        icon: Receipt,
        submenu: [
          { name: 'Sales Invoices', href: '/sales/invoices' },
          { name: 'Payment Account', href: '/sales/payment-account' },
          { name: 'Sales Return', href: '/sales/return' },
          { name: 'Follow-ups', href: '/sales/follow-ups' },
          { name: 'Credit Note', href: '/sales/credit-note' },
        ],
      },
      {
        name: 'Purchases',
        icon: ShoppingCart,
        submenu: [
          { name: 'Purchases', href: '/purchase/orders' },
          { name: 'Suppliers', href: '/purchase/suppliers' },
          { name: 'Purchase Returns', href: '/purchase/returns' },
        ],
      },
      {
        name: 'Reports & Analytics',
        icon: BarChart3,
        submenu: [
          { name: 'Sales Register', href: '/reports/sales-register' },
          { name: 'GSTR-1 Summary', href: '/reports/gstr1' },
          { name: 'GSTR-2 (Purchases)', href: '/reports/gstr2' },
          { name: 'GSTR-2B Matching', href: '/reports/gstr2b' },
          { name: 'GSTR-3B Summary', href: '/reports/gstr3b' },
          { name: 'GSTR-9 Annual Summary', href: '/reports/gstr9' },
          { name: 'GST Return Status', href: '/reports/gst-status' },
          { name: 'HSN / SAC Summary', href: '/reports/hsn-summary' },
          { name: 'Accounts Ageing', href: '/reports/ageing' },
          { name: 'Profit', href: '/reports/profit' },
          { name: 'Price Overrides', href: '/reports/price-overrides' },
        ],
      },
    ],
  },
  {
    title: 'Setup',
    items: [
      {
        name: 'Invoice Setting',
        icon: Settings,
        submenu: [
          { name: 'General Invoice Setting', href: '/sales/general-invoice-setting' },
          { name: 'Bill Fields', href: '/sales/bill-fields' },
          { name: 'Invoice Settings', href: '/sales/invoice-setting' },
          { name: 'Invoice Layout', href: '/sales/invoice-layout' },
        ],
      },
      {
        name: 'Master Settings',
        icon: SlidersHorizontal,
        submenu: [
          { name: 'GST Rates', href: '/master/gst-rates' },
          { name: 'Prices & Offers', href: '/master/prices' },
        ],
      },
      {
        name: 'Staff & Roles',
        icon: UserCog,
        submenu: [
          { name: 'Staff', href: '/staff' },
          { name: 'Roles & Permissions', href: '/staff/roles' },
          { name: 'Designations', href: '/staff/designations' },
        ],
      },
    ],
  },
];

// "Create" button: the main action, plus the others in its menu (only what this user may open).
const MAIN_CREATE = { name: 'Create Sales Invoice', href: '/sales/invoices/create' };
const MORE_CREATE = [
  { name: 'Purchase', href: '/purchase/orders/create' },
  { name: 'Payment out', href: '/purchase/payments/create' },
  { name: 'Customer', href: '/customers/create' },
  { name: 'Product', href: '/products/create' },
];

/** Sections filtered to what this user may open (staff see only permitted pages). */
const visibleSections = (user) =>
  sections
    .map((sec) => ({
      ...sec,
      items: sec.items
        .map((m) => (m.submenu ? { ...m, submenu: m.submenu.filter((sub) => canAccessPath(user, sub.href)) } : m))
        .filter((m) => (m.submenu ? m.submenu.length > 0 : canAccessPath(user, m.href))),
    }))
    .filter((sec) => sec.items.length > 0);

const allNavHrefs = [...new Set(sections.flatMap((sec) => sec.items.flatMap((m) => (m.submenu ? m.submenu.map((sub) => sub.href) : [m.href]))))];

export const isNavActive = (href, currentPath) => {
  if (!href || !currentPath) return false;
  if (href === '/') return currentPath === '/';
  if (currentPath === href) return true;
  // Prefix match (e.g. /inventory/adjust for /inventory), unless a longer menu entry matches better.
  if (currentPath.startsWith(href + '/')) {
    return !allNavHrefs.some(
      (other) => other !== href && other.length > href.length && (currentPath === other || currentPath.startsWith(other + '/'))
    );
  }
  return false;
};

const moduleActive = (m, path) => (m.submenu ? m.submenu.some((sub) => isNavActive(sub.href, path)) : isNavActive(m.href, path));

/** The pages of a module: indented under it in the menu, or in the fly-out. */
function PageList({ module, path, onNavigate, flyout = false }) {
  return (
    <ul className={flyout ? 'm-0 flex list-none flex-col gap-px p-0' : 'm-0 ml-[21px] flex list-none flex-col gap-px border-l border-white/10 py-1 pl-2.5'}>
      {module.submenu.map((sub) => {
        const on = isNavActive(sub.href, path);
        return (
          <li key={sub.href}>
            <Link
              to={sub.href}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={[
                'flex items-center gap-2 rounded-control px-2.5 py-[7px] text-[13px] transition-colors',
                on ? 'bg-white/[0.08] font-semibold text-white' : 'text-nav-ink hover:bg-white/[0.05] hover:text-white',
              ].join(' ')}
            >
              <span className={['size-1.5 shrink-0 rounded-full', on ? 'bg-highlight' : 'bg-white/20'].join(' ')} />
              <span className="truncate">{sub.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Sidebar({ sidebarOpen, setSidebarOpen, sidebarCollapsed, setSidebarCollapsed }) {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const { user } = useSelector((state) => state.auth || {});
  const list = useMemo(() => visibleSections(user), [user]);
  const allItems = list.flatMap((sec) => sec.items);
  const current = allItems.find((m) => moduleActive(m, path));

  // Open module (one at a time): the current one, until you open or close another; resets on page change.
  const [open, setOpen] = useState({ path, name: current?.name ?? null });
  if (open.path !== path) setOpen({ path, name: current?.name ?? null });
  const toggle = (name) => setOpen((o) => ({ path, name: o.name === name ? null : name }));

  // Collapsed applies from 1024px; on phones the drawer always shows the full menu.
  const slim = sidebarCollapsed;
  const [fly, setFly] = useState(null);
  const flyMode = () => slim && window.matchMedia('(min-width: 1024px)').matches;
  const flyModule = slim ? allItems.find((m) => m.name === fly && m.submenu) : null;

  const closeMobile = () => setSidebarOpen(false);
  const go = (href) => { closeMobile(); setFly(null); navigate(href); };
  const canCreate = canAccessPath(user, MAIN_CREATE.href);
  const moreCreate = MORE_CREATE.filter((c) => canAccessPath(user, c.href));

  const row = (m) => {
    const Icon = m.icon;
    const on = moduleActive(m, path);
    const isOpen = !!m.submenu && open.name === m.name;
    const cls = [
      'flex h-10 w-full items-center gap-3 rounded-control px-3 text-[13.5px] font-medium outline-none transition-colors',
      'focus-visible:ring-2 focus-visible:ring-white/30',
      slim ? 'lg:justify-center lg:px-0' : '',
      on
        ? 'bg-nav-active text-white shadow-[inset_3px_0_0_var(--ui-accent)]'
        : (isOpen && !slim) || fly === m.name
          ? 'bg-white/[0.05] text-white'
          : 'text-nav-ink hover:bg-white/[0.05] hover:text-white',
    ].join(' ');
    const label = (
      <>
        <Icon className={['size-[18px] shrink-0', on ? 'text-highlight' : ''].join(' ')} aria-hidden="true" />
        <span className={['min-w-0 flex-1 truncate text-left', slim ? 'lg:hidden' : ''].join(' ')}>{m.name}</span>
      </>
    );

    if (!m.submenu) {
      return (
        <li key={m.name}>
          <Link to={m.href} title={slim ? m.name : undefined} aria-current={on ? 'page' : undefined} className={cls} onClick={closeMobile} onMouseEnter={() => setFly(null)}>
            {label}
          </Link>
        </li>
      );
    }
    const Chevron = isOpen ? ChevronDown : ChevronRight;
    return (
      <li key={m.name}>
        {/* eslint-disable-next-line no-restricted-syntax -- menu row on the dark sidebar, opens the module's pages */}
        <button
          type="button"
          title={slim ? m.name : undefined}
          aria-expanded={isOpen}
          className={[cls, 'cursor-pointer'].join(' ')}
          onClick={() => (flyMode() ? setFly(m.name) : toggle(m.name))}
          onMouseEnter={() => flyMode() && setFly(m.name)}
        >
          {label}
          <Chevron className={['size-4 shrink-0 opacity-60', slim ? 'lg:hidden' : ''].join(' ')} aria-hidden="true" />
        </button>
        {isOpen && (
          <div className={slim ? 'lg:hidden' : ''}>
            <PageList module={m} path={path} onNavigate={closeMobile} />
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={closeMobile} />}

      <aside
        onMouseLeave={() => setFly(null)}
        className={[
          'fixed left-0 top-0 z-50 flex h-screen w-[256px] shrink-0 transition-[transform,width] duration-200 print:hidden lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          slim ? 'lg:w-[72px]' : 'lg:w-[256px]',
        ].join(' ')}
      >
        <div className="relative z-20 flex h-full w-full flex-col bg-nav text-nav-ink">
          {/* ── Logo + collapse ── */}
          <div className={['flex h-14 shrink-0 items-center gap-2 px-4', slim ? 'lg:flex-col lg:justify-center lg:gap-1 lg:px-0 lg:h-[88px]' : ''].join(' ')}>
            <Link to="/" aria-label="ecnbiz home" onClick={closeMobile} className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-highlight text-[17px] font-bold leading-none text-white">e</span>
              <span className={['text-[19px] font-bold tracking-tight text-white', slim ? 'lg:hidden' : ''].join(' ')}>
                ecn<span className="text-highlight">biz</span>
              </span>
            </Link>
            <span className={['flex-1', slim ? 'lg:hidden' : ''].join(' ')} />
            {/* eslint-disable-next-line no-restricted-syntax -- collapse button on the dark sidebar (desktop) */}
            <button
              type="button"
              onClick={() => { setFly(null); setSidebarCollapsed?.(!sidebarCollapsed); }}
              aria-label={slim ? 'Expand menu' : 'Collapse menu'}
              title={slim ? 'Expand menu' : 'Collapse menu'}
              className="hidden size-8 cursor-pointer place-items-center rounded-control text-nav-ink transition-colors hover:bg-white/[0.08] hover:text-white lg:grid"
            >
              {slim ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            </button>
            {/* eslint-disable-next-line no-restricted-syntax -- close button of the phone drawer */}
            <button type="button" onClick={closeMobile} aria-label="Close menu" className="grid size-8 cursor-pointer place-items-center rounded-control text-nav-ink hover:bg-white/[0.08] hover:text-white lg:hidden">
              <X className="size-5" />
            </button>
          </div>

          {/* ── Business + create ── */}
          <div className={['flex shrink-0 flex-col gap-2 px-3 pb-3', slim ? 'lg:items-center lg:px-2' : ''].join(' ')}>
            {/* the switcher's menu anchor is inline; stretch it to the menu width */}
            <div className={['w-full [&>span]:flex [&>span]:w-full', slim ? 'lg:w-auto lg:[&>span]:w-auto' : ''].join(' ')}>
              <BusinessSwitcher variant="sidebar" collapsed={slim} />
            </div>
            {canCreate && (
              <div className={['flex w-full', slim ? 'lg:w-auto' : ''].join(' ')}>
                <Button
                  variant="accent"
                  size="sm"
                  title={slim ? MAIN_CREATE.name : undefined}
                  aria-label={MAIN_CREATE.name}
                  className={[
                    'h-9 flex-1 justify-start gap-2 px-3 shadow-none',
                    moreCreate.length ? 'rounded-r-none' : '',
                    slim ? 'lg:size-9 lg:flex-none lg:justify-center lg:rounded-control lg:p-0' : '',
                  ].join(' ')}
                  onClick={() => go(MAIN_CREATE.href)}
                >
                  <Plus className="size-4" />
                  <span className={slim ? 'lg:hidden' : ''}>{MAIN_CREATE.name}</span>
                </Button>
                {moreCreate.length > 0 && (
                  <span className={['flex', slim ? 'lg:hidden' : ''].join(' ')}>
                    <DropdownMenu
                      align="end"
                      items={moreCreate.map((c) => ({ key: c.href, label: `New ${c.name.toLowerCase()}`, icon: Plus, onClick: () => go(c.href) }))}
                      trigger={(
                        <Button variant="accent" size="sm" aria-label="More to create" className="h-9 rounded-l-none border-l border-white/25 px-2 shadow-none">
                          <ChevronDown className="size-4" />
                        </Button>
                      )}
                    />
                  </span>
                )}
              </div>
            )}
          </div>

          {/* ── Menu ── */}
          <nav aria-label="Main menu" className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-t border-white/[0.08] px-3 pb-4 pt-3">
            {list.map((sec) => (
              <div key={sec.title}>
                <p className={['m-0 mb-1 px-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-white/35', slim ? 'lg:hidden' : ''].join(' ')}>{sec.title}</p>
                {slim && <hr className="mx-auto mb-1.5 hidden w-6 border-white/10 lg:block" />}
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{sec.items.map(row)}</ul>
              </div>
            ))}
          </nav>
        </div>

        {/* ── Fly-out (collapsed, desktop) ── */}
        {flyModule && (
          <div className="absolute left-[72px] top-0 z-10 hidden h-full w-[232px] flex-col border-l border-white/[0.06] bg-nav shadow-[12px_0_28px_rgba(0,0,0,0.25)] lg:flex">
            <div className="flex h-14 shrink-0 items-center px-4 text-[14px] font-bold text-white">{flyModule.name}</div>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
              <PageList module={flyModule} path={path} onNavigate={() => setFly(null)} flyout />
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
