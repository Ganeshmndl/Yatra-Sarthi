import { CalendarDays, MapPin, ShieldCheck, UserRound } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import NotificationBell from "@/components/NotificationBell";
import UserEventSwitcher from "@/components/UserEventSwitcher";
import useAuth from "@/hooks/useAuth";
import { getDashboardPath } from "@/lib/auth";
import { getRoleNavigation } from "@/lib/roleNavigation";

function DashboardLayout({ title, description }) {
  const { selectedEvent, user } = useAuth();

  return (
    <AppLayout
      headerProps={{
        brandTo: getDashboardPath(user.role),
        links: getRoleNavigation(user.role),
        roleLabel: `${user.role} account`,
        controls: () => (
          <div className="grid w-full gap-2 xl:flex xl:w-auto xl:items-center">
            {user.role === "user" && <UserEventSwitcher />}
            {["user", "committee"].includes(user.role) && <NotificationBell />}
          </div>
        ),
      }}
    >
      <section className="app-container py-12">
        <div className="app-card p-6 sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">
                {user.role} account
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#111827]">
                {title}
              </h1>
              <p className="mt-3 max-w-2xl leading-7 text-[#64748B]">
                {description}
              </p>
            </div>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <ShieldCheck className="size-7" />
            </span>
          </div>

          <div className="mt-9 rounded-2xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center gap-3">
              <UserRound className="size-5 text-brand-600" />
              <div className="min-w-0">
                <p className="truncate font-bold text-[#111827]">{user.name}</p>
                <p className="truncate text-sm text-[#64748B]">{user.email}</p>
              </div>
            </div>
          </div>

          {selectedEvent && (
            <div className="mt-6 grid gap-3 rounded-2xl border border-blue-100 bg-brand-50 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">
                  Selected event
                </p>
                <p className="mt-1 truncate font-bold text-[#111827]">
                  {selectedEvent.name}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm text-[#64748B]">
                  <MapPin className="size-4 shrink-0" />
                  {selectedEvent.venue}, {selectedEvent.district}
                </p>
              </div>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                <CalendarDays className="size-4 text-brand-600" />
                {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
                  new Date(selectedEvent.date),
                )}
              </p>
            </div>
          )}
        </div>
      </section>
    </AppLayout>
  );
}

export default DashboardLayout;
