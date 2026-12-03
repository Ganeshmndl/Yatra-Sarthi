import {
  BarChart3,
  CalendarDays,
  HeartHandshake,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import useAuth from "@/hooks/useAuth";

function AdminLayout({
  activeTab,
  setActiveTab,
  title,
  description,
  children,
}) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const tabs = [
    ["overview", "Overview", BarChart3],
    ["users", "Users", UsersRound],
    ["committees", "Committees", ShieldCheck],
    ["events", "Events", CalendarDays],
    ["map-locations", "Map Locations", MapPin],
    ["analytics", "Analytics", Settings],
  ];

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const tabButtons = (
    <>
      {tabs.map(([key, label, Icon]) => (
        <button
          key={key}
          onClick={() => {
            setActiveTab(key);
          }}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
            activeTab === key
              ? "bg-slate-100 text-slate-950"
              : "text-slate-500 hover:text-slate-950"
          }`}
        >
          <Icon className="size-4" />
          {label}
        </button>
      ))}
    </>
  );

  return (
    <main className="w-full min-h-screen bg-[#f7f8fa]">
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="flex h-16 w-full items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setActiveTab("overview")}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-slate-950 text-white">
              <HeartHandshake className="size-4" />
            </span>
            <span className="font-extrabold tracking-tight">
              Yatra Saarthi Admin
            </span>
          </button>
          <nav className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto">
            {tabButtons}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="max-w-20 truncate whitespace-nowrap rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-600 sm:max-w-40 sm:px-3">
              {user.name}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              aria-label="Logout"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <div className="w-full px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            Platform administration
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.04em] text-slate-950">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm text-slate-500">{description}</p>
          )}
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

export default AdminLayout;
