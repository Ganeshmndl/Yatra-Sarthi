import {
  BellRing,
  ChevronDown,
  FileText,
  HeartHandshake,
  Home,
  MapPin,
  Siren,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import NotificationBell from "@/components/NotificationBell";
import ProfileMenu from "@/components/ProfileMenu";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const navItems = [
  ["/user/dashboard", "Overview", Home],
  ["/user/reports", "My reports", FileText],
  ["/user/family", "Family", UsersRound],
  ["/user/sos", "SOS", Siren],
  ["/user/map", "Map", MapPin],
];

function UserModuleLayout({ title, description, actions, children }) {
  const { selectedEvent, user } = useAuth();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  const nextEventSwitchAt =
    user?.role === "user" ? Date.parse(user.nextEventSwitchAt || "") : NaN;
  const switchAvailableAt =
    Number.isFinite(nextEventSwitchAt) && nextEventSwitchAt > now
      ? new Intl.DateTimeFormat("en", {
          hour: "numeric",
          minute: "2-digit",
        }).format(nextEventSwitchAt)
      : null;

  return (
    <main className="w-full min-h-screen bg-[#f7f8fa]">
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="flex h-16 w-full items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            to="/user/dashboard"
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-slate-950 text-white">
              <HeartHandshake className="size-4" />
            </span>
            <span className="whitespace-nowrap font-extrabold tracking-tight">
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
            <Link
              to="/select-event"
              title={
                switchAvailableAt
                  ? `Event switch available at ${switchAvailableAt}`
                  : "Select an event"
              }
              className="flex max-w-36 items-center gap-2 overflow-hidden rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-600 hover:border-slate-300 sm:max-w-56 sm:px-3"
            >
              <BellRing className="size-4 shrink-0 text-brand-600" />
              <span className="flex min-w-0 flex-col items-start">
                <span className="max-w-full truncate whitespace-nowrap">
                  {selectedEvent.name}
                </span>
                {switchAvailableAt && (
                  <span className="whitespace-nowrap text-[9px] font-medium leading-3 text-amber-700">
                    Switch at {switchAvailableAt}
                  </span>
                )}
              </span>
              <ChevronDown className="size-3.5 shrink-0" />
            </Link>
            <span className="hidden sm:inline-flex">
              <NotificationBell />
            </span>
            <ProfileMenu />
          </div>
        </div>
      </header>

      <div className="w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-500">
              Welcome back, {user.name.split(" ")[0]}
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
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export default UserModuleLayout;
