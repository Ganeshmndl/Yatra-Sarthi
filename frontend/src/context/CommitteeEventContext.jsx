import { createContext, useEffect, useMemo, useState } from "react";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

const STORAGE_KEY = "crowdcare_committee_event_id";
const CommitteeEventContext = createContext(null);

function CommitteeEventProvider({ children }) {
  const { token, loading: authLoading } = useAuth();
  const [committeeEvents, setCommitteeEvents] = useState([]);
  const [committeeEventId, setCommitteeEventId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      setCommitteeEvents([]);
      setCommitteeEventId("");
      setError("");
      setLoading(false);
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    setCommitteeEvents([]);
    setCommitteeEventId("");

    apiRequest("/committee/events", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((data) => {
        if (!Array.isArray(data.events)) {
          throw new Error("Committee events response is invalid");
        }
        const events = data.events;
        if (!active) return;

        setCommitteeEvents(events);
        const savedEventId = localStorage.getItem(STORAGE_KEY);
        const hasSavedEvent = events.some(
          (event) => event._id === savedEventId,
        );
        if (savedEventId && !hasSavedEvent) {
          localStorage.removeItem(STORAGE_KEY);
        }
        const defaultEventId = hasSavedEvent ? savedEventId : events[0]?._id || "";
        setCommitteeEventId(defaultEventId);
      })
      .catch((requestError) => {
        console.error(requestError);
        if (active) {
          setCommitteeEvents([]);
          setCommitteeEventId("");
          localStorage.removeItem(STORAGE_KEY);
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, token]);

  useEffect(() => {
    if (loading || error) return;
    if (committeeEventId) {
      localStorage.setItem(STORAGE_KEY, committeeEventId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [committeeEventId, error, loading]);

  const value = useMemo(
    () => ({
      committeeEvents,
      committeeEventId,
      setCommitteeEventId,
      loading,
      error,
    }),
    [committeeEvents, committeeEventId, loading, error],
  );

  return (
    <CommitteeEventContext.Provider value={value}>
      {children}
    </CommitteeEventContext.Provider>
  );
}

export {
  CommitteeEventContext,
  CommitteeEventProvider,
};
