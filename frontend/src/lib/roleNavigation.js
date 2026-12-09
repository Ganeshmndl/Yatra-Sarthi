import {
  CalendarDays,
  FileSearch,
  FileText,
  GitCompareArrows,
  Home,
  MapPin,
  ShieldCheck,
  Siren,
  UsersRound,
} from "lucide-react";

const navigationByRole = {
  user: [
    ["/user/dashboard", "Overview", Home],
    ["/select-event", "Events", CalendarDays],
    ["/user/reports", "My reports", FileText],
    ["/user/family", "Family", UsersRound],
    ["/user/sos", "SOS", Siren],
    ["/user/map", "Map", MapPin],
  ],
  committee: [
    ["/committee/dashboard", "Overview", Home],
    ["/committee/reports", "Reports", FileSearch],
    ["/committee/match-center", "Match center", GitCompareArrows],
    ["/committee/matches", "Matched cases", ShieldCheck],
    ["/committee/sos", "SOS center", Siren],
    ["/committee/map", "Map", MapPin],
  ],
};

function getRoleNavigation(role) {
  return (navigationByRole[role] || []).map(([to, label, icon]) => ({
    to,
    label,
    icon,
  }));
}

export { getRoleNavigation };
