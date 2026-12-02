import L from "leaflet";

export const LOCATION_META = {
  help_desk: {
    label: "Help Desk",
    emoji: "ℹ️",
    color: "#2563eb",
  },
  medical: {
    label: "Medical",
    emoji: "✚",
    color: "#16a34a",
  },
  lost_found: {
    label: "Lost & Found",
    emoji: "📦",
    color: "#d97706",
  },
  volunteer_point: {
    label: "Volunteer Point",
    emoji: "👥",
    color: "#7c3aed",
  },
  sos_point: {
    label: "SOS Point",
    emoji: "🆘",
    color: "#dc2626",
  },
  fallback: {
    label: "Location",
    emoji: "📍",
    color: "#334155",
  },
};

export const getLocationIcon = (type, isActive = false) => {
  const meta = LOCATION_META[type] || LOCATION_META.fallback;
  
  return L.divIcon({
    html: `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        background-color: ${meta.color};
        border: ${isActive ? "3px solid black" : "2px solid white"};
        border-radius: 50%;
        box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
        font-size: 18px;
        transition: all 0.2s;
      ">
        ${meta.emoji}
      </div>
    `,
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
};
