import {
  BarChart3,
  CalendarDays,
  MapPin,
  Settings,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import AppLayout from "@/components/AppLayout";
import NotificationBell from "@/components/NotificationBell";

function AdminLayout({
  activeTab,
  setActiveTab,
  title,
  description,
  children,
}) {
  const tabs = [
    ["overview", "Overview", BarChart3],
    ["users", "Users", UsersRound],
    ["committees", "Committees", ShieldCheck],
    ["events", "Events", CalendarDays],
    ["map-locations", "Map Locations", MapPin],
    ["analytics", "Analytics", Settings],
  ];
  const links = tabs.map(([key, label, icon]) => ({
    label,
    icon,
    active: activeTab === key,
    onClick: () => setActiveTab(key),
  }));

  return (
    <AppLayout
      headerProps={{
        brandTo: "/admin/dashboard",
        links,
        roleLabel: "Administration",
        controls: () => (
          <div className="flex justify-end">
            <NotificationBell />
          </div>
        ),
      }}
    >
      <div className="app-container py-8 sm:py-10">
        <div>
          <p className="text-sm font-semibold text-[#64748B]">
            Platform administration
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.04em] text-[#111827]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm text-[#64748B]">{description}</p>
          )}
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </AppLayout>
  );
}

export default AdminLayout;
