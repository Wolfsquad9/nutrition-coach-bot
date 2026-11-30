import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import {
  Dumbbell,
  CheckCircle,
  TrendingUp,
  Bell,
  MessageCircle,
  LogOut,
  LayoutDashboard,
} from 'lucide-react';

export default function ClientLayout() {
  const { user, signOut, clientId } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const clientName = user?.user_metadata?.full_name || user?.email || 'Client';

  useEffect(() => {
    if (!clientId) return;

    const fetchUnreadCount = async () => {
      const { count, error } = await supabase
        .from('coach_messages')
        .select('*', { count: 'exact', head: true })
        .eq('client_id', clientId)
        .eq('is_read', false);

      if (!error && count !== null) {
        setUnreadCount(count);
      }
    };

    fetchUnreadCount();

    // Set up realtime subscription for new unread messages
    const channel = supabase
      .channel('unread_messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'coach_messages',
          filter: `client_id=eq.${clientId}`,
        },
        () => {
          fetchUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clientId]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const navItems = [
    {
      to: '/my-plan',
      label: 'Today',
      icon: LayoutDashboard,
    },
    {
      to: '/train',
      label: 'Training',
      icon: Dumbbell,
    },
    {
      to: '/checkin',
      label: 'Check-in',
      icon: CheckCircle,
    },
    {
      to: '/progress',
      label: 'Progress',
      icon: TrendingUp,
    },
    {
      to: '/alerts',
      label: 'Alerts',
      icon: Bell,
    },
    {
      to: '/messages',
      label: 'Messages',
      icon: MessageCircle,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
  ];

  return (
    <div className="min-h-screen bg-background pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center justify-between px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-8 w-1 shrink-0 bg-primary" aria-hidden="true" />
            <div className="min-w-0">
              <span className="block font-display text-sm font-bold tracking-[0.12em] text-foreground">FITPLAN</span>
              <span className="block truncate text-xs text-muted-foreground">{clientName}</span>
            </div>
          </div>
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="gap-2 text-muted-foreground"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="md:pl-56">
        <main className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-7">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-center border-t border-border bg-[#090a0c]/95 px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Athlete navigation"
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.badge !== undefined ? `${item.label}, ${item.badge} unread` : item.label}
                className={`relative flex min-w-0 flex-1 flex-col items-center gap-1 px-0.5 py-2 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <nav
        className="fixed bottom-0 left-0 top-14 z-30 hidden w-56 flex-col border-r border-border bg-[#090a0c] px-3 py-4 md:flex"
        aria-label="Athlete navigation"
      >
        <p className="tactical-label px-3 pb-3">My workspace</p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.badge !== undefined ? `${item.label}, ${item.badge} unread` : item.label}
              className={`mb-1 flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isActive
                  ? 'border-l-2 border-primary bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              }`}
            >
              <span className="relative">
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.badge !== undefined && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
