import {
  MapContainer,
  TileLayer,
  Marker,
  Polygon,
  Popup,
  useMap,
} from "react-leaflet";
import { LoaderCircle, MapPin } from "lucide-react";
import { useContext, useEffect, useState, useRef } from "react";
import CommitteeLayout from "../components/CommitteeLayout";
import {
  CommitteeEventContext,
  CommitteeEventProvider,
} from "../context/CommitteeEventContext";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import { Card, CardContent } from "../components/ui/card";
import L from "leaflet";
import { LOCATION_META, getLocationIcon } from "../lib/mapIcons";

function MapBoundsController({ locations, boundaryPoints }) {
  const map = useMap();

  useEffect(() => {
    const positions = [
      ...locations.map((location) => [
        Number(location.latitude),
        Number(location.longitude),
      ]),
      ...boundaryPoints.map((point) => [
        Number(point.latitude),
        Number(point.longitude),
      ]),
    ].filter(([latitude, longitude]) =>
      Number.isFinite(latitude) && Number.isFinite(longitude),
    );

    if (positions.length === 0) return;

    if (positions.length === 1) {
      map.setView(positions[0], 16);
    } else {
      map.fitBounds(L.latLngBounds(positions), { padding: [50, 50] });
    }
  }, [boundaryPoints, locations, map]);

  return null;
}

function CommitteeMapPage() {
  return (
    <CommitteeEventProvider>
      <CommitteeMapContent />
    </CommitteeEventProvider>
  );
}

function CommitteeMapContent() {
  const { token } = useAuth();
  const {
    committeeEvents,
    committeeEventId,
    loading: eventsLoading,
    error: eventsError,
  } = useContext(CommitteeEventContext);
  const [locations, setLocations] = useState([]);
  const [eventBoundary, setEventBoundary] = useState({
    eventId: "",
    points: [],
  });
  const [locationsEventId, setLocationsEventId] = useState("");
  const [activeLocationId, setActiveLocationId] = useState(null);
  const [counts, setCounts] = useState({
    missing: 0,
    found: 0,
    sos: 0,
    matches: 0,
  });
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const markerRefs = useRef({});
  const visibleBoundaryPoints =
    eventBoundary.eventId === committeeEventId ? eventBoundary.points : [];
  const visibleLocations =
    locationsEventId === committeeEventId ? locations : [];
  const visibleCounts =
    locationsEventId === committeeEventId
      ? counts
      : { missing: 0, found: 0, sos: 0, matches: 0 };

  useEffect(() => {
    setLocations([]);
    setActiveLocationId(null);
    markerRefs.current = {};
    setCounts({ missing: 0, found: 0, sos: 0, matches: 0 });
    setDataError("");

    if (eventsLoading || eventsError || !committeeEventId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    Promise.all([
      apiRequest(`/map/event/${committeeEventId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      apiRequest(
        `/committee/dashboard?eventId=${encodeURIComponent(committeeEventId)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      ),
    ])
      .then(([locationsData, dashboardData]) => {
        if (!active) return;
        setLocations(locationsData.locations);
        setLocationsEventId(committeeEventId);
        const kpis = dashboardData.kpis ?? {};
        setCounts({
          missing: kpis.openReports ?? 0,
          found: kpis.resolvedCases ?? 0,
          sos: kpis.sosRequests ?? 0,
          matches: kpis.matchedCases ?? 0,
        });
      })
      .catch((error) => {
        if (active) setDataError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [committeeEventId, eventsError, eventsLoading, token]);

  useEffect(() => {
    let active = true;
    setEventBoundary({ eventId: "", points: [] });

    if (eventsLoading || eventsError || !committeeEventId) {
      return () => {
        active = false;
      };
    }

    apiRequest(`/events/${committeeEventId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((data) => {
        if (!active) return;
        const points = Array.isArray(data.event?.boundaryPoints)
          ? data.event.boundaryPoints.reduce((validPoints, point) => {
              const latitude = Number(point?.latitude);
              const longitude = Number(point?.longitude);
              if (
                Number.isFinite(latitude) &&
                latitude >= -90 &&
                latitude <= 90 &&
                Number.isFinite(longitude) &&
                longitude >= -180 &&
                longitude <= 180
              ) {
                validPoints.push({ latitude, longitude });
              }
              return validPoints;
            }, [])
          : [];
        setEventBoundary({ eventId: committeeEventId, points });
      })
      .catch((error) => {
        if (active) console.error(error);
      });

    return () => {
      active = false;
    };
  }, [committeeEventId, eventsError, eventsLoading, token]);

  const handleLocationClick = (location) => {
    setActiveLocationId(location._id);
    const marker = markerRefs.current[location._id];
    if (marker) {
      const map = marker._map;
      map.flyTo([location.latitude, location.longitude], 16);
      marker.openPopup();
    }
  };

  if (eventsLoading) {
    return (
      <CommitteeLayout title="Event Map" description="View event infrastructure">
        <div className="grid min-h-[500px] place-items-center">
          <LoaderCircle className="size-7 animate-spin text-brand-600" />
        </div>
      </CommitteeLayout>
    );
  }

  if (eventsError) {
    return (
      <CommitteeLayout title="Event Map" description="View event infrastructure" />
    );
  }

  if (!eventsError && committeeEvents.length === 0) {
    return (
      <CommitteeLayout title="Event Map" description="View event infrastructure">
        <p className="py-8 text-center text-slate-500">
          No events assigned to you yet
        </p>
      </CommitteeLayout>
    );
  }

  if (loading) {
    return (
      <CommitteeLayout
        title="Event Map"
        description="View event infrastructure"
      >
        <div className="grid min-h-[500px] place-items-center">
          <LoaderCircle className="size-7 animate-spin text-brand-600" />
        </div>
      </CommitteeLayout>
    );
  }

  return (
    <CommitteeLayout
      title="Event Map"
      description="View event infrastructure"
    >
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-slate-500">
              Open Reports
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {visibleCounts.missing}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-slate-500">
              Resolved Cases
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {visibleCounts.found}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-slate-500">SOS Requests</p>
            <p className="text-2xl font-bold text-slate-900">
              {visibleCounts.sos}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-slate-500">
              Matched Cases
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {visibleCounts.matches}
            </p>
          </CardContent>
        </Card>
      </div>

      {dataError && (
        <p className="mb-4 text-sm text-red-600" role="alert">
          {dataError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <div className="xl:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-[600px] overflow-y-auto">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              <MapPin className="size-4 inline mr-2" />
              Locations
            </h3>
            <div className="space-y-2">
              {visibleLocations.map((loc) => (
                <button
                  key={loc._id}
                  onClick={() => handleLocationClick(loc)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    locationsEventId === committeeEventId &&
                    activeLocationId === loc._id
                      ? "border-brand-500 bg-brand-50/50"
                      : "border-slate-100 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <span>{LOCATION_META[loc.type]?.emoji || "📍"}</span>
                    {loc.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 pl-6">
                    {LOCATION_META[loc.type]?.label || "Location"}
                  </p>
                </button>
              ))}
              {visibleLocations.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-4">
                  No locations available
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="xl:col-span-3">
          <div className="h-[600px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative isolate z-0">
            <MapContainer
              center={[19.9975, 73.7898]}
              zoom={16}
              style={{ height: "100%", width: "100%" }}
            >
              <MapBoundsController
                locations={visibleLocations}
                boundaryPoints={visibleBoundaryPoints}
              />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {visibleBoundaryPoints.length >= 3 && (
                <Polygon
                  positions={visibleBoundaryPoints.map((point) => [
                    point.latitude,
                    point.longitude,
                  ])}
                  pathOptions={{
                    color: "#2563eb",
                    fillOpacity: 0,
                    dashArray: "6 8",
                    weight: 2,
                  }}
                />
              )}
              {visibleLocations.map((loc) => (
                <Marker
                  key={loc._id}
                  ref={(el) => (markerRefs.current[loc._id] = el)}
                  position={[loc.latitude, loc.longitude]}
                  icon={getLocationIcon(loc.type)}
                >
                  <Popup>
                    <div className="min-w-[150px]">
                      <p className="font-bold text-slate-900">
                        {LOCATION_META[loc.type]?.emoji || "📍"} {loc.name}
                      </p>
                      <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">
                        {LOCATION_META[loc.type]?.label || "Location"}
                      </p>
                      {loc.description && (
                        <p className="mt-2 text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                          {loc.description}
                        </p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>
      </div>
    </CommitteeLayout>
  );
}

export default CommitteeMapPage;
