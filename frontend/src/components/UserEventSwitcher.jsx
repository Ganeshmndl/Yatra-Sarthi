import { CalendarDays, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

const formatEventDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
};

function UserEventSwitcher() {
  const { selectedEvent, selectEvent, token, user } = useAuth();
  const [now, setNow] = useState(Date.now());
  const [slotEvents, setSlotEvents] = useState([]);
  const [switchingEventId, setSwitchingEventId] = useState("");
  const [eventSwitchError, setEventSwitchError] = useState("");
  const [open, setOpen] = useState(false);
  const switcherRef = useRef(null);

  const publicSlotId =
    user?.publicEventId || (!user?.privateEventId ? user?.eventId : "");
  const privateSlotId = user?.privateEventId || "";

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsideClick = (event) => {
      if (!switcherRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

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

  if (!selectedEvent) return null;

  const activeEventId = String(
    user?.activeEventId || user?.eventId || selectedEvent._id || "",
  );
  const publicSlotEvent =
    slotEvents.find((event) => String(event._id) === String(publicSlotId)) ||
    (String(selectedEvent._id) === String(publicSlotId) ? selectedEvent : null);
  const privateSlotEvent =
    slotEvents.find((event) => String(event._id) === String(privateSlotId)) ||
    (String(selectedEvent._id) === String(privateSlotId)
      ? selectedEvent
      : null);

  const handleHeldEventSwitch = async (eventId) => {
    if (!eventId || eventId === String(selectedEvent._id)) return;
    setSwitchingEventId(eventId);
    setEventSwitchError("");
    try {
      await selectEvent(eventId);
      setOpen(false);
    } catch (requestError) {
      setEventSwitchError(requestError.message);
    } finally {
      setSwitchingEventId("");
    }
  };

  const slotRow = (label, slotId, event) => {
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
            {slotId ? event?.name || "Selected event" : "Not selected"}
          </p>
          <p
            className={`mt-0.5 text-xs font-medium ${
              isActive ? "text-emerald-700" : "text-slate-500"
            }`}>
            {status}
          </p>
        </div>
        {slotId && !isActive && (
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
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
    <div ref={switcherRef} className="relative w-full xl:w-auto">
      <button
        type="button"
        aria-label={`Active event: ${selectedEvent.name}. Open event switcher`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="user-event-switcher"
        onClick={() => {
          setEventSwitchError("");
          setOpen((current) => !current);
        }}
        className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 xl:max-w-64"
      >
        <CalendarDays className="size-4 shrink-0 text-brand-600" />
        <span className="min-w-0 flex-1 truncate whitespace-nowrap text-sm font-semibold text-slate-800">
          {selectedEvent.name}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
            selectedEvent.visibility === "private"
              ? "bg-violet-50 text-violet-700"
              : "bg-sky-50 text-sky-700"
          }`}>
          {selectedEvent.visibility === "private" ? "Private" : "Public"}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-slate-400 transition ${
            open ? "rotate-180" : ""
          }`} />
      </button>

      {open && (
        <section
          id="user-event-switcher"
          role="dialog"
          aria-label="Event switcher"
          className="absolute left-0 z-[1200] mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg xl:left-auto xl:right-0"
        >
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-950 truncate">
                  {selectedEvent.name}
                </h2>
                <span
                  className={`mt-1 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    selectedEvent.visibility === "private"
                      ? "bg-violet-50 text-violet-700"
                      : "bg-sky-50 text-sky-700"
                  }`}>
                  {selectedEvent.visibility === "private" ? "Private" : "Public"}
                </span>
              </div>
            </div>
            {(selectedEvent.venue ||
              selectedEvent.startDate ||
              selectedEvent.date) && (
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {[selectedEvent.venue, formatEventDate(selectedEvent.startDate || selectedEvent.date)].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <div className="px-2 py-2">
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
              Event slots
            </p>
            {slotRow("Public", publicSlotId, publicSlotEvent)}
            {slotRow("Private", privateSlotId, privateSlotEvent)}
          </div>
          {switchAvailableAt && (
            <p className="px-4 py-2 text-xs text-amber-700 bg-amber-50 rounded-xl border border-amber-100 mx-2">
              New public event switch available at {switchAvailableAt}
            </p>
          )}
          {eventSwitchError && (
            <p role="alert" className="px-4 py-2 text-xs text-rose-700 bg-rose-50 rounded-xl border border-rose-100 mx-2">
              {eventSwitchError}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export default UserEventSwitcher;