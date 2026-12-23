import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronRight,
  Home,
  LineChart,
  Menu,
  Search,
  Sparkles,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import mountains from "@/assets/doji-mountains.jpg";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useAuth, accountName, accountInitial } from "@/lib/auth";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

const navigation = [
  { label: "Home", to: "/", icon: Home },
  { label: "Daily Brief", to: "/daily-brief", icon: BookOpen },
  { label: "Market Intelligence", to: "/market-intelligence", icon: LineChart },
  { label: "Deep Research", to: "/deep-research", icon: Search },
  { label: "Brain", to: "/brain", icon: Brain },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-blue">
        <Sparkles className="size-5" strokeWidth={2.4} />
      </div>
      <div>
        <p className="font-display text-xl font-bold leading-none text-foreground">DOJI</p>
        <p className="mt-1 text-[11px] font-medium text-muted-foreground">AI Intelligence App</p>
      </div>
    </div>
  );
}

function Navigation({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <nav aria-label="Primary navigation" className="mt-10 space-y-1.5">
      {navigation.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-blue"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-[18px]" strokeWidth={active ? 2.2 : 1.8} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function BottomNavigation() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="grid grid-cols-5">
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-[9px] font-semibold leading-tight transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-blue"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function AccountChip() {
  const { user } = useAuth();
  return (
    <AccountMenu>
    <button type="button" aria-label="Sidebar account menu" className="flex w-full items-center gap-3 border-t border-border pt-5 text-left">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-primary text-sm font-bold text-primary-foreground shadow-sm">
        {accountInitial(user)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-foreground">{accountName(user)}</p>
        <p className="text-xs text-muted-foreground">Free Plan</p>
      </div>
      <ChevronRight className="size-4 text-muted-foreground" />
    </button>
    </AccountMenu>
  );
}

function AccountMenu({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {user ? <>
        <div className="max-w-64 break-all px-2 py-1.5 text-xs text-muted-foreground">{user.email}</div>
        <DropdownMenuItem onSelect={() => { void signOut().catch(() => toast.error("Could not sign out. Please try again.")); }}>Sign out</DropdownMenuItem>
      </> : <DropdownMenuItem asChild><Link to="/auth">Sign in</Link></DropdownMenuItem>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function SidebarContent({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  return (
    <div className="flex h-full flex-col">
      <Brand />
      <Navigation onNavigate={onNavigate} />
      <div className="mt-auto space-y-5">
        <div className="relative isolate min-h-40 overflow-hidden rounded-lg border border-border bg-accent px-4 py-5">
          <p className="relative z-10 max-w-36 text-sm font-bold leading-5 text-foreground">
            Better Information. Smarter Decisions.
          </p>
          <img
            src={mountains}
            alt="Soft blue mountain landscape"
            loading="lazy"
            width={1536}
            height={768}
            className="absolute inset-x-0 bottom-0 h-24 w-full object-cover object-right opacity-90 mix-blend-multiply"
          />
        </div>
        <AccountChip />
      </div>
    </div>
  );
}

function TopBar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" className="shrink-0 lg:hidden" aria-label="Open navigation">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[290px] border-border p-5 sm:max-w-[290px]">
          <SheetTitle className="sr-only">DOJI navigation</SheetTitle>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="relative mx-auto w-full max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          aria-label="Ask anything"
          placeholder="Ask anything..."
          className="h-11 w-full rounded-lg border border-border bg-surface pl-11 pr-4 text-sm text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-glow sm:pr-20"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-background px-2 py-1 text-[10px] font-semibold text-muted-foreground sm:block">
          Ctrl+K
        </span>
      </div>

      <Button variant="ghost" size="icon" className="relative shrink-0" aria-label="Notifications">
        <Bell />
        <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />
      </Button>
      <AccountMenu><button type="button" aria-label="Top account menu" className="hidden items-center gap-2 border-l border-border pl-4 sm:flex">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {accountInitial(user)}
        </div>
        <span className="text-sm font-bold text-foreground">{accountName(user)}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button></AccountMenu>
    </header>
  );
}

export function DojiShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] border-r border-border bg-background p-5 lg:block">
        <SidebarContent />
      </aside>
      <div className="lg:pl-[258px]">
        <TopBar />
        <main className="pb-[calc(4rem+1px+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      </div>
      <BottomNavigation />
    </div>
  );
}