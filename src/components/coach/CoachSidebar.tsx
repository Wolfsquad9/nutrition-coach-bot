import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  LayoutDashboard,
  Search,
  SlidersHorizontal,
  Target,
  Utensils,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Client } from '@/types';
import { getClientLabel } from '@/utils/clientHelpers';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface CoachSidebarProps {
  readonly collapsed: boolean;
  readonly activeClientId: string | null;
  readonly clients: Client[];
  readonly attentionCount: number;
  readonly onToggleCollapsed: () => void;
  readonly onClientChange: (clientId: string) => void;
  readonly onOpenAttention: () => void;
}

interface CoachNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly href: string;
  readonly requiresClient?: boolean;
}

export function CoachSidebar({
  collapsed,
  activeClientId,
  clients,
  attentionCount,
  onToggleCollapsed,
  onClientChange,
  onOpenAttention,
}: CoachSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [workAreasOpen, setWorkAreasOpen] = useState(false);
  const clientBase = activeClientId ? `/clients/${activeClientId}` : null;

  const navItems: CoachNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, href: '/overview' },
    { id: 'athletes', label: 'Athletes', icon: Users, href: clientBase ?? '/athletes' },
    { id: 'checkin', label: 'Check-ins', icon: CheckSquare, href: clientBase ? `${clientBase}/checkin` : '/overview', requiresClient: true },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils, href: clientBase ? `${clientBase}/nutrition` : '/overview', requiresClient: true },
    { id: 'training', label: 'Training', icon: Dumbbell, href: clientBase ? `${clientBase}/training` : '/overview', requiresClient: true },
    { id: 'progress', label: 'Progress', icon: Activity, href: clientBase ? `${clientBase}/progress` : '/overview', requiresClient: true },
    { id: 'review', label: 'Review', icon: Target, href: '/review' },
    { id: 'ingredients', label: 'Ingredients', icon: SlidersHorizontal, href: clientBase ? `${clientBase}/ingredients` : '/overview', requiresClient: true },
  ];

  const isActive = (item: CoachNavItem) => {
    if (item.id === 'overview') {
      return location.pathname === '/' || location.pathname === '/overview';
    }
    if (item.id === 'review') {
      return location.pathname === '/review' || location.pathname.endsWith('/review');
    }
    if (item.id === 'athletes') {
      return location.pathname === '/athletes' || Boolean(clientBase && (
        location.pathname === clientBase || location.pathname === `${clientBase}/profile`
      ));
    }
    return Boolean(clientBase && (
      location.pathname === item.href || location.pathname.startsWith(`${item.href}/`)
    ));
  };

  const renderLink = (item: CoachNavItem, compact = false) => {
    const Icon = item.icon;
    const active = isActive(item);
    const disabled = Boolean(item.requiresClient && !activeClientId);
    return (
      <Link
        key={item.id}
        to={item.href}
        aria-label={disabled ? `${item.label}, select an athlete first` : item.label}
        aria-disabled={disabled || undefined}
        aria-current={active ? 'page' : undefined}
        title={compact ? (disabled ? `Select an athlete to open ${item.label}` : item.label) : undefined}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
        className={`flex h-10 items-center rounded-sm text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
          compact ? 'justify-center px-2' : 'gap-3 px-3'
        } ${
          disabled
            ? 'cursor-not-allowed text-muted-foreground/60'
            : active
            ? 'border-l-2 border-primary bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {!compact && <span>{item.label}</span>}
      </Link>
    );
  };

  const mobilePrimaryItems = navItems.filter((item) =>
    ['overview', 'athletes', 'review'].includes(item.id)
  );
  const mobileWorkAreaItems = navItems.filter((item) =>
    ['checkin', 'nutrition', 'training', 'progress', 'ingredients'].includes(item.id)
  );

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-[#090a0c] md:flex ${
          collapsed ? 'w-[72px]' : 'w-[224px]'
        }`}
      >
        <div className="flex h-[68px] shrink-0 items-center border-b border-border px-4">
          <button
            type="button"
            onClick={() => navigate('/overview')}
            aria-label="Go to Command Center"
            className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-primary/50 text-primary">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="text-left">
                <span className="block font-display text-sm font-bold tracking-[0.12em] text-foreground">FITPLAN</span>
                <span className="tactical-label mt-0.5 block">Command</span>
              </span>
            )}
          </button>
        </div>

        <div className="shrink-0 px-3 py-3">
          <Popover open={searchOpen} onOpenChange={setSearchOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={`w-full justify-start ${collapsed ? 'px-2' : ''}`}
                aria-label="Search athletes"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                {!collapsed && <span className="text-muted-foreground">Search athlete</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="right" className="w-[280px] p-0">
              <Command>
                <CommandInput placeholder="Search athletes..." />
                <CommandList>
                  <CommandEmpty>No athletes found.</CommandEmpty>
                  <CommandGroup heading="Athletes">
                    {clients.map((client) => (
                      <CommandItem
                        key={client.id}
                        value={getClientLabel(client)}
                        onSelect={() => {
                          onClientChange(client.id);
                          setSearchOpen(false);
                        }}
                      >
                        {getClientLabel(client)}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-2" aria-label="Coach workspace navigation">
          {navItems.map((item) => renderLink(item, collapsed))}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          <button
            type="button"
            onClick={onOpenAttention}
            aria-label={attentionCount > 0 ? `Open attention, ${attentionCount} review actions` : 'Open attention'}
            className={`flex h-10 w-full items-center rounded-sm text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              collapsed ? 'justify-center' : 'gap-3 px-3'
            }`}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {!collapsed && <span>Attention</span>}
            {!collapsed && attentionCount > 0 && (
              <span className="ml-auto rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                {attentionCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="mt-2 flex h-8 w-full items-center justify-center border-t border-border pt-2 text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-center justify-around border-t border-border bg-[#090a0c]/95 px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Mobile coach navigation"
      >
        {mobilePrimaryItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.id}
              to={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setWorkAreasOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={workAreasOpen}
          aria-label="Open work areas"
          className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          <span>Work areas</span>
        </button>
      </nav>

      <Sheet open={workAreasOpen} onOpenChange={setWorkAreasOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[80vh] overflow-y-auto rounded-t-md border-t border-border pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle>Work areas</SheetTitle>
            <SheetDescription>
              {activeClientId ? 'Choose an area for the selected athlete.' : 'Select an athlete to open a work area.'}
            </SheetDescription>
          </SheetHeader>
          <nav className="mt-5 space-y-1" aria-label="Coach work areas">
            {mobileWorkAreaItems.map((item) => (
              <div key={item.id} onClick={() => setWorkAreasOpen(false)}>
                {renderLink(item)}
              </div>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
