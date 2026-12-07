import NotificationBell from "@/components/NotificationBell";
import AppLayout from "@/components/AppLayout";
import UserEventSwitcher from "@/components/UserEventSwitcher";
import useAuth from "@/hooks/useAuth";
import { getRoleNavigation } from "@/lib/roleNavigation";

function UserModuleLayout({ title, description, actions, children }) {
  const { user } = useAuth();

  return (
    <AppLayout
      headerProps={{
        brandTo: "/user/dashboard",
        links: getRoleNavigation("user"),
        roleLabel: "User navigation",
        controls: () => (
          <div className="grid w-full gap-2 xl:flex xl:w-auto xl:items-center">
            <UserEventSwitcher />
            <div className="flex justify-end">
              <NotificationBell />
            </div>
          </div>
        ),
      }}
    >
      <div className="app-container py-8 sm:py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#64748B]">
              Welcome back, {user?.name?.split(" ")[0] || "there"}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.04em] text-[#111827]">
              {title}
            </h1>
            {description && (
              <p className="mt-2 text-sm text-[#64748B]">{description}</p>
            )}
          </div>
          {actions}
        </div>
        <div className="mt-8">{children}</div>
      </div>
    </AppLayout>
  );
}

export default UserModuleLayout;
