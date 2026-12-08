'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Package2,
  Users,
  X,
} from 'lucide-react';

const navItems = [
  {
    label: 'Dashboard',
    href: '/admin',
    icon: LayoutDashboard,
    exact: true,
  },
  {
    label: 'Orders',
    href: '/admin/orders',
    icon: ClipboardList,
    exact: false,
  },
  {
    label: 'Products',
    href: '/admin/products',
    icon: Package,
    exact: false,
  },
  {
    label: 'Retailers',
    href: '/admin/retailers',
    icon: Users,
    exact: false,
  },
];

function getPageTitle(pathname: string): string {
  const match = navItems.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  );
  return match ? match.label : 'Admin';
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    localStorage.removeItem('admin_token');
    router.push('/admin/login');
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      {/* ── Brand Logo ─────────────────────────────────────────────────── */}
      <div className="p-6 border-b border-slate-800/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Package2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-white text-sm leading-tight">VoiceB2B</p>
            <p className="text-[11px] text-slate-500 font-medium tracking-wide uppercase">
              Admin Portal
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* ── Navigation ─────────────────────────────────────────────────── */}
      <nav className="flex-1 p-4 space-y-1">
        <p className="text-[10px] font-semibold text-slate-600 uppercase tracking-widest px-3 mb-3">
          Management
        </p>
        {navItems.map(({ label, href, icon: Icon, exact }) => {
          const isActive = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`group flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-lg text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 flex-shrink-0 transition-colors ${
                  isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              />
              {label}
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* ── Footer — Logout ─────────────────────────────────────────────── */}
      <div className="p-4 border-t border-slate-800/60">
        <button
          id="admin-logout-btn"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-lg text-sm font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all duration-150 group"
        >
          <LogOut className="w-4 h-4 text-slate-500 group-hover:text-red-400 transition-colors" />
          Log out
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile slim top bar (below md) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-[#0d1426] border-b border-slate-800/60">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-white text-sm">VoiceB2B</span>
            <span className="text-slate-600 text-sm">/</span>
            <span className="text-sm font-medium text-slate-300 truncate">
              {getPageTitle(pathname)}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile slide-in drawer + dark backdrop */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full flex flex-col bg-[#0d1426] border-r border-slate-800/60 shadow-2xl">
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Desktop fixed sidebar (md and wider) */}
      <aside className="hidden md:flex w-64 min-h-screen flex-col bg-[#0d1426] border-r border-slate-800/60 flex-shrink-0">
        {renderSidebarContent()}
      </aside>
    </>
  );
}
