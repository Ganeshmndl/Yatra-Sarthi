import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Siren,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdminLayout from "@/components/AdminLayout";
import FormAlert from "@/components/FormAlert";
import GuestManagementDialog from "@/components/GuestManagementDialog";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import { getLocationIcon } from "@/lib/mapIcons";

const initialEventForm = {
  name: "",
  province: "",
  district: "",
  venue: "",
  startDate: "",
  endDate: "",
  capacity: "",
  description: "",
  status: "upcoming",
  visibility: "public",
  committeeIds: [],
};

const initialLocationForm = {
  eventId: "",
  name: "",
  type: "help_desk",
  description: "",
  latitude: "",
  longitude: "",
};

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
        new Date(value),
      )
    : "-";

const formatLocationType = (type) => {
  switch (type) {
    case "help_desk":
      return "Help Desk";
    case "volunteer_point":
      return "Volunteer Point";
    case "sos_point":
      return "SOS Point";
    case "lost_found":
      return "Lost & Found";
    case "medical":
      return "Medical Booth";
    default:
      return type;
  }
};

function AdminDashboard() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [committees, setCommittees] = useState([]);
  const [checkInStaff, setCheckInStaff] = useState([]);
  const [events, setEvents] = useState([]);
  const [mapLocations, setMapLocations] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedEventFilter, setSelectedEventFilter] = useState("");
  const [eventForm, setEventForm] = useState(initialEventForm);
  const [locationForm, setLocationForm] = useState(initialLocationForm);
  const [editingEvent, setEditingEvent] = useState(null);
  const [editingLocation, setEditingLocation] = useState(null);
  const [banner, setBanner] = useState(null);
  const [showEventForm, setShowEventForm] = useState(false);
  const [showLocationForm, setShowLocationForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );

  const filteredLocations = useMemo(() => {
    if (!selectedEventFilter) {
      return mapLocations;
    }
    return mapLocations.filter(
      (loc) => loc.eventId?._id === selectedEventFilter,
    );
  }, [mapLocations, selectedEventFilter]);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const [
      dashboardData,
      usersData,
      committeesData,
      checkInStaffData,
      eventsData,
      locationsData,
    ] = await Promise.all([
      apiRequest("/admin/dashboard", { headers: authHeaders }),
      apiRequest(
        `/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`,
        { headers: authHeaders },
      ),
      apiRequest("/admin/committees", { headers: authHeaders }),
      apiRequest("/admin/users?role=checkin_staff", {
        headers: authHeaders,
      }),
      apiRequest("/admin/events", { headers: authHeaders }),
      apiRequest("/admin/map-locations", { headers: authHeaders }),
    ]);
    setDashboard(dashboardData);
    setUsers(usersData.users);
    setCommittees(committeesData.committees);
    setCheckInStaff(checkInStaffData.users);
    setEvents(eventsData.events);
    setMapLocations(locationsData.locations);
    if (!silent) setLoading(false);
  }, [authHeaders, search]);

  useEffect(() => {
    loadAll().catch((requestError) => {
      setError(requestError.message);
      setLoading(false);
    });
  }, [loadAll]);

  const refreshAfterUserAction = async () => {
    try {
      await loadAll({ silent: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateUser = async (user, patch) => {
    const data = await apiRequest(`/admin/users/${user._id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify(patch),
    });
    setUsers((current) =>
      current.map((item) => (item._id === user._id ? data.user : item)),
    );
    setCheckInStaff((current) => {
      const withoutUser = current.filter((item) => item._id !== user._id);
      return data.user.role === "checkin_staff"
        ? [...withoutUser, data.user]
        : withoutUser;
    });
    await refreshAfterUserAction();
  };

  const resetUserEventLock = async (user) => {
    const data = await apiRequest(
      `/admin/users/${user._id}/reset-event-lock`,
      {
        method: "PATCH",
        headers: authHeaders,
      },
    );
    setUsers((current) =>
      current.map((item) => (item._id === user._id ? data.user : item)),
    );
    await refreshAfterUserAction();
  };

  const deleteUser = async (user) => {
    await apiRequest(`/admin/users/${user._id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    setUsers((current) => current.filter((item) => item._id !== user._id));
    setCheckInStaff((current) =>
      current.filter((item) => item._id !== user._id),
    );
    await refreshAfterUserAction();
  };

  const openEventForm = (event = null) => {
    setEditingEvent(event);
    setBanner(null);
    setEventForm(
      event
        ? {
            name: event.name,
            province: event.province,
            district: event.district,
            venue: event.venue,
            startDate: new Date(event.startDate).toISOString().slice(0, 16),
            endDate: new Date(event.endDate || event.startDate)
              .toISOString()
              .slice(0, 16),
            capacity: event.capacity,
            description: event.description || "",
            status: event.status,
            visibility: event.visibility || "public",
            committeeIds:
              event.committeeIds?.map(
                (committee) => committee._id || committee,
              ) || [],
          }
        : initialEventForm,
    );
    setShowEventForm(true);
    setActiveTab("events");
  };

  const saveEvent = async (event) => {
    event.preventDefault();
    const payload = new FormData();
    Object.entries(eventForm).forEach(([key, value]) => {
      if (key === "committeeIds") payload.append(key, value.join(","));
      else payload.append(key, value);
    });
    if (banner) payload.append("banner", banner);
    await apiRequest(
      editingEvent ? `/admin/events/${editingEvent._id}` : "/admin/events",
      {
        method: editingEvent ? "PATCH" : "POST",
        headers: authHeaders,
        body: payload,
      },
    );
    setShowEventForm(false);
    setEditingEvent(null);
    await loadAll();
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Delete ${event.name}?`)) return;
    await apiRequest(`/admin/events/${event._id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    await loadAll();
  };

  const updateEventStatus = async (event, status) => {
    await apiRequest(`/admin/events/${event._id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const assignCommittee = async (event, committeeId, action) => {
    await apiRequest(`/admin/events/${event._id}/assign-committee`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ committeeId, action }),
    });
    await loadAll();
  };

  const assignCheckInStaff = async (event, staffId, action) => {
    await apiRequest(`/admin/events/${event._id}/assign-checkin-staff`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ staffId, action }),
    });
    await loadAll();
  };

  const openLocationForm = (location = null) => {
    setEditingLocation(location);
    setLocationForm(
      location
        ? {
            eventId: location.eventId?._id || location.eventId,
            name: location.name,
            type: location.type,
            description: location.description || "",
            latitude: location.latitude,
            longitude: location.longitude,
          }
        : { ...initialLocationForm, eventId: selectedEventFilter || "" },
    );
    setShowLocationForm(true);
    setActiveTab("map-locations");
  };

  const saveLocation = async (e) => {
    e.preventDefault();
    const isCreate = !editingLocation;
    const payload = {
      ...locationForm,
      latitude: Number(locationForm.latitude),
      longitude: Number(locationForm.longitude),
    };
    try {
      if (editingLocation) {
        await apiRequest(`/admin/map-locations/${editingLocation._id}`, {
          method: "PATCH",
          headers: authHeaders,
          body: JSON.stringify(payload),
        });
        setShowLocationForm(false);
        setEditingLocation(null);
      } else {
        await apiRequest("/admin/map-locations", {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(payload),
        });
        setLocationForm((prev) => ({
          ...prev,
          name: "",
          description: "",
          latitude: "",
          longitude: "",
        }));
      }
      await loadAll();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const deleteLocation = async (location) => {
    if (!window.confirm(`Delete ${location.name}?`)) return;
    await apiRequest(`/admin/map-locations/${location._id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    await loadAll();
  };

  const kpiConfig = dashboard
    ? [
        ["totalUsers", "Total Users", UserRound],
        ["totalCommittees", "Total Committees", ShieldCheck],
        ["activeEvents", "Active Events", CalendarDays],
        ["missingReports", "Missing Reports", UsersRound],
        ["foundReports", "Found Reports", CheckCircle2],
        ["sosRequests", "SOS Requests", Siren],
      ]
    : [];

  return (
    <AdminLayout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      title="Admin Dashboard"
      description="Manage users, committees, events, assignments, and platform analytics."
    >
      {error && (
        <div className="mb-5">
          <FormAlert>{error}</FormAlert>
        </div>
      )}
      {loading || !dashboard ? (
        <div className="grid min-h-72 place-items-center">
          <LoaderCircle className="size-7 animate-spin text-brand-600" />
        </div>
      ) : (
        <>
          {activeTab === "overview" && (
            <section>
              <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
                {kpiConfig.map(([key, label, Icon]) => (
                  <Card key={key} className="shadow-sm hover:shadow-md transition-shadow cursor-pointer min-h-[120px]">
                    <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 sm:p-5">
                      <div className="flex flex-col flex-1 min-w-0">
                        <p className="text-sm leading-tight font-semibold text-slate-500 truncate">{label}</p>
                        <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                          {dashboard.kpis[key]}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="grid size-9 sm:size-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                          <Icon className="size-4 sm:size-5" />
                        </span>
                        <span className="hidden sm:block rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
                          {dashboard.trends[key]}
                        </span>
                        <ChevronRight className="hidden sm:block size-5 text-slate-300 shrink-0" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Analytics dashboard={dashboard} />
            </section>
          )}

          {activeTab === "users" && (
            <UsersPanel
              users={users}
              events={events}
              search={search}
              setSearch={setSearch}
              updateUser={updateUser}
              resetUserEventLock={resetUserEventLock}
              deleteUser={deleteUser}
            />
          )}

          {activeTab === "committees" && (
            <CommitteesPanel
              committees={committees}
              events={events}
              assignCommittee={assignCommittee}
            />
          )}

          {activeTab === "events" && (
            <EventsPanel
              events={events}
              committees={committees}
              checkInStaff={checkInStaff}
              showEventForm={showEventForm}
              setShowEventForm={setShowEventForm}
              eventForm={eventForm}
              setEventForm={setEventForm}
              editingEvent={editingEvent}
              setEditingEvent={setEditingEvent}
              banner={banner}
              setBanner={setBanner}
              openEventForm={openEventForm}
              saveEvent={saveEvent}
              deleteEvent={deleteEvent}
              updateEventStatus={updateEventStatus}
              assignCommittee={assignCommittee}
              assignCheckInStaff={assignCheckInStaff}
            />
          )}

          {activeTab === "map-locations" && (
            <MapLocationsPanel
              locations={filteredLocations}
              events={events}
              showLocationForm={showLocationForm}
              setShowLocationForm={setShowLocationForm}
              locationForm={locationForm}
              setLocationForm={setLocationForm}
              editingLocation={editingLocation}
              setEditingLocation={setEditingLocation}
              openLocationForm={openLocationForm}
              saveLocation={saveLocation}
              deleteLocation={deleteLocation}
              selectedEventFilter={selectedEventFilter}
              setSelectedEventFilter={setSelectedEventFilter}
            />
          )}
          {activeTab === "analytics" && <Analytics dashboard={dashboard} />}
        </>
      )}
    </AdminLayout>
  );
}

function MapLocationsPanel(props) {
  const {
    locations,
    events,
    showLocationForm,
    setShowLocationForm,
    locationForm,
    setLocationForm,
    editingLocation,
    setEditingLocation,
    openLocationForm,
    saveLocation,
    deleteLocation,
    selectedEventFilter,
    setSelectedEventFilter,
  } = props;
  const { token } = useAuth();
  const [selectedPin, setSelectedPin] = useState(null);
  const [mode, setMode] = useState("add-location");
  const [boundaryPoints, setBoundaryPoints] = useState([]);
  const [boundaryLoadedEventId, setBoundaryLoadedEventId] = useState("");
  const [boundaryLoading, setBoundaryLoading] = useState(false);
  const [boundarySaving, setBoundarySaving] = useState(false);
  const [boundaryError, setBoundaryError] = useState("");
  const [boundarySuccess, setBoundarySuccess] = useState("");
  const [mapCenter, setMapCenter] = useState(() => {
    const firstLocation = selectedEventFilter ? locations[0] : null;
    return firstLocation
      ? [Number(firstLocation.latitude), Number(firstLocation.longitude)]
      : [19.9975, 73.7898];
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const searchCacheRef = useRef(new Map());
  const lastFetchAtRef = useRef(0);
  const mapRef = useRef(null);
  const boundaryCacheRef = useRef(new Map());
  const boundaryPointsRef = useRef(boundaryPoints);
  boundaryPointsRef.current = boundaryPoints;

  useEffect(() => {
    if (showLocationForm && !editingLocation && selectedEventFilter) {
      setField("eventId", selectedEventFilter);
    }
  }, [showLocationForm, editingLocation, selectedEventFilter]);

  useEffect(() => {
    if (!selectedEventFilter) {
      const defaultCenter = [19.9975, 73.7898];
      setMapCenter(defaultCenter);
      mapRef.current?.setView(defaultCenter, 16);
      return;
    }

    const eventBoundaryPoints =
      boundaryLoadedEventId === selectedEventFilter
        ? boundaryPointsRef.current
        : [];
    const positions = [
      ...locations.map((location) => [
        Number(location.latitude),
        Number(location.longitude),
      ]),
      ...eventBoundaryPoints.map((point) => [
        Number(point.latitude),
        Number(point.longitude),
      ]),
    ].filter(([latitude, longitude]) =>
      Number.isFinite(latitude) && Number.isFinite(longitude),
    );

    if (positions.length === 0) {
      const defaultCenter = [19.9975, 73.7898];
      setMapCenter(defaultCenter);
      mapRef.current?.setView(defaultCenter, 16);
      return;
    }

    setMapCenter(positions[0]);
    if (positions.length === 1) {
      mapRef.current?.setView(positions[0], 16);
    } else {
      mapRef.current?.fitBounds(L.latLngBounds(positions), {
        padding: [40, 40],
      });
    }
  }, [
    boundaryLoadedEventId,
    locations,
    selectedEventFilter,
  ]);

  useEffect(() => {
    let active = true;
    boundaryPointsRef.current = [];
    setBoundaryPoints([]);
    setBoundaryLoadedEventId("");
    setBoundaryError("");
    setBoundarySuccess("");

    if (!selectedEventFilter) {
      setBoundaryLoading(false);
      return () => {
        active = false;
      };
    }

    const cachedPoints = boundaryCacheRef.current.get(selectedEventFilter);
    if (cachedPoints) {
      boundaryPointsRef.current = cachedPoints;
      setBoundaryPoints(cachedPoints);
      setBoundaryLoadedEventId(selectedEventFilter);
      setBoundaryLoading(false);
      return () => {
        active = false;
      };
    }

    setBoundaryLoading(true);
    const selectedEvent = events.find(
      (event) => event._id === selectedEventFilter,
    );
    const loadBoundary = async () => {
      let points = selectedEvent?.boundaryPoints;
      if (!Array.isArray(points)) {
        const data = await apiRequest(`/events/${selectedEventFilter}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        points = data.event?.boundaryPoints;
      }

      if (!Array.isArray(points)) {
        throw new Error("Event boundary data is invalid");
      }

      const normalizedPoints = points.map((point) => ({
        latitude: Number(point.latitude),
        longitude: Number(point.longitude),
      }));
      if (active) {
        boundaryCacheRef.current.set(selectedEventFilter, normalizedPoints);
        boundaryPointsRef.current = normalizedPoints;
        setBoundaryPoints(normalizedPoints);
        setBoundaryLoadedEventId(selectedEventFilter);
      }
    };

    loadBoundary()
      .catch((error) => {
        if (active) setBoundaryError(error.message);
      })
      .finally(() => {
        if (active) setBoundaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [events, selectedEventFilter, token]);

  const handleMapClick = (e) => {
    if (mode === "draw-boundary") {
      if (!selectedEventFilter || boundaryLoading) return;
      if (boundaryPoints.length >= 100) {
        setBoundaryError("Event areas can contain at most 100 points.");
        return;
      }
      setBoundaryPoints((current) => {
        const nextPoints = [
          ...current,
          {
            latitude: Number(e.latlng.lat.toFixed(6)),
            longitude: Number(e.latlng.lng.toFixed(6)),
          },
        ];
        boundaryPointsRef.current = nextPoints;
        return nextPoints;
      });
      setBoundaryError("");
      setBoundarySuccess("");
      return;
    }

    const { lat, lng } = e.latlng;
    setField("latitude", lat.toFixed(6));
    setField("longitude", lng.toFixed(6));
    setSelectedPin({ lat, lng });
    setMapCenter([lat, lng]);
  };

  const handleMarkerDragEnd = (e) => {
    const { lat, lng } = e.target.getLatLng();
    setField("latitude", lat.toFixed(6));
    setField("longitude", lng.toFixed(6));
    setSelectedPin({ lat, lng });
    setMapCenter([lat, lng]);
  };

  const handleSearch = async () => {
    const rawQuery = searchQuery.trim();
    const queryKey = rawQuery.toLowerCase();
    if (searchLoading) return;
    if (!rawQuery) {
      setSearchResults([]);
      setSuccessMessage("No place found. Click on the map to select.");
      return;
    }

    setSearchLoading(true);
    setSuccessMessage("");
    try {
      if (searchCacheRef.current.has(queryKey)) {
        const cachedResults = searchCacheRef.current.get(queryKey);
        if (cachedResults.length === 0) {
          searchCacheRef.current.delete(queryKey);
        } else {
          setSearchResults(cachedResults);
          return;
        }
      }

      const selectedEvent = events.find((event) => event._id === locationForm.eventId);
      const locationContext = [selectedEvent?.district, selectedEvent?.province]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(", ");
      const finalQuery = locationContext
        ? `${rawQuery}, ${locationContext}`
        : rawQuery;
      const fetchResults = async (searchTerm) => {
        const waitTime = Math.max(
          0,
          1000 - (Date.now() - lastFetchAtRef.current),
        );
        if (waitTime > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitTime));
        }
        lastFetchAtRef.current = Date.now();
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchTerm)}&format=json&limit=5`,
        );
        if (!response.ok) {
          throw new Error(`Location search failed with status ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error("Location search returned an invalid response");
        }
        return data;
      };

      let results = [];
      try {
        results = await fetchResults(finalQuery);
      } catch {
        results = [];
      }
      if (results.length === 0) {
        try {
          results = await fetchResults(rawQuery);
        } catch {
          results = [];
        }
      }

      if (results.length > 0) {
        searchCacheRef.current.set(queryKey, results);
        setSearchResults(results);
      } else {
        setSearchResults([]);
        setSuccessMessage("No place found. Click on the map to select.");
      }
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSearchResultClick = (result) => {
    const lat = Number(result.lat);
    const lng = Number(result.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    setSelectedPin({ lat, lng });
    setMapCenter([lat, lng]);
    setField("latitude", lat.toFixed(6));
    setField("longitude", lng.toFixed(6));
    setField("name", result.display_name);
    setSuccessMessage("");
    mapRef.current?.flyTo([lat, lng], 16);
  };

  const handleSubmit = async (e) => {
    const wasEditing = !!editingLocation;
    const success = await saveLocation(e);
    if (success && !wasEditing) {
      const createdCenter = [
        Number(locationForm.latitude),
        Number(locationForm.longitude),
      ];
      setMapCenter(createdCenter);
      mapRef.current?.setView(createdCenter, mapRef.current.getZoom());
      setLocationForm((current) => ({
        ...current,
        name: "",
        description: "",
        latitude: locationForm.latitude,
        longitude: locationForm.longitude,
      }));
      setSelectedPin(null);
      setSearchResults([]);
      setSuccessMessage("Location created successfully!");
    }
  };

  const MapEventsHandler = () => {
    useMapEvents({ click: handleMapClick });
    return null;
  };

  const setField = (field, value) =>
    setLocationForm((current) => ({ ...current, [field]: value }));

  const undoBoundaryPoint = () => {
    setBoundaryPoints((current) => {
      const nextPoints = current.slice(0, -1);
      boundaryPointsRef.current = nextPoints;
      return nextPoints;
    });
    setBoundaryError("");
    setBoundarySuccess("");
  };

  const clearBoundary = () => {
    boundaryPointsRef.current = [];
    setBoundaryPoints([]);
    setBoundaryError("");
    setBoundarySuccess("");
  };

  const saveBoundary = async () => {
    if (
      !selectedEventFilter ||
      boundaryLoading ||
      boundaryError ||
      (boundaryPoints.length > 0 && boundaryPoints.length < 3)
    ) {
      return;
    }

    setBoundarySaving(true);
    setBoundaryError("");
    setBoundarySuccess("");
    try {
      const data = await apiRequest(`/admin/events/${selectedEventFilter}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ boundaryPoints }),
      });
      const savedPoints = data.event?.boundaryPoints || boundaryPoints;
      boundaryCacheRef.current.set(selectedEventFilter, savedPoints);
      boundaryPointsRef.current = savedPoints;
      setBoundaryPoints(savedPoints);
      setBoundarySuccess("Event area saved.");
    } catch (error) {
      setBoundaryError(error.message);
    } finally {
      setBoundarySaving(false);
    }
  };

  const boundaryPositions = boundaryPoints.map((point) => [
    Number(point.latitude),
    Number(point.longitude),
  ]);

  const renderMap = () => (
    <div className="h-[420px] overflow-hidden rounded-xl border border-slate-200 isolate z-0">
      <MapContainer
        key={`${selectedEventFilter}-${mode}`}
        ref={mapRef}
        center={mapCenter}
        zoom={16}
        style={{ height: "100%", width: "100%" }}
      >
        <MapEventsHandler />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {locations.map((location) => (
          <Marker
            key={location._id}
            position={[
              Number(location.latitude),
              Number(location.longitude),
            ]}
            icon={getLocationIcon(location.type)}
          >
            <Popup>{location.name}</Popup>
          </Marker>
        ))}
        {mode === "add-location" && selectedPin && (
          <Marker
            position={[selectedPin.lat, selectedPin.lng]}
            icon={getLocationIcon(locationForm.type)}
            draggable
            eventHandlers={{ dragend: handleMarkerDragEnd }}
          >
            <Popup>Selected location</Popup>
          </Marker>
        )}
        {mode === "draw-boundary" && boundaryPositions.length >= 2 && (
          <Polyline
            positions={boundaryPositions}
            pathOptions={{ color: "#2563eb", weight: 3 }}
            bubblingMouseEvents={false}
          />
        )}
        {mode === "draw-boundary" &&
          boundaryPositions.length >= 3 && (
            <Polygon
              positions={boundaryPositions}
              pathOptions={{
                color: "#2563eb",
                dashArray: "6 8",
                fill: false,
                weight: 2,
              }}
              bubblingMouseEvents={false}
            />
          )}
        {mode === "draw-boundary" &&
          boundaryPositions.map((position, index) => (
            <CircleMarker
              key={`${selectedEventFilter}-boundary-${index}`}
              center={position}
              radius={5}
              pathOptions={{
                color: "#1d4ed8",
                fillColor: "#60a5fa",
                fillOpacity: 1,
                weight: 2,
              }}
              bubblingMouseEvents={false}
            >
              <Popup>Boundary point {index + 1}</Popup>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  );

  const getFilterLabel = () => {
    if (!selectedEventFilter) {
      return `All Events (${locations.length})`;
    }
    const selectedEvent = events.find((e) => e._id === selectedEventFilter);
    return `${selectedEvent?.name || "Unknown"} (${locations.length})`;
  };

  return (
    <section>
      <div className="mb-5 flex flex-col items-center justify-between gap-4 md:flex-row">
        <div className="flex items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">Event</label>
          <select
            value={selectedEventFilter}
            onChange={(e) => setSelectedEventFilter(e.target.value)}
            className="h-10 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 shadow-sm"
          >
            <option value="">All Events</option>
            {events.map((event) => (
              <option key={event._id} value={event._id}>
                {event.name}
              </option>
            ))}
          </select>
          <span className="text-sm font-bold text-slate-800">
            {getFilterLabel()}
          </span>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === "add-location" ? "default" : "outline"}
            onClick={() => {
              setMode("add-location");
              openLocationForm();
            }}
          >
            <Plus className="size-4" />
            Add location
          </Button>
          <Button
            type="button"
            variant={mode === "draw-boundary" ? "default" : "outline"}
            onClick={() => {
              setMode("draw-boundary");
              setShowLocationForm(false);
            }}
          >
            Draw event area
          </Button>
        </div>
      </div>

      {mode === "draw-boundary" && (
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-950">Draw event area</h2>
              <p className="mt-1 text-sm text-slate-500">
                Click the map to add boundary points ({boundaryPoints.length}/100).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={boundaryPoints.length === 0 || boundarySaving}
                onClick={undoBoundaryPoint}
              >
                Undo point
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={boundaryPoints.length === 0 || boundarySaving}
                onClick={clearBoundary}
              >
                Clear
              </Button>
              <Button
                type="button"
                disabled={
                  !selectedEventFilter ||
                  boundaryLoading ||
                  boundarySaving ||
                  !!boundaryError ||
                  (boundaryPoints.length > 0 && boundaryPoints.length < 3)
                }
                onClick={saveBoundary}
              >
                {boundarySaving ? "Saving..." : "Save boundary"}
              </Button>
            </div>
          </div>
          {!selectedEventFilter ? (
            <p className="mt-5 text-sm text-slate-500">
              Select an event to draw its area.
            </p>
          ) : (
            <div className="mt-5">
              {boundaryLoading && (
                <p className="mb-3 text-sm text-slate-500">
                  Loading event boundary...
                </p>
              )}
              {boundaryError && (
                <p className="mb-3 text-sm text-red-600" role="alert">
                  {boundaryError}
                </p>
              )}
              {boundarySuccess && (
                <p className="mb-3 text-sm text-emerald-700" role="status">
                  {boundarySuccess}
                </p>
              )}
              {boundaryPoints.length > 0 && boundaryPoints.length < 3 && (
                <p className="mb-3 text-sm text-amber-700">
                  Add at least 3 points to save an event area.
                </p>
              )}
              {renderMap()}
            </div>
          )}
        </div>
      )}

      {mode === "add-location" && showLocationForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-950">
              {editingLocation ? "Edit location" : "Create location"}
            </h2>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowLocationForm(false);
                setEditingLocation(null);
              }}
            >
              Close
            </Button>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="space-y-5">
              <Select
                required
                value={locationForm.eventId}
                onChange={(e) => setField("eventId", e.target.value)}
              >
                <option value="">Select event</option>
                {events.map((event) => (
                  <option key={event._id} value={event._id}>
                    {event.name}
                  </option>
                ))}
              </Select>
              <Input
                required
                placeholder="Location name"
                value={locationForm.name}
                onChange={(e) => setField("name", e.target.value)}
              />
              <Select
                value={locationForm.type}
                onChange={(e) => setField("type", e.target.value)}
              >
                {[
                  "help_desk",
                  "volunteer_point",
                  "sos_point",
                  "lost_found",
                  "medical",
                ].map((type) => (
                  <option key={type} value={type}>
                    {formatLocationType(type)}
                  </option>
                ))}
              </Select>
              <Input
                required
                type="number"
                step="any"
                placeholder="Latitude"
                value={locationForm.latitude}
                onChange={(e) => setField("latitude", e.target.value)}
              />
              <Input
                required
                type="number"
                step="any"
                placeholder="Longitude"
                value={locationForm.longitude}
                onChange={(e) => setField("longitude", e.target.value)}
              />
              <Textarea
                placeholder="Description"
                value={locationForm.description}
                onChange={(e) => setField("description", e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={
                    !locationForm.eventId ||
                    !locationForm.name.trim() ||
                    !locationForm.latitude ||
                    !locationForm.longitude
                  }
                >
                  {editingLocation ? "Save changes" : "Create location"}
                </Button>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Input
                  aria-label="Search for a place"
                  placeholder="Search for a place"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Button
                  type="button"
                  onClick={handleSearch}
                  disabled={searchLoading}
                >
                  <Search className="size-4" />
                  {searchLoading ? "Searching..." : "Search"}
                </Button>
              </div>
              {searchResults.length > 0 && (
                <ul className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {searchResults.map((result, index) => (
                    <li key={`${result.place_id}-${index}`}>
                      <button
                        type="button"
                        className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                        onClick={() => handleSearchResultClick(result)}
                      >
                        {result.display_name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {renderMap()}
              <p className="text-sm text-slate-600">
                Selected coordinates: {locationForm.latitude || "-"},{" "}
                {locationForm.longitude || "-"}
              </p>
              {successMessage && (
                <p className="text-sm text-emerald-700" role="status">
                  {successMessage}
                </p>
              )}
            </div>
          </div>
        </form>
      )}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
            <h2 className="font-bold text-slate-950">Map locations</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="app-table min-w-[900px]">
              <thead>
                <tr>
                  {[
                    "Name",
                    "Event",
                    "Type",
                    "Latitude",
                    "Longitude",
                    "Actions",
                  ].map((item) => (
                    <th key={item} className="px-5 py-3">
                      {item}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {locations.map((location) => (
                  <tr key={location._id}>
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {location.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {location.eventId?.name || "-"}
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <MapPin className="size-3" />
                        {formatLocationType(location.type)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {location.latitude}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {location.longitude}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openLocationForm(location)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => deleteLocation(location)}
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function Analytics({ dashboard }) {
  const pieData = [
    { name: "Resolved", value: dashboard.analytics.resolutionRate },
    {
      name: "Open",
      value: Math.max(0, 100 - dashboard.analytics.resolutionRate),
    },
  ];
  return (
    <div className="mt-8 grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">
      <Card className="shadow-sm">
        <CardContent>
          <h2 className="font-bold text-slate-950">Reports by event</h2>
          <div className="mt-6 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.analytics.byEvent}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="missing" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                <Bar dataKey="found" fill="#10b981" radius={[8, 8, 0, 0]} />
                <Bar dataKey="sos" fill="#ef4444" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card className="shadow-sm">
        <CardContent>
          <h2 className="font-bold text-slate-950">Resolution rate</h2>
          <div className="mt-6 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  innerRadius={70}
                  outerRadius={100}
                  dataKey="value"
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#e2e8f0" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-3xl font-black text-slate-950">
            {dashboard.analytics.resolutionRate}%
          </p>
          <p className="mt-1 text-center text-sm text-slate-500">
            Resolved cases and SOS requests
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function UsersPanel({
  users,
  events,
  updateUser,
  resetUserEventLock,
  deleteUser,
}) {
  const { user: currentUser } = useAuth();
  const [activeRoleTab, setActiveRoleTab] = useState("user");
  const [eventFilter, setEventFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFeedback, setActionFeedback] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [confirmationLoading, setConfirmationLoading] = useState(false);
  const [confirmationError, setConfirmationError] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!confirmation || confirmationLoading) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setConfirmation(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmation, confirmationLoading]);

  const roleLabels = {
    user: "User",
    committee: "Committee",
    admin: "Admin",
    checkin_staff: "Check-In Staff",
  };
  const roleCounts = {
    all: users.length,
    user: users.filter((user) => user.role === "user").length,
    committee: users.filter((user) => user.role === "committee").length,
    admin: users.filter((user) => user.role === "admin").length,
    checkin_staff: users.filter((user) => user.role === "checkin_staff").length,
  };
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((user) => {
    const matchesRole =
      activeRoleTab === "all" || user.role === activeRoleTab;
    const matchesSearch =
      !normalizedSearch ||
      [user.userCode, user.name, user.email].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(normalizedSearch),
      );
    const userEventId = user.eventId?._id || user.eventId || "";
    const matchesEvent =
      !eventFilter ||
      user.role === "admin" ||
      (user.role === "committee"
        ? events.some(
            (event) =>
              event._id === eventFilter &&
              event.committeeIds?.some(
                (committee) =>
                  String(committee?._id || committee) === String(user._id),
              ),
          )
        : user.role === "checkin_staff"
          ? events.some(
              (event) =>
                event._id === eventFilter &&
                event.checkInStaffIds?.some(
                  (staffId) =>
                    String(staffId?._id || staffId) === String(user._id),
                ),
            )
          : String(userEventId) === eventFilter);
    const matchesStatus =
      !statusFilter ||
      (statusFilter === "active" ? user.isActive : !user.isActive);
    return matchesRole && matchesSearch && matchesEvent && matchesStatus;
  });
  const clearFilters = () => {
    setSearchQuery("");
    setEventFilter("");
    setStatusFilter("");
    setActiveRoleTab("all");
  };
  const closeActionMenu = (event) => {
    event.currentTarget.closest("details")?.removeAttribute("open");
  };
  const openConfirmation = (event, user, action, role = null) => {
    closeActionMenu(event);
    setConfirmationError("");
    setConfirmation({ user, action, role });
  };
  const closeConfirmation = () => {
    if (confirmationLoading) return;
    setConfirmation(null);
    setConfirmationError("");
  };
  const handleConfirmAction = async () => {
    if (!confirmation || confirmationLoading) return;
    setConfirmationLoading(true);
    setConfirmationError("");
    setActionFeedback(null);
    try {
      const { action, role, user } = confirmation;
      let successMessage;
      if (action === "changeRole") {
        await updateUser(user, { role });
        setActiveRoleTab(role);
        successMessage = `${user.name}'s role was changed to ${roleLabels[role]}.`;
      } else if (action === "disable") {
        await updateUser(user, { isActive: false });
        successMessage = `${user.name}'s account was disabled.`;
      } else if (action === "enable") {
        await updateUser(user, { isActive: true });
        successMessage = `${user.name}'s account was enabled.`;
      } else if (action === "delete") {
        await deleteUser(user);
        successMessage = `${user.name}'s account was deleted.`;
      } else if (action === "resetEventLock") {
        await resetUserEventLock(user);
        successMessage = `Event switch lock reset for ${user.name}.`;
      }
      setConfirmation(null);
      setActionFeedback({
        type: "success",
        message: successMessage,
      });
    } catch (requestError) {
      setConfirmationError(requestError.message);
    } finally {
      setConfirmationLoading(false);
    }
  };

  const confirmationDetails = confirmation
    ? {
        changeRole: {
          title: "Change user role?",
          description: `Update ${confirmation.user.name}'s access and permissions.`,
          confirmLabel: "Change role",
          danger: false,
        },
        disable: {
          title: "Disable user?",
          description: "This account will no longer be able to sign in.",
          confirmLabel: "Disable user",
          danger: true,
        },
        enable: {
          title: "Enable user?",
          description: "This account will be able to sign in again.",
          confirmLabel: "Enable user",
          danger: false,
        },
        delete: {
          title: "Delete user?",
          description: "This permanently removes the account and cannot be undone.",
          confirmLabel: "Delete user",
          danger: true,
        },
        resetEventLock: {
          title: "Reset event switch lock?",
          description:
            "This user will be able to switch events immediately.",
          confirmLabel: "Reset lock",
          danger: false,
        },
      }[confirmation.action]
    : null;

  return (
    <>
      <Card className="shadow-sm">
        <CardContent className="p-0">
        <div className="space-y-4 border-b border-slate-100 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h2 className="font-bold text-slate-950">User management</h2>
            <div className="relative md:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by ID, name, or email"
                className="pl-10"
              />
            </div>
          </div>
          {actionFeedback && (
            <p
              role={actionFeedback.type === "error" ? "alert" : "status"}
              className={`text-sm ${
                actionFeedback.type === "error"
                  ? "text-red-600"
                  : "text-emerald-700"
              }`}
            >
              {actionFeedback.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by role">
            {[
              ["all", "All accounts"],
              ["user", "Users"],
              ["committee", "Committee"],
              ["admin", "Admins"],
              ["checkin_staff", "Check-In Staff"],
            ].map(([role, label]) => (
              <button
                key={role}
                type="button"
                role="tab"
                aria-selected={activeRoleTab === role}
                onClick={() => setActiveRoleTab(role)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  activeRoleTab === role
                    ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
                <span className="ml-2 text-xs opacity-75">
                  {roleCounts[role]}
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_12rem]">
            <Select
              aria-label="Filter users by event"
              value={eventFilter}
              onChange={(event) => setEventFilter(event.target.value)}
              className="h-10"
            >
              <option value="">All events</option>
              {events.map((event) => (
                <option key={event._id} value={event._id}>
                  {event.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter users by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-10"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </Select>
          </div>
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="app-table min-w-[900px]">
            <thead>
              <tr>
                {[
                  "Name",
                  "Email",
                  "Role",
                  "Event",
                  "Status",
                  "Created Date",
                  "Actions",
                ].map((item) => (
                  <th key={item} className="px-5 py-3">
                    {item}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((user) => {
                const isOwnAdmin =
                  currentUser?.role === "admin" &&
                  currentUser?._id === user._id;
                const userEventId = user.eventId?._id || user.eventId || "";
                const nextEventSwitchAt = Date.parse(
                  user.nextEventSwitchAt || "",
                );
                const hasFutureEventLock =
                  user.role === "user" &&
                  Number.isFinite(nextEventSwitchAt) &&
                  nextEventSwitchAt > now;

                return (
                <tr key={user._id}>
                  <td className="px-5 py-4 font-bold text-slate-900">
                    <div>{user.name}</div>
                    <div className="mt-1 font-mono text-xs font-normal text-slate-500">
                      {user.userCode || "-"}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{user.email}</td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        user.role === "admin"
                          ? "bg-violet-50 text-violet-700"
                          : user.role === "committee"
                            ? "bg-blue-50 text-blue-700"
                            : user.role === "checkin_staff"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {roleLabels[user.role] || user.role}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {user.role === "user" ? (
                      <Select
                        className="h-9"
                        value={userEventId}
                        onChange={(event) =>
                          updateUser(user, { eventId: event.target.value })
                        }
                      >
                        <option value="">None</option>
                        {events.map((event) => (
                          <option key={event._id} value={event._id}>
                            {event.name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="text-sm text-slate-600">
                        {user.role === "committee"
                          ? "Managed in Committees"
                          : user.role === "checkin_staff"
                            ? "Managed in Events"
                            : "All events"}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge
                      status={user.isActive ? "active" : "cancelled"}
                    />
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <details className="relative">
                      <summary className="w-fit cursor-pointer list-none rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                        Actions
                      </summary>
                      <div className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                        <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                          Change role
                        </p>
                        {["user", "committee", "checkin_staff", "admin"].map(
                          (role) => (
                            <button
                              key={role}
                              type="button"
                              disabled={isOwnAdmin || user.role === role}
                              onClick={(event) => {
                                if (
                                  user.role === role ||
                                  (currentUser?.role === "admin" &&
                                    currentUser?._id === user._id)
                                ) {
                                  closeActionMenu(event);
                                  return;
                                }
                                openConfirmation(event, user, "changeRole", role);
                              }}
                              className="block w-full rounded-md px-2 py-1.5 text-left text-sm capitalize text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {roleLabels[role]}
                            </button>
                          ),
                        )}
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={(event) => {
                            openConfirmation(
                              event,
                              user,
                              user.isActive ? "disable" : "enable",
                            );
                          }}
                          className={`block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${
                            user.isActive ? "text-red-600" : "text-slate-700"
                          }`}
                        >
                          {user.isActive ? "Disable" : "Enable"}
                        </button>
                        {hasFutureEventLock && (
                          <button
                            type="button"
                            onClick={(event) =>
                              openConfirmation(event, user, "resetEventLock")
                            }
                            className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-amber-700 hover:bg-amber-50"
                          >
                            Reset event lock
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isOwnAdmin}
                          onClick={(event) =>
                            openConfirmation(event, user, "delete")
                          }
                          className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Delete
                        </button>
                      </div>
                    </details>
                  </td>
                </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-sm text-slate-500"
                  >
                    <p>No accounts match these filters</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </Button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </CardContent>
      </Card>

      {/* Mobile user cards */}
      <div className="md:hidden space-y-3">
        {filteredUsers.map((user) => (
          <Card key={user._id} className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900 truncate">{user.name}</p>
                    <span className="shrink-0 font-mono text-xs text-slate-500">{user.userCode || "-"}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 break-all">{user.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      user.role === "admin" ? "bg-violet-50 text-violet-700"
                      : user.role === "committee" ? "bg-blue-50 text-blue-700"
                      : user.role === "checkin_staff" ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-700"
                    }`}>
                      {roleLabels[user.role] || user.role}
                    </span>
                    <StatusBadge status={user.isActive ? "active" : "cancelled"} />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">Created {formatDate(user.createdAt)}</p>
                </div>
                <details className="relative shrink-0">
                  <summary className="w-fit cursor-pointer list-none rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    Actions
                  </summary>
                  <div className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Change role</p>
                    {["user", "committee", "checkin_staff", "admin"].map((role) => (
                      <button key={role} type="button" disabled={user.role === role} onClick={(event) => { closeActionMenu(event); openConfirmation(event, user, "changeRole", role); }} className={`block w-full rounded-md px-2 py-1.5 text-left text-sm capitalize text-slate-700 hover:bg-slate-50 ${user.role === role ? "cursor-not-allowed opacity-40" : ""}`}>
                        {roleLabels[role]}
                      </button>
                    ))}
                    <div className="my-1 border-t border-slate-100" />
                    <button type="button" onClick={(event) => { openConfirmation(event, user, user.isActive ? "disable" : "enable"); }} className={`block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${user.isActive ? "text-red-600" : "text-slate-700"}`}> {user.isActive ? "Disable" : "Enable"} </button>
                    <button type="button" onClick={(event) => openConfirmation(event, user, "delete")} className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"> Delete </button>
                  </div>
                </details>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {confirmation && confirmationDetails && (
        <div
          className="fixed inset-0 z-[80] grid items-end bg-slate-950/55 backdrop-blur-[2px] sm:place-items-center sm:p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !confirmationLoading
            ) {
              closeConfirmation();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-confirmation-title"
            aria-describedby="user-confirmation-description"
            className="app-modal-panel max-h-[100dvh] w-full overflow-y-auto rounded-t-2xl p-6 sm:max-h-[92vh] sm:max-w-lg sm:rounded-2xl sm:p-7"
          >
            <div
              className={`grid size-11 place-items-center rounded-xl ${
                confirmationDetails.danger
                  ? "bg-red-50 text-red-600"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              {confirmation.action === "delete" ? (
                <Trash2 className="size-5" />
              ) : (
                <ShieldCheck className="size-5" />
              )}
            </div>
            <h2
              id="user-confirmation-title"
              className="mt-4 text-xl font-bold text-slate-950"
            >
              {confirmationDetails.title}
            </h2>
            <p
              id="user-confirmation-description"
              className="mt-2 text-sm leading-6 text-slate-600"
            >
              {confirmationDetails.description}
            </p>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-semibold text-slate-900">
                {confirmation.user.name}
              </p>
              <p className="mt-1 break-all text-sm text-slate-600">
                {confirmation.user.email}
              </p>
              {confirmation.action === "changeRole" && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-slate-600 ring-1 ring-slate-200">
                    {roleLabels[confirmation.user.role]}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    to
                  </span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">
                    {roleLabels[confirmation.role]}
                  </span>
                </div>
              )}
            </div>

            {confirmationError && (
              <p role="alert" className="mt-4 text-sm text-red-600">
                {confirmationError}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={confirmationLoading}
                onClick={closeConfirmation}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={confirmationLoading}
                onClick={handleConfirmAction}
                className={
                  confirmationDetails.danger
                    ? "bg-red-600 text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
                    : "bg-blue-600 text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700"
                }
              >
                {confirmationLoading && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                {confirmationLoading
                  ? "Working..."
                  : confirmationDetails.confirmLabel}
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function CommitteesPanel({ committees, events, assignCommittee }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {committees.map((committee) => (
        <Card key={committee._id} className="shadow-sm">
          <CardContent>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold text-slate-950">{committee.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{committee.email}</p>
              </div>
              <StatusBadge
                status={committee.isActive ? "active" : "cancelled"}
              />
            </div>
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Assigned events
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {committee.assignedEvents.length ? (
                  committee.assignedEvents.map((event) => (
                    <span
                      key={event._id}
                      className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700"
                    >
                      {event.name}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-slate-500">
                    No assigned events
                  </span>
                )}
              </div>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {events.map((event) => {
                const assigned = event.committeeIds?.some(
                  (item) => (item._id || item) === committee._id,
                );
                return (
                  <Button
                    key={event._id}
                    size="sm"
                    variant={assigned ? "secondary" : "outline"}
                    onClick={() =>
                      assignCommittee(
                        event,
                        committee._id,
                        assigned ? "remove" : "assign",
                      )
                    }
                  >
                    {assigned ? "Remove from" : "Assign to"} {event.name}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EventsPanel(props) {
  const {
    events,
    committees,
    checkInStaff,
    showEventForm,
    setShowEventForm,
    eventForm,
    setEventForm,
    editingEvent,
    setEditingEvent,
    setBanner,
    openEventForm,
    saveEvent,
    deleteEvent,
    updateEventStatus,
    assignCommittee,
    assignCheckInStaff,
  } = props;
  const { token } = useAuth();
  const [guestManagementEvent, setGuestManagementEvent] = useState(null);

  const setField = (field, value) =>
    setEventForm((current) => ({ ...current, [field]: value }));

  return (
    <section>
      <div className="mb-5 flex justify-end">
        <Button
          onClick={() => openEventForm()}
          className="min-h-[48px] px-4 sm:px-6 text-sm sm:text-base font-semibold whitespace-nowrap"
        >
          <Plus className="size-4 sm:size-5 shrink-0" />
          <span className="hidden sm:inline">Create event</span>
        </Button>
      </div>
      {showEventForm && (
        <form
          onSubmit={saveEvent}
          className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-950">
              {editingEvent ? "Edit event" : "Create event"}
            </h2>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowEventForm(false);
                setEditingEvent(null);
              }}
            >
              Close
            </Button>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <Input
              required
              placeholder="Event name"
              value={eventForm.name}
              onChange={(event) => setField("name", event.target.value)}
            />
            <Input
              required
              placeholder="Province"
              value={eventForm.province}
              onChange={(event) => setField("province", event.target.value)}
            />
            <Input
              required
              placeholder="District"
              value={eventForm.district}
              onChange={(event) => setField("district", event.target.value)}
            />
            <Input
              required
              placeholder="Venue"
              value={eventForm.venue}
              onChange={(event) => setField("venue", event.target.value)}
            />
            <Input
              required
              type="datetime-local"
              value={eventForm.startDate}
              onChange={(event) => setField("startDate", event.target.value)}
            />
            <Input
              required
              type="datetime-local"
              value={eventForm.endDate}
              onChange={(event) => setField("endDate", event.target.value)}
            />
            <Input
              required
              type="number"
              min="1"
              placeholder="Crowd capacity"
              value={eventForm.capacity}
              onChange={(event) => setField("capacity", event.target.value)}
            />
            <Select
              value={eventForm.status}
              onChange={(event) => setField("status", event.target.value)}
            >
              {["upcoming", "active", "completed"].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
            <label className="space-y-1.5 text-xs font-semibold text-slate-600">
              Visibility
              <Select
                aria-label="Event visibility"
                value={eventForm.visibility || "public"}
                onChange={(event) =>
                  setField("visibility", event.target.value)
                }
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </Select>
            </label>
            <label className="flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-sm font-semibold text-slate-500 shadow-sm">
              <ImagePlus className="size-4" />
              Banner image
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => setBanner(event.target.files[0] || null)}
              />
            </label>
            <Select
              multiple
              className="h-28"
              value={eventForm.committeeIds}
              onChange={(event) =>
                setField(
                  "committeeIds",
                  [...event.target.selectedOptions].map(
                    (option) => option.value,
                  ),
                )
              }
            >
              {committees.map((committee) => (
                <option key={committee._id} value={committee._id}>
                  {committee.name}
                </option>
              ))}
            </Select>
            <Textarea
              className="md:col-span-2"
              placeholder="Description"
              value={eventForm.description}
              onChange={(event) => setField("description", event.target.value)}
            />
          </div>
          <div className="mt-6 flex justify-end">
            <Button
              type="submit"
              className="min-h-[48px] px-4 sm:px-6 text-sm sm:text-base font-semibold whitespace-nowrap"
            >
              {editingEvent ? "Save changes" : "Create event"}
            </Button>
          </div>
        </form>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        {events.map((event) => (
          <Card key={event._id} className="overflow-hidden shadow-sm">
            {event.banner?.url ? (
              <img
                src={event.banner.url}
                alt=""
                className="h-32 w-full object-cover"
              />
            ) : (
              <div className="h-32 w-full flex items-center justify-center bg-slate-100 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-400">No banner uploaded</span>
              </div>
            )}
            <CardContent>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">
                    {event.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {event.venue}, {event.district}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <StatusBadge status={event.status} />
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      event.visibility === "private"
                        ? "bg-violet-50 text-violet-700"
                        : "bg-sky-50 text-sky-700"
                    }`}
                  >
                    {event.visibility === "private" ? "Private" : "Public"}
                  </span>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                {event.description || "No description yet."}
              </p>
              <div className="mt-5 grid gap-2 text-xs font-semibold text-slate-500 sm:grid-cols-3">
                <span>Start {formatDate(event.startDate)}</span>
                <span>End {formatDate(event.endDate)}</span>
                <span>
                  {new Intl.NumberFormat().format(event.capacity)} capacity
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 sm:grid sm:grid-cols-4 sm:gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEventForm(event)}
                  className="sm:col-span-1"
                >
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
                {event.visibility === "private" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setGuestManagementEvent(event)}
                    className="sm:col-span-1"
                  >
                    <UsersRound className="size-3.5" />
                    Manage guests
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateEventStatus(
                      event,
                      event.status === "active" ? "completed" : "active",
                    )
                  }
                  className="sm:col-span-1"
                >
                  {event.status === "active" ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => deleteEvent(event)}
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
              </div>
              <div className="mt-5 border-t border-slate-100 pt-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Committee assignments
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {committees.map((committee) => {
                    const assigned = event.committeeIds?.some(
                      (item) => (item._id || item) === committee._id,
                    );
                    return (
                      <Button
                        key={committee._id}
                        size="sm"
                        variant={assigned ? "secondary" : "outline"}
                        onClick={() =>
                          assignCommittee(
                            event,
                            committee._id,
                            assigned ? "remove" : "assign",
                          )
                        }
                      >
                        {committee.name}
                      </Button>
                    );
                  })}
                </div>
              </div>
              {event.visibility === "private" && (
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Check-In Staff
                  </p>
                  {checkInStaff.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">
                      No Check-In Staff users are available.
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {checkInStaff.map((staff) => {
                          const assigned = event.checkInStaffIds?.some(
                            (item) =>
                              String(item?._id || item) ===
                              String(staff._id),
                          );
                          return (
                            <Button
                              key={staff._id}
                              type="button"
                              size="sm"
                              variant={assigned ? "secondary" : "outline"}
                              aria-pressed={assigned}
                              title={staff.email}
                              onClick={() =>
                                assignCheckInStaff(
                                  event,
                                  staff._id,
                                  assigned ? "remove" : "assign",
                                )
                              }
                            >
                              {staff.name}
                              {assigned ? " · Assigned" : ""}
                            </Button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        Assigned staff are highlighted. Select a name to
                        assign or remove access.
                      </p>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      {guestManagementEvent && (
        <GuestManagementDialog
          event={guestManagementEvent}
          token={token}
          onClose={() => setGuestManagementEvent(null)}
        />
      )}
    </section>
  );
}

export default AdminDashboard;
