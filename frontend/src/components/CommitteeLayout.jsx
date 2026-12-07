import { useContext } from "react";
import AppLayout from "@/components/AppLayout";
import NotificationBell from "@/components/NotificationBell";
import { Select } from "@/components/ui/select";
import {
  CommitteeEventContext,
  CommitteeEventProvider,
} from "@/context/CommitteeEventContext";
import { getRoleNavigation } from "@/lib/roleNavigation";

function CommitteeLayout({ title, description, actions, children }) {
  const eventContext = useContext(CommitteeEventContext);
  if (!eventContext) {
    return (
      <CommitteeEventProvider>
        <CommitteeLayoutContent
          title={title}
          description={description}
          actions={actions}
        >
          {children}
        </CommitteeLayoutContent>
      </CommitteeEventProvider>
    );
  }

  return (
    <CommitteeLayoutContent
      title={title}
      description={description}
      actions={actions}
    >
      {children}
    </CommitteeLayoutContent>
  );
}

function CommitteeLayoutContent({ title, description, actions, children }) {
  const {
    committeeEvents,
    committeeEventId,
    setCommitteeEventId,
    loading: eventsLoading,
    error: eventsError,
  } = useContext(CommitteeEventContext);

  return (
    <AppLayout
      headerProps={{
        brandTo: "/committee/dashboard",
        links: getRoleNavigation("committee"),
        roleLabel: "Committee navigation",
        controls: () => (
          <div className="grid w-full gap-2 xl:flex xl:w-auto xl:items-center">
            <label className="flex min-h-11 w-full items-center gap-2 text-xs font-semibold text-slate-600 xl:w-auto">
              <span className="shrink-0">Event</span>
              <Select
                aria-label="Select committee event"
                value={committeeEventId}
                disabled={eventsLoading || committeeEvents.length === 0}
                onChange={(event) => setCommitteeEventId(event.target.value)}
                className="w-full xl:w-56"
              >
                {committeeEvents.length === 0 ? (
                  <option value="">
                    {eventsLoading
                      ? "Loading events"
                      : eventsError
                        ? "Could not load events"
                        : "No assigned events"}
                  </option>
                ) : (
                  committeeEvents.map((event) => (
                    <option key={event._id} value={event._id}>
                      {event.name}
                    </option>
                  ))
                )}
              </Select>
            </label>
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
              Committee operations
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
        {eventsError && (
          <p className="mt-4 text-sm text-red-600" role="alert">
            Could not load events
          </p>
        )}
        <div className="mt-8">{children}</div>
      </div>
    </AppLayout>
  );
}

export default CommitteeLayout;
