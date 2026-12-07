import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  HeartHandshake,
  LoaderCircle,
  LogOut,
  MapPin,
  QrCode,
  Search,
  UsersRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import FormAlert from "@/components/FormAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useAuth from "@/hooks/useAuth";
import { getDashboardPath } from "@/lib/auth";
import { apiRequest } from "@/lib/api";

const statusStyles = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  upcoming: "bg-blue-50 text-blue-700 ring-blue-200",
  completed: "bg-slate-100 text-slate-600 ring-slate-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

function EventSelectionPage() {
  const {
    closePrivatePass,
    loadUser,
    logout,
    privatePass,
    privatePassIdentifier,
    privatePassOpen,
    savePrivatePass,
    selectEvent,
    selectedEvent,
    token,
    user,
  } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState("");
  const [error, setError] = useState("");
  const [pendingEvent, setPendingEvent] = useState(null);
  const [privateEvent, setPrivateEvent] = useState(null);
  const [privateIdentifier, setPrivateIdentifier] = useState("");
  const [privateSubmitting, setPrivateSubmitting] = useState(false);
  const [privateError, setPrivateError] = useState("");
  const [qrImage, setQrImage] = useState("");
  const [qrError, setQrError] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const data = await apiRequest("/events", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setEvents(data.events);
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    };

    loadEvents();
  }, [token]);

  useEffect(() => {
    let active = true;
    if (!privatePass?.qrPayload) {
      setQrImage("");
      setQrError("");
      return () => {
        active = false;
      };
    }

    setQrImage("");
    setQrError("");
    QRCode.toDataURL(privatePass.qrPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 256,
    })
      .then((dataUrl) => {
        if (active) setQrImage(dataUrl);
      })
      .catch((qrGenerationError) => {
        if (active) setQrError(qrGenerationError.message);
      });

    return () => {
      active = false;
    };
  }, [privatePass?.qrPayload]);

  const filteredEvents = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    if (!searchTerm) return events;

    return events.filter((event) =>
      [event.name, event.province, event.district, event.venue].some((value) =>
        value.toLowerCase().includes(searchTerm),
      ),
    );
  }, [events, query]);

  const publicEventId =
    user?.publicEventId || (!user?.privateEventId ? user?.eventId : null);
  const privateEventId = user?.privateEventId;
  const publicNextSwitchAt = Date.parse(
    user?.publicNextSwitchAt ||
      (!privateEventId ? user?.nextEventSwitchAt : "") ||
      "",
  );
  const publicSelectedAt = Date.parse(
    user?.publicSelectedAt ||
      (!privateEventId ? user?.eventSelectedAt : "") ||
      "",
  );
  const publicSwitchLocked =
    user?.role === "user" &&
    publicEventId &&
    Number.isFinite(publicNextSwitchAt) &&
    now < publicNextSwitchAt;
  const correctionWindowOpen =
    publicSwitchLocked &&
    !(user?.publicCorrectionUsed ?? user?.eventSwitchCorrectionUsed) &&
    Number.isFinite(publicSelectedAt) &&
    now >= publicSelectedAt &&
    now - publicSelectedAt <= 5 * 60 * 1000;

  const openPrivateEvent = (event) => {
    setPrivateEvent(event);
    const savedPassForEvent =
      privatePass?.event?._id === event._id ||
      privatePass?.event?.id === event._id;
    setPrivateIdentifier(
      savedPassForEvent
        ? privatePassIdentifier || user?.email || ""
        : user?.email || "",
    );
    setPrivateError("");
  };

  const handleSelect = (event) => {
    const isHeldPublic = event._id === publicEventId;
    const isHeldPrivate = event._id === privateEventId;
    if (user.role === "user" && event.visibility === "private") {
      if (isHeldPrivate && event._id !== selectedEvent?._id) {
        submitSelection(event._id);
        return;
      }
      if (isHeldPrivate && event._id === selectedEvent?._id) {
        navigate(getDashboardPath(user.role), { replace: true });
        return;
      }
      openPrivateEvent(event);
      return;
    }

    if (user.role === "user" && (isHeldPublic || isHeldPrivate)) {
      submitSelection(event._id);
      return;
    }

    if (user.role === "user" && event._id !== selectedEvent?._id) {
      setPendingEvent(event);
      setError("");
      return;
    }

    submitSelection(event._id);
  };

  const submitPrivateRegistration = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!privateEvent) return;

    setPrivateError("");
    setPrivateSubmitting(true);
    try {
      const data = await apiRequest(
        `/events/${privateEvent._id}/private-register`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ identifier: privateIdentifier.trim() }),
        },
      );
      savePrivatePass({
        ...data,
        event: { ...data.event, _id: privateEvent._id },
        user: { name: user.name, userCode: user.userCode },
        userId: user.id,
      }, privateIdentifier.trim());
      setPrivateEvent(null);
      await loadUser({ showLoading: false });
    } catch (requestError) {
      const message = (requestError.data?.message || requestError.message)
        .toLowerCase();
      if (message.includes("multiple invitations match")) {
        setPrivateError(
          "More than one invitation matches this phone number. Use the invited email instead.",
        );
      } else if (message.includes("already been used")) {
        setPrivateError(
          "This invitation has already been used by another account.",
        );
      } else if (
        message.includes("invitation") ||
        message.includes("guest invitation") ||
        message.includes("identifier")
      ) {
        setPrivateError(
          "This email or phone number is not on the guest list. Check the invited details and try again.",
        );
      } else if (
        requestError.status === 403 &&
        requestError.data?.slot === "private" &&
        Number.isFinite(requestError.data?.remainingSeconds)
      ) {
        setPrivateError(
          `Your private event slot is locked. Try again in ${formatDuration(requestError.data.remainingSeconds)}.`,
        );
      } else {
        setPrivateError(requestError.data?.message || requestError.message);
      }
    } finally {
      setPrivateSubmitting(false);
    }
  };

  const submitSelection = async (eventId) => {
    setError("");
    setSelectingId(eventId);

    try {
      await selectEvent(eventId);
      navigate(getDashboardPath(user.role), { replace: true });
    } catch (requestError) {
      if (
        requestError.status === 403 &&
        Number.isFinite(requestError.data?.remainingSeconds)
      ) {
        setError(
          `You can switch events in ${formatDuration(requestError.data.remainingSeconds)}.`,
        );
      } else {
        setError(requestError.message);
      }
      setSelectingId("");
    }
  };

  const confirmSelection = () => {
    if (!pendingEvent) return;
    setPendingEvent(null);
    submitSelection(pendingEvent._id);
  };

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white">
              <HeartHandshake className="size-5" />
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              Crowd<span className="text-brand-600">Care</span>
            </span>
          </Link>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">
            Event access
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-slate-950 sm:text-4xl">
            Select your event
          </h1>
          <p className="mt-4 leading-7 text-slate-600">
            Choose the event you are attending or supporting. Your dashboard will
            use this selection until you choose another event.
          </p>
        </div>

        <div className="relative mt-8 max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-3.5 size-5 text-slate-400" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by event, venue, district, or province"
            className="h-12 bg-white pl-12 shadow-sm"
            aria-label="Search events"
          />
        </div>

        {error && (
          <div className="mt-6 max-w-2xl">
            <FormAlert>{error}</FormAlert>
          </div>
        )}

        {loading ? (
          <div className="grid min-h-72 place-items-center">
            <LoaderCircle className="size-8 animate-spin text-brand-600" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <CalendarDays className="mx-auto size-10 text-slate-300" />
            <h2 className="mt-4 font-bold text-slate-900">No events found</h2>
            <p className="mt-2 text-sm text-slate-500">
              {query ? "Try a different search term." : "An administrator has not added any events yet."}
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredEvents.map((event) => {
              const unavailable = ["completed", "cancelled"].includes(event.status);
              const isSelected = selectedEvent?._id === event._id;
              const isHeldPrivate = event._id === privateEventId;
              const isHeldPublic = event._id === publicEventId;
              const isHeld = isHeldPrivate || isHeldPublic;
              const switchDisabled =
                publicSwitchLocked &&
                !isSelected &&
                !isHeld &&
                !correctionWindowOpen;

              return (
                <article
                  key={event._id}
                  className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${statusStyles[event.status]}`}
                    >
                      {event.status}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        event.visibility === "private"
                          ? "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200"
                          : "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                      }`}
                    >
                      {event.visibility === "private" ? "Private" : "Public"}
                    </span>
                    {isSelected && (
                      <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                        <CheckCircle2 className="size-4" />
                        Selected
                      </span>
                    )}
                  </div>

                  <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-950">
                    {event.name}
                  </h2>
                  <div className="mt-4 space-y-3 text-sm text-slate-600">
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" />
                      <span>
                        {event.venue}, {event.district}, {event.province}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <CalendarDays className="size-4 text-brand-600" />
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(event.startDate || event.date))}
                    </p>
                    <p className="flex items-center gap-2">
                      <UsersRound className="size-4 text-brand-600" />
                      {new Intl.NumberFormat().format(event.capacity)} capacity
                    </p>
                  </div>

                  <Button
                    className="mt-6 w-full"
                    variant={isSelected ? "outline" : "default"}
                    disabled={
                      unavailable ||
                      Boolean(selectingId) ||
                      switchDisabled
                    }
                    onClick={() => handleSelect(event)}
                  >
                    {selectingId === event._id && (
                      <LoaderCircle className="size-4 animate-spin" />
                    )}
                    {unavailable
                      ? "Unavailable"
                      : isSelected
                        ? "Continue with event"
                        : isHeld
                          ? "Switch to held event"
                          : event.visibility === "private" && user.role === "user"
                            ? "Register for private event"
                            : "Select event"}
                  </Button>
                  {user.role === "user" &&
                    event.visibility === "private" &&
                    isHeldPrivate && (
                      <Button
                        type="button"
                        className="mt-2 w-full"
                        variant="outline"
                        disabled={Boolean(selectingId)}
                        onClick={() => openPrivateEvent(event)}
                      >
                        <QrCode className="size-4" />
                        Show/refresh QR pass
                      </Button>
                    )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {pendingEvent && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-switch-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="event-switch-title"
              className="text-xl font-bold text-slate-950"
            >
              Confirm event selection
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Switch to <span className="font-semibold">{pendingEvent.name}</span>?
            </p>
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              After confirming, you cannot switch event for 6 hours. One
              correction is allowed within 5 minutes if no report or SOS is
              submitted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(selectingId)}
                onClick={() => setPendingEvent(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={Boolean(selectingId)}
                onClick={confirmSelection}
              >
                {selectingId ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : null}
                Confirm event
              </Button>
            </div>
          </section>
        </div>
      )}

      {privateEvent && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="private-registration-title"
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-violet-700">
                  Private event
                </p>
                <h2
                  id="private-registration-title"
                  className="mt-1 text-xl font-bold text-slate-950"
                >
                  Register for this event
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {privateEvent.name}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPrivateEvent(null)}
              >
                Close
              </Button>
            </div>

            {privateError && (
              <div className="mt-4">
                <FormAlert>{privateError}</FormAlert>
              </div>
            )}

            <form onSubmit={submitPrivateRegistration}>
              <label className="mt-5 block text-sm font-semibold text-slate-800">
                Invited email or phone number
                <Input
                  className="mt-2"
                  type="text"
                  autoComplete="email"
                  value={privateIdentifier}
                  onChange={(inputEvent) =>
                    setPrivateIdentifier(inputEvent.target.value)
                  }
                />
              </label>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Leave blank only if this private event has open registration.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={privateSubmitting}
                  onClick={() => {
                    setPrivateEvent(null);
                    setPrivateError("");
                  }}
                >
                  Close
                </Button>
                <Button type="submit" disabled={privateSubmitting}>
                  {privateSubmitting ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <QrCode className="size-4" />
                  )}
                  {privateEvent._id === privateEventId
                    ? "Show/refresh QR pass"
                    : "Register & show QR"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {privatePassOpen && privatePass && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="private-pass-title"
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-violet-700">
                Private event pass
              </p>
              <h2
                id="private-pass-title"
                className="mt-1 text-2xl font-bold text-slate-950"
              >
                {privatePass.event.name}
              </h2>
              <p className="mt-3 text-sm text-slate-600">
                {privatePass.user.name}
              </p>
              <p className="mt-1 font-mono text-sm text-slate-600">
                {privatePass.user.userCode}
              </p>
              <span className="mt-3 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold capitalize text-emerald-700">
                {privatePass.registration.status.replace("_", " ")}
              </span>
              {qrError && (
                <div className="mt-4 text-left">
                  <FormAlert>{qrError}</FormAlert>
                </div>
              )}
              {qrImage ? (
                <img
                  src={qrImage}
                  alt={`QR pass for ${privatePass.event.name}`}
                  className="mx-auto mt-5 size-64 rounded-xl border border-slate-100 bg-white p-2"
                />
              ) : (
                !qrError && (
                  <div className="mt-5 grid size-64 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500">
                    Preparing QR code...
                  </div>
                )
              )}
            </div>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={closePrivatePass}
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={() => {
                  closePrivatePass();
                  navigate(getDashboardPath("user"), { replace: true });
                }}
              >
                Continue to dashboard
              </Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
}

export default EventSelectionPage;
