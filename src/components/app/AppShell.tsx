import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LogOut, Menu, Moon, ScanSearch, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { MODEL_META } from "@/lib/ml/models-meta";
import { useActiveModel, useTheme } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3 px-2">
      <span className="grid size-10 place-items-center rounded-xl bg-brand shadow-brand">
        <ShieldCheck className="size-5 text-primary-foreground" />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-lg font-bold tracking-tight">SpamGuard AI</span>
        <span className="block text-[11px] text-muted-foreground">Detect fake reviews</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = item.to === "/" ? path === "/" : path.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand" />}
            <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const [model] = useActiveModel();
  const [email, setEmail] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: {}, replace: true });
  };
  return (
    <div className="flex h-full flex-col gap-8 p-4">
      <Brand />
      <div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Workspace</p>
        <NavLinks onNavigate={onNavigate} />
      </div>
      <div className="mt-auto rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Active model</p>
        <p className="mt-1 font-display text-sm font-semibold">{MODEL_META[model].name}</p>
        <Link to="/models" onClick={onNavigate} className="mt-2 inline-block text-xs font-medium text-primary hover:underline">
          Change model →
        </Link>
      </div>
      <div className="flex items-center gap-2 border-t border-sidebar-border pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-muted-foreground">Signed in as</p>
          <p className="truncate text-sm font-medium">{email ?? "…"}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Sign out" onClick={signOut}>
          <LogOut className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const [model] = useActiveModel();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const current = NAV.find((n) => (n.to === "/" ? path === "/" : path.startsWith(n.to)));

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar/90 backdrop-blur lg:block">
        <SidebarBody />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border/70 bg-background/75 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
            <div className="min-w-0">
              <p className="hidden text-xs text-muted-foreground sm:block">SpamGuard AI</p>
              <p className="truncate font-display text-sm font-semibold sm:text-base">{current?.label ?? "SpamGuard AI"}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1.5 text-xs text-muted-foreground md:inline-flex">
                <span className="size-1.5 rounded-full bg-genuine" />
                {MODEL_META[model].short}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </Button>
              <Button asChild variant="brand" size="sm" className="hidden sm:inline-flex">
                <Link to="/analyze">
                  <ScanSearch /> Analyse review
                </Link>
              </Button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
