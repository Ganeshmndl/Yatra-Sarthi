import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  LoaderCircle,
  QrCode,
  Search,
  UsersRound,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FormAlert from "@/components/FormAlert";
import ProfileMenu from "@/components/ProfileMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

const statusLabels = {
  invited: "Invited",
  registered: "Registered",
  checked_in: "Checked in",
};

const formatCheckInTime = (value) =>
  value
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "";

const statsCards = [
  ["invitedTotal", "Invited", UsersRound, "bg-violet-50 text-violet-700"],
  ["registeredTotal", "Registered", ClipboardCheck, "bg-sky-50 text-sky-700"],
  ["checkedInTotal", "Checked in", CheckCircle2, "bg-emerald-50 text-emerald-700"],
  ["remainingRegistered", "Remaining", CalendarDays, "bg-amber-50 text-amber-700"],
];

function CheckInPage() {
  const { token, user } = useAuth();
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [stats, setStats] = useState(null);
  const [guests, setGuests] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingEventData, setLoadingEventData] = useState(false);
  const [eventError, setEventError] = useState("");
  const [dataError, setDataError] = useState("");
  const [activeTab, setActiveTab] = useState("scan");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const [qrPayloadInput, setQrPayloadInput] = useState("");
  const [scanError, setScanError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [preview, setPreview] = useState(null);
  const [markingId, setMarkingId] = useState("");
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("");
  const [checkedInTimes, setCheckedInTimes] = useState({});
  const videoRef = useRef(null);
  const scanInProgress = useRef(false);

  const selectedEvent = events.find((event) => event.eventId === eventId);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );

  useEffect(() => {
    let active = true;
    apiRequest("/checkin/events", { headers })
      .then((data) => {
        if (!active) return;
        const assignedEvents = data.events || [];
        setEvents(assignedEvents);
        setEventId((current) =>
          assignedEvents.some((event) => event.eventId === current)
            ? current
            : assignedEvents[0]?.eventId || "",
        );
      })
      .catch((requestError) => {
        if (active) setEventError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });

    return () => {
      active = false;
    };
  }, [headers]);

  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setSearch(searchInput.trim()),
      250,
    );
    return () => window.clearTimeout(timeoutId);
  }, [searchInput]);

  useEffect(() => {
    setPreview(null);
    setScanError("");
    setCameraStream(null);
  }, [eventId]);

  useEffect(() => {
    let active = true;
    if (!eventId) {
      setStats(null);
      setGuests([]);
      setLoadingEventData(false);
      return () => {
        active = false;
      };
    }

    const params = new URLSearchParams();
    const searchTerm = activeTab === "search" ? search : "";
    const selectedStatus = activeTab === "search" ? statusFilter : "all";
    if (searchTerm) params.set("search", searchTerm);
    if (selectedStatus !== "all") params.set("status", selectedStatus);
    const guestQuery = params.size > 0 ? `?${params.toString()}` : "";

    setLoadingEventData(true);
    setDataError("");
    Promise.all([
      apiRequest(`/checkin/events/${eventId}/stats`, { headers }),
      apiRequest(`/checkin/events/${eventId}/guests${guestQuery}`, { headers }),
    ])
      .then(([statsData, guestData]) => {
        if (!active) return;
        setStats(statsData);
        setGuests(
          (guestData.guests || []).map((guest) => ({
            ...guest,
            checkedInAt:
              guest.checkedInAt ||
              checkedInTimes[guest.registrationId] ||
              null,
          })),
        );
      })
      .catch((requestError) => {
        if (active) setDataError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingEventData(false);
      });

    return () => {
      active = false;
    };
  }, [
    activeTab,
    checkedInTimes,
    eventId,
    refreshKey,
    search,
    statusFilter,
    headers,
  ]);

  const submitQrPayload = useCallback(
    async (value) => {
      const qrPayload = value.trim();
      if (!qrPayload || !eventId || scanInProgress.current) return;

      scanInProgress.current = true;
      setScanning(true);
      setScanError("");
      try {
        const data = await apiRequest(`/checkin/events/${eventId}/scan`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ qrPayload }),
        });
        setPreview(data);
        if (data.checkedInAt && data.guest.registrationId) {
          setCheckedInTimes((current) => ({
            ...current,
            [data.guest.registrationId]: data.checkedInAt,
          }));
        }
      } catch (requestError) {
        setPreview(null);
        setScanError(requestError.message);
      } finally {
        scanInProgress.current = false;
        setScanning(false);
      }
    },
    [eventId, token],
  );

  const startCamera = async () => {
    setCameraMessage("");
    if (
      typeof window === "undefined" ||
      !("BarcodeDetector" in window)
    ) {
      setCameraMessage(
        "Camera QR scanning is not supported by this browser. Paste a QR payload below instead.",
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage(
        "Camera access is not available. Paste a QR payload below instead.",
      );
      return;
    }

    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      setCameraStream(stream);
    } catch {
      setCameraMessage(
        "Camera permission was denied or the camera is unavailable. Allow camera access or paste a QR payload below instead.",
      );
    } finally {
      setCameraStarting(false);
    }
  };

  useEffect(() => {
    if (!cameraStream || activeTab !== "scan") return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    let active = true;
    let animationFrame = 0;
    let detecting = false;
    let detector;
    try {
      detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    } catch {
      setCameraMessage(
        "This browser cannot read QR codes from the camera. Paste a QR payload below instead.",
      );
      setCameraStream(null);
      return undefined;
    }

    video.srcObject = cameraStream;
    const detectFrame = async () => {
      if (!active) return;
      if (!detecting && video.readyState >= 2) {
        detecting = true;
        try {
          const detections = await detector.detect(video);
          const payload = detections.find((item) => item.rawValue)?.rawValue;
          if (payload && active) {
            setCameraStream(null);
            await submitQrPayload(payload);
            return;
          }
        } catch {
          setCameraMessage(
            "Unable to read a QR code from the camera. You can paste the QR payload below.",
          );
        } finally {
          detecting = false;
        }
      }
      if (active) animationFrame = window.requestAnimationFrame(detectFrame);
    };

    video.play().then(detectFrame).catch(() => {
      setCameraMessage(
        "Unable to start the camera preview. Paste a QR payload below instead.",
      );
    });

    return () => {
      active = false;
      window.cancelAnimationFrame(animationFrame);
      video.srcObject = null;
      cameraStream.getTracks().forEach((track) => track.stop());
    };
  }, [activeTab, cameraStream, submitQrPayload]);

  const markEntry = async (registrationId, showPreview = true) => {
    if (!eventId || !registrationId || markingId) return;
    setMarkingId(registrationId);
    setScanError("");
    setDataError("");
    try {
      const data = await apiRequest(
        `/checkin/events/${eventId}/registrations/${registrationId}/check-in`,
        {
          method: "POST",
          headers,
        },
      );
      if (showPreview) {
        setPreview({ ...data, alreadyCheckedIn: true });
      }
      if (data.checkedInAt) {
        setCheckedInTimes((current) => ({
          ...current,
          [registrationId]: data.checkedInAt,
        }));
      }
      setGuests((current) =>
        current.map((guest) =>
          guest.registrationId === registrationId
            ? {
                ...guest,
                status: "checked_in",
                checkedInAt: data.checkedInAt || guest.checkedInAt || null,
              }
            : guest,
        ),
      );
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setDataError(requestError.message);
    } finally {
      setMarkingId("");
    }
  };

  const changeTab = (nextTab) => {
    if (nextTab !== "scan") setCameraStream(null);
    setActiveTab(nextTab);
  };

  const renderGuestCard = (guest, showRegistrationAction = true) => {
    const checkedInAt =
      guest.checkedInAt || checkedInTimes[guest.registrationId] || null;
    const isInvited = guest.status === "invited";
    const isCheckedIn = guest.status === "checked_in";
    const needsCheckInTime = isCheckedIn && !checkedInAt;

    return (
      <article
        key={guest.registrationId || guest.email}
        className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-950">{guest.name}</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
              {statusLabels[guest.status] || guest.status}
            </span>
          </div>
          <p className="mt-1 break-all text-sm text-slate-600">{guest.email}</p>
          {guest.phone && (
            <p className="mt-0.5 text-sm text-slate-500">{guest.phone}</p>
          )}
          {guest.userCode && (
            <p className="mt-0.5 font-mono text-xs text-slate-500">
              {guest.userCode}
            </p>
          )}
          {isCheckedIn && (
            <p className="mt-2 text-xs font-semibold text-emerald-700">
              Already checked in
              {checkedInAt ? ` · ${formatCheckInTime(checkedInAt)}` : ""}
            </p>
          )}
          {isInvited && (
            <p className="mt-2 text-xs font-semibold text-amber-700">
              Not registered
            </p>
          )}
        </div>
        {showRegistrationAction && (
          <Button
            type="button"
            size="sm"
            variant={isCheckedIn ? "secondary" : "outline"}
            disabled={
              isInvited ||
              (isCheckedIn && !needsCheckInTime) ||
              !guest.registrationId ||
              Boolean(markingId)
            }
            onClick={() => markEntry(guest.registrationId, false)}
          >
            {markingId === guest.registrationId ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : isCheckedIn ? (
              <CheckCircle2 className="size-4" />
            ) : isInvited ? (
              <XCircle className="size-4" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            {isCheckedIn
              ? needsCheckInTime
                ? "Load check-in time"
                : "Already checked in"
              : isInvited
                ? "Not registered"
                : "Mark entry"}
          </Button>
        )}
      </article>
    );
  };

  const renderGuestList = () => {
    if (loadingEventData) {
      return (
        <div className="grid min-h-32 place-items-center">
          <LoaderCircle className="size-6 animate-spin text-brand-600" />
        </div>
      );
    }
    if (guests.length === 0) {
      return (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No guests match this view.
        </p>
      );
    }
    return <div className="space-y-3">{guests.map((guest) => renderGuestCard(guest))}</div>;
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">
              Yatra Saarthi
            </p>
            <h1 className="truncate text-lg font-bold text-slate-950">
              Gate check-in
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-xs font-semibold text-slate-700">
                {user.name}
              </span>
              <span className="block text-[10px] text-slate-500">
                Check-In Staff
              </span>
            </span>
            <ProfileMenu />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
                Assigned private events
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-950">
                Select gate event
              </h2>
            </div>
            <div className="w-full sm:max-w-md">
              <Select
                aria-label="Assigned event"
                value={eventId}
                disabled={loadingEvents || events.length === 0}
                onChange={(changeEvent) => setEventId(changeEvent.target.value)}
              >
                {events.length === 0 ? (
                  <option value="">
                    {loadingEvents ? "Loading assigned events..." : "No assigned events"}
                  </option>
                ) : (
                  events.map((event) => (
                    <option key={event.eventId} value={event.eventId}>
                      {event.name} · {event.venue}
                    </option>
                  ))
                )}
              </Select>
            </div>
          </div>
          {eventError && (
            <div className="mt-4">
              <FormAlert>{eventError}</FormAlert>
            </div>
          )}
          {!loadingEvents && events.length === 0 && !eventError && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              No private events are assigned to your account. Ask an
              administrator to assign an event.
            </p>
          )}
          {selectedEvent && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <span className="font-bold text-slate-900">
                {selectedEvent.name}
              </span>
              <span>{selectedEvent.venue}</span>
              <span>
                {selectedEvent.district}, {selectedEvent.province}
              </span>
            </div>
          )}
        </section>

        {selectedEvent && (
          <>
            <section
              aria-label="Event check-in statistics"
              className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4"
            >
              {statsCards.map(([key, label, Icon, iconClass]) => (
                <article
                  key={key}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <span
                    className={`grid size-10 place-items-center rounded-xl ${iconClass}`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <p className="mt-4 text-2xl font-extrabold text-slate-950">
                    {stats?.[key] ?? 0}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {label}
                  </p>
                </article>
              ))}
            </section>

            <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex overflow-x-auto border-b border-slate-200 px-3 sm:px-5">
                {[
                  ["scan", "Scan"],
                  ["search", "Search"],
                  ["guests", "Guests"],
                ].map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    aria-current={activeTab === tab ? "page" : undefined}
                    onClick={() => changeTab(tab)}
                    className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold ${
                      activeTab === tab
                        ? "border-brand-600 text-brand-700"
                        : "border-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {dataError && (
                <div className="px-4 pt-4 sm:px-6">
                  <FormAlert>{dataError}</FormAlert>
                </div>
              )}

              {activeTab === "scan" && (
                <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[1fr_0.9fr]">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-bold text-slate-950">
                          Scan QR pass
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Scan to preview. Entry is not marked until you confirm.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={cameraStream ? "outline" : "default"}
                        disabled={cameraStarting}
                        onClick={() => {
                          if (cameraStream) {
                            setCameraStream(null);
                            setCameraMessage("");
                          } else {
                            startCamera();
                          }
                        }}
                      >
                        {cameraStarting ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : cameraStream ? (
                          "Stop camera"
                        ) : (
                          "Start camera"
                        )}
                      </Button>
                    </div>
                    {cameraMessage && (
                      <div className="mt-4">
                        <FormAlert>{cameraMessage}</FormAlert>
                      </div>
                    )}
                    {cameraStream && (
                      <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        aria-label="Camera QR scanner"
                        className="mt-4 aspect-video w-full rounded-xl bg-slate-950 object-cover"
                      />
                    )}
                    <form
                      className="mt-5 border-t border-slate-200 pt-4"
                      onSubmit={(submitEvent) => {
                        submitEvent.preventDefault();
                        submitQrPayload(qrPayloadInput);
                      }}
                    >
                      <label className="block text-sm font-semibold text-slate-800">
                        Or paste QR payload
                        <Input
                          className="mt-2"
                          value={qrPayloadInput}
                          onChange={(changeEvent) =>
                            setQrPayloadInput(changeEvent.target.value)
                          }
                          placeholder="YS1.<registrationId>.<token>"
                          autoComplete="off"
                        />
                      </label>
                      <Button
                        type="submit"
                        className="mt-3 w-full sm:w-auto"
                        disabled={!qrPayloadInput.trim() || scanning}
                      >
                        {scanning ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                          <QrCode className="size-4" />
                        )}
                        Verify pass
                      </Button>
                    </form>
                    {scanError && (
                      <div className="mt-4">
                        <FormAlert>{scanError}</FormAlert>
                      </div>
                    )}
                  </div>

                  <div className="min-h-48">
                    <h2 className="mb-3 font-bold text-slate-950">
                      Guest preview
                    </h2>
                    {preview ? (
                      <article className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-start gap-3">
                          {preview.alreadyCheckedIn ? (
                            <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" />
                          ) : (
                            <QrCode className="mt-0.5 size-5 text-brand-600" />
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-slate-950">
                              {preview.guest.name}
                            </h3>
                            <p className="mt-1 break-all text-sm text-slate-600">
                              {preview.guest.email}
                            </p>
                            {preview.guest.phone && (
                              <p className="mt-0.5 text-sm text-slate-500">
                                {preview.guest.phone}
                              </p>
                            )}
                            {preview.guest.userCode && (
                              <p className="mt-1 font-mono text-xs text-slate-500">
                                {preview.guest.userCode}
                              </p>
                            )}
                            {preview.alreadyCheckedIn ? (
                              <p className="mt-3 text-sm font-bold text-emerald-700">
                                Already checked in
                                {preview.checkedInAt
                                  ? ` · ${formatCheckInTime(preview.checkedInAt)}`
                                  : ""}
                              </p>
                            ) : (
                              <p className="mt-3 text-xs font-semibold text-sky-700">
                                Pass verified. Confirm entry below.
                              </p>
                            )}
                          </div>
                        </div>
                        {!preview.alreadyCheckedIn && (
                          <Button
                            type="button"
                            className="mt-5 w-full"
                            disabled={Boolean(markingId)}
                            onClick={() =>
                              markEntry(preview.guest.registrationId)
                            }
                          >
                            {markingId === preview.guest.registrationId ? (
                              <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="size-4" />
                            )}
                            Mark entry
                          </Button>
                        )}
                      </article>
                    ) : (
                      <div className="grid min-h-36 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-500">
                        Guest details will appear here after a valid pass is
                        scanned or pasted.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "search" && (
                <div className="p-4 sm:p-6">
                  <div className="grid gap-3 sm:grid-cols-[1fr_13rem]">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" />
                      <Input
                        type="search"
                        className="pl-9"
                        value={searchInput}
                        onChange={(changeEvent) =>
                          setSearchInput(changeEvent.target.value)
                        }
                        placeholder="Search name, email, phone, or userCode"
                        aria-label="Search guests"
                      />
                    </div>
                    <Select
                      aria-label="Filter guests by status"
                      value={statusFilter}
                      onChange={(changeEvent) =>
                        setStatusFilter(changeEvent.target.value)
                      }
                    >
                      <option value="all">All statuses</option>
                      <option value="invited">Invited</option>
                      <option value="registered">Registered</option>
                      <option value="checked_in">Checked in</option>
                    </Select>
                  </div>
                  <div className="mt-5">{renderGuestList()}</div>
                </div>
              )}

              {activeTab === "guests" && (
                <div className="p-4 sm:p-6">{renderGuestList()}</div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default CheckInPage;
