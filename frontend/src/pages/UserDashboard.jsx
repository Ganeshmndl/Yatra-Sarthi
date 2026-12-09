import {
  ArrowRight,
  ChevronRight,
  FileSearch,
  HandHeart,
  Plus,
  Siren,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "@/components/StatusBadge";
import UserModuleLayout from "@/components/UserModuleLayout";
import { Card, CardContent } from "@/components/ui/card";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

const endpoints = [
  ["/missing-reports", "reports", "Missing report"],
  ["/found-reports", "reports", "Found report"],
  ["/family-members", "members", "Family member"],
  ["/sos-requests", "requests", "SOS request"],
];

function UserDashboard() {
  const { token } = useAuth();
  const [data, setData] = useState([[], [], [], []]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all(
      endpoints.map(([path, key]) =>
        apiRequest(path, { headers: { Authorization: `Bearer ${token}` } }).then(
          (response) => response[key],
        ),
      ),
    )
      .then(setData)
      .finally(() => setLoading(false));
  }, [token]);

  const [missing, found, family, sos] = data;
  const activeSOS = sos.filter((request) =>
    ["active", "responding"].includes(request.status),
  ).length;
  const activities = useMemo(
    () =>
      endpoints
        .flatMap(([, , label], index) =>
          data[index].map((item) => ({ ...item, label })),
        )
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 6),
    [data],
  );

  const statCards = [
    { label: "Missing reports", value: missing.length, Icon: FileSearch, iconColor: "text-amber-600", iconBg: "bg-amber-50", to: "/user/reports" },
    { label: "Found reports", value: found.length, Icon: HandHeart, iconColor: "text-emerald-600", iconBg: "bg-emerald-50", to: "/user/reports" },
    { label: "Family members", value: family.length, Icon: UsersRound, iconColor: "text-blue-600", iconBg: "bg-blue-50", to: "/user/family" },
    { label: "Active SOS", value: activeSOS, Icon: Siren, iconColor: "text-red-600", iconBg: "bg-red-50", to: "/user/sos" },
  ];

  const StatCard = ({ label, value, Icon, iconColor, iconBg, to, loading }) => (
    <Link to={to} className="block">
      <Card className="shadow-sm hover:shadow-md transition-shadow cursor-pointer min-h-[120px]">
        <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 sm:p-5">
          <div className="flex flex-col flex-1 min-w-0">
            <p className="text-sm leading-tight font-semibold text-slate-500 truncate">{label}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              {loading ? "..." : value}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`grid size-9 sm:size-10 place-items-center rounded-xl ${iconBg}`}>
              <Icon className={`size-4 sm:size-5 ${iconColor}`} />
            </span>
            <ChevronRight className="hidden sm:block size-5 text-slate-300 shrink-0" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );

  return (
    <UserModuleLayout
      title="Overview"
      description="Manage safety reports and keep your family connected."
      actions={
        <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
          <Link
            to="/user/missing/new"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 sm:px-5 text-sm sm:text-base font-semibold text-white whitespace-nowrap shadow-sm hover:bg-slate-800 transition-colors"
          >
            <Plus className="size-4 sm:size-5 shrink-0" />
            New report
          </Link>
          <Link
            to="/user/sos"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 sm:px-5 text-sm sm:text-base font-semibold text-white whitespace-nowrap shadow-sm hover:bg-red-700 transition-colors"
          >
            <Siren className="size-4 sm:size-5 shrink-0" />
            SOS
          </Link>
        </div>
      }
    >
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} loading={loading} />
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <Card className="shadow-sm">
          <CardContent className="p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="font-bold text-slate-950">Recent activity</h2>
                <p className="mt-1 text-xs text-slate-500">Latest updates for this event</p>
              </div>
              <Link to="/user/reports" className="text-xs font-bold text-brand-600">
                View all
              </Link>
            </div>
            {activities.length ? (
              <div className="divide-y divide-slate-100">
                {activities.map((item) => (
                  <div key={`${item.label}-${item._id}`} className="flex items-center gap-4 px-6 py-4">
                    <span className="size-2 rounded-full bg-brand-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {item.name || item.location || item.helpDesk || item.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.label} · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.createdAt))}
                      </p>
                    </div>
                    <StatusBadge status={item.label.includes("SOS") ? item.status : item.reviewStatus} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-6 py-14 text-center text-sm text-slate-500">
                Your recent activity will appear here.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-6">
            <h2 className="font-bold text-slate-950">Quick actions</h2>
            <div className="mt-5 space-y-3">
              {[
                ["/user/missing/new", "Report a missing person", FileSearch],
                ["/user/found/new", "Report a found person", HandHeart],
                ["/user/family", "Add family member", UsersRound],
                ["/user/sos", "Request emergency help", Siren],
              ].map(([to, label, Icon]) => (
                <Link
                  key={to}
                  to={to}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-sm font-semibold text-slate-700 transition hover:border-brand-200 hover:bg-brand-50"
                >
                  <Icon className="size-4 text-brand-600" />
                  <span className="flex-1">{label}</span>
                  <ArrowRight className="size-4 text-slate-400" />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </UserModuleLayout>
  );
}

export default UserDashboard;
