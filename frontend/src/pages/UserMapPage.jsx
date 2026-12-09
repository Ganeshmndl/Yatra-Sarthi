import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  CircleMarker,
  Polygon,
  useMap,
} from "react-leaflet";
import {
  Crosshair,
  LoaderCircle,
  MapPin,
  Search,
  Navigation,
} from "lucide-react";
import { useEffect, useState, useRef, useMemo } from "react";
import UserModuleLayout from "../components/UserModuleLayout";
import useAuth from "../hooks/useAuth";
import { apiRequest } from "../lib/api";
import L from "leaflet";
import { LOCATION_META, getLocationIcon } from "../lib/mapIcons";

const getDistanceMeters = (first, second) => {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(second[0] - first[0]);
  const longitudeDifference = toRadians(second[1] - first[1]);
  const firstLatitude = toRadians(first[0]);
  const secondLatitude = toRadians(second[0]);
  const haversine = Math.min(1, Math.max(0,
    Math.sin(latitudeDifference / 2) ** 2 +
      Math.cos(firstLatitude) *
        Math.cos(secondLatitude) *
        Math.sin(longitudeDifference / 2) ** 2,
  ));
  return (
    6371000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
};

const formatDistance = (distanceMeters) =>
  distanceMeters < 1000
    ? `${Math.round(distanceMeters)} m`
    : `${(distanceMeters / 1000).toFixed(1)} km`;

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

function UserMapPage() {
  const { token, selectedEvent } = useAuth();
  const [locations, setLocations] = useState([]);
  const [boundaryPoints, setBoundaryPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeLocationId, setActiveLocationId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const markerRefs = useRef({});
  const cardRefs = useRef({});
  const mapRef = useRef(null);

  useEffect(() => {
    if (!selectedEvent?._id) {
      setLocations([]);
      setBoundaryPoints([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLocations([]);
    setBoundaryPoints([]);
    setActiveLocationId(null);
    markerRefs.current = {};
    setLoading(true);

    Promise.allSettled([
      apiRequest(`/map/event/${selectedEvent._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      apiRequest(`/events/${selectedEvent._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
      .then(([locationsResult, eventResult]) => {
        if (!active) return;

        if (locationsResult.status === "fulfilled") {
          setLocations(locationsResult.value.locations || []);
        } else {
          console.error(locationsResult.reason);
        }

        if (eventResult.status === "fulfilled") {
          const points = eventResult.value.event?.boundaryPoints;
          setBoundaryPoints(Array.isArray(points) ? points : []);
        } else {
          console.error(eventResult.reason);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedEvent?._id, token]);

  const filteredLocations = useMemo(() => {
    const matches = locations.filter((loc) => {
      const matchesSearch = loc.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const typeLabel = LOCATION_META[loc.type]?.label || "Location";
      const matchesFilter =
        activeFilter === "All" || typeLabel === activeFilter;
      return matchesSearch && matchesFilter;
    });
    if (!userLocation) return matches;

    return matches
      .map((loc) => ({
        ...loc,
        distanceMeters: getDistanceMeters(userLocation, [
          Number(loc.latitude),
          Number(loc.longitude),
        ]),
      }))
      .sort((first, second) => first.distanceMeters - second.distanceMeters);
  }, [locations, searchQuery, activeFilter, userLocation]);

  const filterCounts = useMemo(() => {
    const counts = { All: locations.length };
    Object.values(LOCATION_META).forEach((meta) => {
      counts[meta.label] = 0;
    });
    locations.forEach((loc) => {
      const label = LOCATION_META[loc.type]?.label || "Location";
      if (counts[label] !== undefined) {
        counts[label]++;
      }
    });
    return counts;
  }, [locations]);

  const handleLocationClick = (location) => {
    setActiveLocationId(location._id);
    const marker = markerRefs.current[location._id];
    if (marker) {
      const map = marker._map;
      map.flyTo([location.latitude, location.longitude], 16);
      marker.openPopup();
    }
  };

  const locateUser = () => {
    if (isLocating) return;

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("Your location is unavailable in this browser.");
      return;
    }

    setLocationError("");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const currentLocation = [coords.latitude, coords.longitude];
        setUserLocation(currentLocation);
        mapRef.current?.flyTo(currentLocation, 16);
        setIsLocating(false);
      },
      (error) => {
        if (error.code === 1) {
          setLocationError(
            "Location permission was denied. Allow location access in your browser and try again.",
          );
        } else if (error.code === 3) {
          setLocationError("Location update timed out. Please try again.");
        } else {
          setLocationError(
            "Your location is unavailable. Check your device location settings and try again.",
          );
        }
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  if (!selectedEvent?._id) {
    return (
      <UserModuleLayout
        title="Event Map"
        description="View event infrastructure"
      >
        <p className="py-8 text-center text-slate-500">
          Select an event to view the map
        </p>
      </UserModuleLayout>
    );
  }

  if (loading) {
    return (
      <UserModuleLayout
        title="Event Map"
        description="View event infrastructure"
      >
        <div className="grid min-h-[500px] place-items-center">
          <LoaderCircle className="size-7 animate-spin text-brand-600" />
        </div>
      </UserModuleLayout>
    );
  }

  return (
    <UserModuleLayout title="Event Map" description="View event infrastructure">
      <div className="flex flex-col gap-4">
        {/* Legend and Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap gap-4">
            {Object.entries(LOCATION_META).map(([key, meta]) => (
              <div key={key} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="text-xs font-medium text-slate-600">
                  {meta.label}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search locations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
              />
            </div>
            <button
              type="button"
              onClick={locateUser}
              disabled={isLocating}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-brand-500 disabled:cursor-wait disabled:opacity-60"
            >
              {isLocating ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <MapPin className="size-4" />
              )}
              {isLocating ? "Updating location..." : "Use my location"}
            </button>
            {locationError && (
              <p className="w-full text-sm text-red-600" role="status">
                {locationError}
              </p>
            )}
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {["All", ...Object.values(LOCATION_META).map((m) => m.label)].map(
            (label) => (
              <button
                key={label}
                onClick={() => setActiveFilter(label)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                  activeFilter === label
                    ? "bg-brand-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:border-brand-500"
                }`}
              >
                {label} ({filterCounts[label] || 0})
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          <div className="xl:col-span-1">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm h-[600px] flex flex-col">
              <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <MapPin className="size-4" />
                Locations ({filteredLocations.length})
              </h3>
              <div className="space-y-2 overflow-y-auto pr-2 custom-scrollbar">
                {filteredLocations.map((loc) => (
                  <button
                    key={loc._id}
                    ref={(el) => (cardRefs.current[loc._id] = el)}
                    onClick={() => handleLocationClick(loc)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      activeLocationId === loc._id
                        ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500"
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
                    {userLocation && (
                      <p className="text-xs text-slate-600 mt-1 pl-6">
                        {formatDistance(loc.distanceMeters)} away
                      </p>
                    )}
                  </button>
                ))}
                {filteredLocations.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-8">
                    No locations found
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="xl:col-span-3">
            <div className="h-[600px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative isolate z-0">
              <MapContainer
                key={selectedEvent._id}
                ref={mapRef}
                center={[19.9975, 73.7898]}
                zoom={16}
                style={{ height: "100%", width: "100%" }}
              >
                <MapBoundsController
                  locations={locations}
                  boundaryPoints={boundaryPoints}
                />
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {boundaryPoints.length >= 3 && (
                  <Polygon
                    positions={boundaryPoints.map((point) => [
                      Number(point.latitude),
                      Number(point.longitude),
                    ])}
                    pathOptions={{
                      color: "#2563eb",
                      dashArray: "6 8",
                      fill: false,
                      weight: 2,
                    }}
                  />
                )}
                {filteredLocations.map((loc) => (
                  <Marker
                    key={loc._id}
                    ref={(el) => (markerRefs.current[loc._id] = el)}
                    position={[loc.latitude, loc.longitude]}
                    icon={getLocationIcon(loc.type, activeLocationId === loc._id)}
                    eventHandlers={{
                      click: () => {
                        setActiveLocationId(loc._id);
                        cardRefs.current[loc._id]?.scrollIntoView({
                          behavior: "smooth",
                          block: "nearest",
                        });
                      },
                    }}
                  >
                    <Popup>
                      <div className="min-w-[200px] p-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xl">
                            {LOCATION_META[loc.type]?.emoji || "📍"}
                          </span>
                          <div>
                            <p className="font-bold text-slate-900 leading-tight">
                              {loc.name}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                              {LOCATION_META[loc.type]?.label || "Location"}
                            </p>
                          </div>
                        </div>
                        {loc.description && (
                          <p className="text-xs text-slate-600 mb-3 bg-slate-50 p-2 rounded-lg border border-slate-100">
                            {loc.description}
                          </p>
                        )}
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-2 w-full py-2 bg-brand-600 !text-white rounded-lg text-xs font-semibold hover:bg-brand-700 hover:!text-white transition-colors no-underline"
                        >
                          <Navigation className="size-3" />
                          Get Directions
                        </a>
                      </div>
                    </Popup>
                  </Marker>
                ))}
                {userLocation && (
                  <CircleMarker
                    center={userLocation}
                    radius={8}
                    pathOptions={{
                      color: "#1d4ed8",
                      fillColor: "#3b82f6",
                      fillOpacity: 1,
                      weight: 2,
                    }}
                  >
                    <Popup>Your location</Popup>
                  </CircleMarker>
                )}
              </MapContainer>
              <button
                type="button"
                onClick={locateUser}
                disabled={isLocating}
                title="Update my location"
                aria-label="Update my location"
                className="absolute bottom-10 left-4 z-[1001] grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md transition-colors hover:bg-slate-50 hover:text-brand-600 disabled:cursor-wait disabled:opacity-60"
              >
                {isLocating ? (
                  <LoaderCircle className="size-5 animate-spin" />
                ) : (
                  <Crosshair className="size-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </UserModuleLayout>
  );
}

export default UserMapPage;
