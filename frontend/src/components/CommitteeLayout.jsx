import {
  FileSearch,
  GitCompareArrows,
  HeartHandshake,
  Home,
  LogOut,
  MapPin,
  ShieldCheck,
  Siren,
} from "lucide-react";
import { useContext } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import NotificationBell from "@/components/NotificationBell";
import {
  CommitteeEventContext,
  CommitteeEventProvider,
} from "@/context/CommitteeEventContext";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const navItems = [
  ["/committee/dashboard", "Overview", Home],
  ["/committee/reports", "Reports", FileSearch],
  ["/committee/match-center", "Match center", GitCompareArrows],
  ["/committee/matches", "Matched cases", ShieldCheck],
  ["/committee/sos", "SOS center", Siren],
  ["/committee/map", "Map", MapPin],
];

function CommitteeLayout({ title, description, actions, children }) {
  const eventContext = useContext(CommitteeEventContext);
  if (!eventContext) {
    return (
      <CommitteeEventProvider>
        <CommitteeLayoutContent
          title={title}
          description={description}
          actions={actions}
        >
          {children}
        </CommitteeLayoutContent>
      </CommitteeEventProvider>
    );
  }

  return (
    <CommitteeLayoutContent
      title={title}
      description={description}
      actions={actions}
    >
      {children}
    </CommitteeLayoutContent>
  );
}

function CommitteeLayoutContent({ title, description, actions, children }) {
  const { logout } = useAuth();
  const {
    committeeEvents,
    committeeEventId,
    setCommitteeEventId,
    loading: eventsLoading,
    error: eventsError,
  } = useContext(CommitteeEventContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <main className="w-full min-h-screen bg-[#f7f8fa]">
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="flex h-16 w-full items-center gap-1 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            to="/committee/dashboard"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-slate-950 text-white">
              <HeartHandshake className="size-4" />
            </span>
            <span className="font-extrabold tracking-tight">
              Yatra Saarthi
            </span>
          </Link>

          <nav className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto">
            {navItems.map(([to, label, Icon]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition",
                    isActive
                      ? "bg-slate-100 text-slate-950"
                      : "text-slate-500 hover:text-slate-950",
                  )
                }
              >
                <Icon className="size-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
            <span className="whitespace-nowrap rounded-lg border border-slate-200 px-1.5 py-2 text-[10px] font-semibold text-slate-600 sm:px-3 sm:text-xs">
              Committee
            </span>
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              aria-label="Logout"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>

        <div className="w-full px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex justify-end">
            <label className="flex w-full items-center gap-2 text-xs font-semibold text-slate-600 sm:w-auto">
              <span className="shrink-0">Event</span>
              <select
                aria-label="Select committee event"
                value={committeeEventId}
                disabled={eventsLoading || committeeEvents.length === 0}
                onChange={(event) => setCommitteeEventId(event.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:bg-slate-100 sm:w-72"
              >
                {committeeEvents.length === 0 ? (
                  <option value="">
                    {eventsLoading
                      ? "Loading events"
                      : eventsError
                        ? "Could not load events"
                        : "No assigned events"}
                  </option>
                ) : (
                  committeeEvents.map((event) => (
                    <option key={event._id} value={event._id}>
                      {event.name}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>
        </div>
      </header>

      <div className="w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-500">
              Committee operations
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.04em] text-slate-950">
              {title}
            </h1>
            {description && (
              <p className="mt-2 text-sm text-slate-500">{description}</p>
            )}
          </div>
          {actions}
        </div>
        {eventsError && (
          <p className="mt-4 text-sm text-red-600" role="alert">
            Could not load events
          </p>
        )}
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export default CommitteeLayout;
