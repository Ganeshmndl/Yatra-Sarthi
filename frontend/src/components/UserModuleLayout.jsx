import {
  CalendarDays,
  ChevronDown,
  FileText,
  HeartHandshake,
  Home,
  MapPin,
  Siren,
  UsersRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import NotificationBell from "@/components/NotificationBell";
import ProfileMenu from "@/components/ProfileMenu";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/api";

const navItems = [
  ["/user/dashboard", "Overview", Home],
  ["/user/reports", "My reports", FileText],
  ["/user/family", "Family", UsersRound],
  ["/user/sos", "SOS", Siren],
  ["/user/map", "Map", MapPin],
];

const formatEventDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
};

function UserModuleLayout({ title, description, actions, children }) {
  const { selectedEvent, selectEvent, token, user } = useAuth();
  const [now, setNow] = useState(Date.now());
  const [slotEvents, setSlotEvents] = useState([]);
  const [switchingEventId, setSwitchingEventId] = useState("");
  const [eventSwitchError, setEventSwitchError] = useState("");
  const [eventSwitcherOpen, setEventSwitcherOpen] = useState(false);
  const eventSwitcherRef = useRef(null);

  const publicSlotId =
    user?.publicEventId || (!user?.privateEventId ? user?.eventId : "");
  const privateSlotId = user?.privateEventId || "";

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!eventSwitcherOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!eventSwitcherRef.current?.contains(event.target)) {
        setEventSwitcherOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setEventSwitcherOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [eventSwitcherOpen]);

  useEffect(() => {
    let active = true;
    const slotIds = [...new Set([publicSlotId, privateSlotId].filter(Boolean))];
    if (slotIds.length < 2) {
      setSlotEvents([]);
      return () => {
        active = false;
      };
    }

    Promise.all(
      slotIds.map((eventId) =>
        apiRequest(`/events/${eventId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then((data) => data.event),
      ),
    )
      .then((events) => {
        if (active) setSlotEvents(events);
      })
      .catch((requestError) => {
        if (active) setEventSwitchError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, [privateSlotId, publicSlotId, token]);

  const nextEventSwitchAt =
    user?.role === "user" ? Date.parse(user.nextEventSwitchAt || "") : NaN;
  const switchAvailableAt =
    Number.isFinite(nextEventSwitchAt) && nextEventSwitchAt > now
      ? new Intl.DateTimeFormat("en", {
          hour: "numeric",
          minute: "2-digit",
        }).format(nextEventSwitchAt)
      : null;

  const handleHeldEventSwitch = async (eventId) => {
    if (!eventId || eventId === selectedEvent?._id) return;
    setSwitchingEventId(eventId);
    setEventSwitchError("");
    try {
      await selectEvent(eventId);
      setEventSwitcherOpen(false);
    } catch (requestError) {
      setEventSwitchError(requestError.message);
    } finally {
      setSwitchingEventId("");
    }
  };

  const activeEventId = String(
    user?.activeEventId || user?.eventId || selectedEvent?._id || "",
  );
  const publicSlotEvent =
    slotEvents.find((event) => String(event._id) === String(publicSlotId)) ||
    (String(selectedEvent?._id) === String(publicSlotId)
      ? selectedEvent
      : null);
  const privateSlotEvent =
    slotEvents.find((event) => String(event._id) === String(privateSlotId)) ||
    (String(selectedEvent?._id) === String(privateSlotId)
      ? selectedEvent
      : null);
  const eventDate = formatEventDate(
    selectedEvent?.startDate || selectedEvent?.date,
  );

  const renderSlotRow = (label, slotId, slotEvent) => {
    const isActive = Boolean(slotId) && String(slotId) === activeEventId;
    const status = !slotId ? "Not selected" : isActive ? "Active" : "Held";

    return (
      <div
        key={label}
        className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-slate-50"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label} slot</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
            {slotId ? slotEvent?.name || "Selected event" : "Not selected"}
          </p>
          <p
            className={`mt-0.5 text-xs font-medium ${
              isActive ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            {status}
          </p>
        </div>
        {slotId && !isActive && (
          <button
            type="button"
            className="inline-flex h-10 shrink-0 items-center rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            disabled={Boolean(switchingEventId)}
            onClick={() => handleHeldEventSwitch(String(slotId))}
          >
            {switchingEventId === String(slotId) ? "Switching..." : "Switch"}
          </button>
        )}
      </div>
    );
  };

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
            <span className="hidden whitespace-nowrap font-extrabold tracking-tight sm:inline">
              Yatra Saarthi
            </span>
          </Link>

          <nav
            aria-label="User navigation"
            className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto"
          >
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

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <div className="relative" ref={eventSwitcherRef}>
              <button
                type="button"
                aria-label={`Active event: ${selectedEvent.name}. Open event switcher`}
                aria-haspopup="dialog"
                aria-expanded={eventSwitcherOpen}
                aria-controls="user-event-switcher"
                onClick={() => {
                  setEventSwitchError("");
                  setEventSwitcherOpen((open) => !open);
                }}
                className="flex h-10 min-w-0 max-w-[min(14rem,44vw)] items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:max-w-72 sm:px-3"
              >
                <CalendarDays className="size-4 shrink-0 text-brand-600" />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap text-xs font-semibold text-slate-800 sm:text-sm">
                  {selectedEvent.name}
                </span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold sm:px-2 sm:text-[10px] ${
                    selectedEvent.visibility === "private"
                      ? "bg-violet-50 text-violet-700"
                      : "bg-sky-50 text-sky-700"
                  }`}
                >
                  {selectedEvent.visibility === "private" ? "Private" : "Public"}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-slate-400 transition ${
                    eventSwitcherOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {eventSwitcherOpen && (
                <section
                  id="user-event-switcher"
                  role="dialog"
                  aria-label="Event switcher"
                  className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                >
                  <div className="border-b border-slate-100 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      Active event
                    </p>
                    <div className="mt-2 flex items-start justify-between gap-3">
                      <h2 className="min-w-0 break-words text-base font-bold text-slate-950">
                        {selectedEvent.name}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          selectedEvent.visibility === "private"
                            ? "bg-violet-50 text-violet-700"
                            : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {selectedEvent.visibility === "private"
                          ? "Private"
                          : "Public"}
                      </span>
                    </div>
                    {(selectedEvent.venue || eventDate) && (
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        {[selectedEvent.venue, eventDate]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="p-2">
                    <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Event slots
                    </p>
                    {renderSlotRow("Public", publicSlotId, publicSlotEvent)}
                    {renderSlotRow("Private", privateSlotId, privateSlotEvent)}
                  </div>

                  {switchAvailableAt && (
                    <p className="border-t border-slate-100 px-4 py-2 text-xs text-amber-700">
                      New public event switch available at {switchAvailableAt}
                    </p>
                  )}
                  {eventSwitchError && (
                    <p role="alert" className="px-4 pb-2 text-xs text-rose-700">
                      {eventSwitchError}
                    </p>
                  )}
                  <div className="flex flex-col border-t border-slate-100 p-2">
                    <Link
                      to="/select-event"
                      onClick={() => setEventSwitcherOpen(false)}
                      className="flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Change event
                    </Link>
                    {privateSlotId && (
                      <Link
                        to="/select-event"
                        onClick={() => setEventSwitcherOpen(false)}
                        className="flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                      >
                        View QR pass
                      </Link>
                    )}
                  </div>
                </section>
              )}
            </div>
            <span className="grid size-10 shrink-0 place-items-center">
              <NotificationBell />
            </span>
            <span className="grid size-10 shrink-0 place-items-center [&>div>button]:!size-10">
              <ProfileMenu />
            </span>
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
