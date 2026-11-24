import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarDays, ClipboardList, LogOut, Menu, X, Stethoscope, Settings, ConciergeBell,
  BarChart3, ScanLine, Archive, ShieldCheck, Building2, History, Inbox, UserCircle, ChevronsUpDown, UserCog,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { normalizeRole, canAccessUser, roleLabel, useRolePermissions } from '@/lib/roles';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

// Sidebar sections per role. Within a section, each item still needs page access (canAccessUser).
const navGroups = [
  {
    title: 'Reception',
    roles: ['super_admin', 'admin', 'reception', 'accounts'],
    items: [
      { to: '/patients', label: 'Registration', icon: Users },
      { to: '/scheduling', label: 'Scheduling', icon: CalendarDays },
      { to: '/import-chart', label: 'Scan Chart', icon: ScanLine },
      { to: '/archived-records', label: 'Archived Records', icon: Archive },
      { to: '/appointments', search: 'src=frontdesk', label: 'Daily List', icon: ClipboardList },
      { to: '/reception', label: 'Front Desk', icon: ConciergeBell },
    ],
  },
  {
    // The doctor's Daily List is the clinical worklist (it opens the EMR).
    title: 'Doctor',
    roles: ['doctor'],
    items: [
      { to: '/appointments', label: 'Daily List', icon: ClipboardList },
      { to: '/patients', label: 'Registration', icon: Users },
      { to: '/scheduling', label: 'Scheduling', icon: CalendarDays },
      { to: '/archived-records', label: 'Archived Records', icon: Archive },
    ],
  },
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Administration',
    roles: ['super_admin', 'admin'],
    items: [
      { to: '/setup', label: 'SetUp', icon: Settings },
      { to: '/user-permissions', label: 'User Permissions', icon: ShieldCheck },
      { to: '/messages', label: 'Website Messages', icon: Inbox },
    ],
  },
  {
    title: 'System',
    roles: ['super_admin'],
    items: [
      { to: '/facilities', label: 'Facilities', icon: Building2 },
      { to: '/roles', label: 'Roles', icon: UserCog },
      { to: '/audit-log', label: 'Audit Log', icon: History },
    ],
  },
];

const SIDEBAR_BG = 'linear-gradient(to bottom, #f0fdf9 0%, #e8faf0 55%, #ffffff 68%, #fff7ed 80%, #ffedd5 100%)';

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { user, logout, activeFacilityId, switchFacility } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useRolePermissions();
  const role = normalizeRole(user?.effectiveRole || user?.role);
  const isSuper = role === 'super_admin';
  const facilities = Array.isArray(user?.facilities) ? user.facilities : [];

  const visibleGroups = navGroups
    .filter((group) => !group.roles || group.roles.includes(role))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessUser(user, item.to)),
    }))
    .filter((group) => group.items.length > 0);

  const displayName = user?.full_name || user?.username || user?.email || 'User';
  const facilityName = user?.facility_name || (isSuper ? 'No facility selected' : '');
  const activeFacilityName = isSuper ? facilities.find((f) => f.id === activeFacilityId)?.name : facilityName;

  // close the drawer on navigation; Escape closes it; lock page scroll while it is open
  useEffect(() => { setOpen(false); }, [location.pathname, location.search]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);

  const userMenuItems = (
    <>
      <DropdownMenuLabel className="font-normal">
        <p className="truncate text-sm font-medium">{displayName}</p>
        <p className="truncate text-xs text-muted-foreground">{roleLabel(user)}{user?.email ? ` · ${user.email}` : ''}</p>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => { setOpen(false); navigate('/account'); }}>
        <UserCircle className="mr-2 h-4 w-4" aria-hidden="true" /> My account
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => logout()} className="text-orange-800 focus:text-orange-900">
        <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Log out
      </DropdownMenuItem>
    </>
  );

  // A render function (not a nested component) so the sidebar is not remounted on every render.
  const renderSidebar = ({ inDrawer = false } = {}) => (
    <div className="flex h-full flex-col text-slate-700" style={{ background: SIDEBAR_BG }}>
      <div className="border-b border-emerald-100/60 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-700 text-white">
            <Stethoscope className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-lg font-semibold text-teal-900">Health Synapsis</p>
            <p className="truncate text-[11px] uppercase tracking-[0.18em] text-teal-600/80">EMR Portal</p>
          </div>
          {inDrawer && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-emerald-100/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        {isSuper ? (
          <div className="mt-4">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-600/70">Facility</p>
            {facilities.length ? (
              <Select value={activeFacilityId || undefined} onValueChange={switchFacility}>
                <SelectTrigger className="h-10 bg-white/80 text-sm" aria-label="Switch facility">
                  <SelectValue placeholder="Choose a facility" />
                </SelectTrigger>
                <SelectContent>
                  {facilities.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-xs text-slate-500">No facilities yet — add one under Facilities.</p>
            )}
          </div>
        ) : facilityName ? (
          <p className="mt-3 truncate text-sm font-medium text-teal-800" title={facilityName}>{facilityName}</p>
        ) : null}
      </div>

      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-5" aria-label="Main">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-600/70">
              {group.title}
            </p>
            <div className="ml-2.5 space-y-0.5 border-l border-emerald-200/80 pl-2">
              {group.items.map((item) => (
                <NavLink
                  key={`${group.title}-${item.to}`}
                  to={item.search ? `${item.to}?${item.search}` : item.to}
                  end={item.end}
                  className={({ isActive }) => cn(
                    'flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
                    isActive ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:bg-emerald-100/70 hover:text-teal-800'
                  )}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-emerald-100/60 px-3 py-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-emerald-100/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-700 text-xs font-semibold text-white">
                {initials(displayName)}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium text-slate-800">{displayName}</span>
                <span className="block truncate text-[11px] uppercase tracking-[0.12em] text-teal-600/80">{roleLabel(user)}</span>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-60">
            {userMenuItems}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-r border-emerald-100/70 lg:block">
        {renderSidebar()}
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* phone / tablet top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur sm:px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 px-1 leading-tight">
            <p className="truncate font-display text-[15px] font-semibold text-foreground">{activeFacilityName || 'Health Synapsis'}</p>
            <p className="truncate text-[11px] uppercase tracking-[0.14em] text-muted-foreground">EMR Portal</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-700 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                aria-label="Account menu"
              >
                {initials(displayName)}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {userMenuItems}
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-w-0 flex-1 overflow-x-clip bg-emerald-50/40">
          <Outlet />
        </main>
      </div>

      {/* phone / tablet drawer */}
      <div
        className={cn('fixed inset-0 z-50 lg:hidden', open ? 'pointer-events-auto' : 'pointer-events-none')}
        aria-hidden={!open}
      >
        <div
          className={cn('absolute inset-0 bg-black/40 transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')}
          onClick={() => setOpen(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
          className={cn(
            'absolute inset-y-0 left-0 w-[85vw] max-w-[300px] shadow-xl transition-transform duration-200 ease-out',
            open ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {open && renderSidebar({ inDrawer: true })}
        </div>
      </div>
    </div>
  );
}
