import { useCallback, useEffect, useMemo, useState } from "react";
import AuthContext from "./authContextStore";
import { apiRequest } from "@/lib/api";

const TOKEN_KEY = "crowdcare_token";
const EVENT_KEY = "crowdcare_selected_event";
const PRIVATE_PASS_KEY = "crowdcare_private_pass";
const PRIVATE_PASS_OPEN_KEY = "crowdcare_private_pass_open";

const readStoredEvent = () => {
  try {
    return JSON.parse(localStorage.getItem(EVENT_KEY)) || null;
  } catch {
    localStorage.removeItem(EVENT_KEY);
    return null;
  }
};

const readStoredPrivatePassState = () => {
  try {
    const pass = JSON.parse(sessionStorage.getItem(PRIVATE_PASS_KEY));
    const validPass = pass && typeof pass.qrPayload === "string" ? pass : null;
    return {
      pass: validPass,
      open:
        Boolean(validPass) &&
        sessionStorage.getItem(PRIVATE_PASS_OPEN_KEY) === "true",
      identifier: "",
    };
  } catch {
    sessionStorage.removeItem(PRIVATE_PASS_KEY);
    sessionStorage.removeItem(PRIVATE_PASS_OPEN_KEY);
    return { pass: null, open: false, identifier: "" };
  }
};

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [selectedEvent, setSelectedEvent] = useState(readStoredEvent);
  const [privatePassState, setPrivatePassState] = useState(
    readStoredPrivatePassState,
  );
  const [loading, setLoading] = useState(true);

  const savePrivatePass = useCallback((pass, identifier) => {
    sessionStorage.setItem(PRIVATE_PASS_KEY, JSON.stringify(pass));
    sessionStorage.setItem(PRIVATE_PASS_OPEN_KEY, "true");
    setPrivatePassState({ pass, open: true, identifier });
  }, []);

  const closePrivatePass = useCallback(() => {
    sessionStorage.setItem(PRIVATE_PASS_OPEN_KEY, "false");
    setPrivatePassState((current) => ({ ...current, open: false }));
  }, []);

  const clearPrivatePass = useCallback(() => {
    sessionStorage.removeItem(PRIVATE_PASS_KEY);
    sessionStorage.removeItem(PRIVATE_PASS_OPEN_KEY);
    setPrivatePassState({ pass: null, open: false, identifier: "" });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EVENT_KEY);
    clearPrivatePass();
    setToken(null);
    setUser(null);
    setSelectedEvent(null);
  }, [clearPrivatePass]);

  const updateUserProfile = useCallback((profileUser) => {
    setUser((currentUser) =>
      currentUser ? { ...currentUser, ...profileUser } : profileUser,
    );
  }, []);

  const loadUser = useCallback(async ({ showLoading = true } = {}) => {
    const storedToken = localStorage.getItem(TOKEN_KEY);

    if (!storedToken) {
      setLoading(false);
      return null;
    }

    if (showLoading) setLoading(true);

    try {
      const data = await apiRequest("/auth/me", {
        headers: { Authorization: `Bearer ${storedToken}` },
      });
      setToken(storedToken);
      setUser(data.user);

      if (data.user.eventId) {
        const cachedEvent = readStoredEvent();

        if (cachedEvent?._id === data.user.eventId) {
          setSelectedEvent(cachedEvent);
        } else {
          const eventData = await apiRequest(`/events/${data.user.eventId}`, {
            headers: { Authorization: `Bearer ${storedToken}` },
          });
          localStorage.setItem(EVENT_KEY, JSON.stringify(eventData.event));
          setSelectedEvent(eventData.event);
        }
      } else {
        localStorage.removeItem(EVENT_KEY);
        setSelectedEvent(null);
      }

      return data.user;
    } catch (error) {
      logout();
      throw error;
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    loadUser().catch(() => {});
  }, [loadUser]);

  const persistSession = useCallback((data) => {
    clearPrivatePass();
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);

    const cachedEvent = readStoredEvent();
    if (!data.user.eventId || cachedEvent?._id !== data.user.eventId) {
      localStorage.removeItem(EVENT_KEY);
      setSelectedEvent(null);
    }

    return data.user;
  }, [clearPrivatePass]);

  const login = useCallback(
    async (credentials) => {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      return persistSession(data);
    },
    [persistSession],
  );

  const register = useCallback(
    async (details) => {
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(details),
      });
      return persistSession(data);
    },
    [persistSession],
  );

  const selectEvent = useCallback(
    async (eventId) => {
      const data = await apiRequest("/auth/select-event", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ eventId }),
      });

      localStorage.setItem(EVENT_KEY, JSON.stringify(data.event));
      setSelectedEvent(data.event);
      setUser(data.user);
      return data.event;
    },
    [token],
  );

  useEffect(() => {
    const passOwnerId = privatePassState.pass?.userId;
    if (user?.id && passOwnerId && user.id !== passOwnerId) {
      clearPrivatePass();
    }
  }, [clearPrivatePass, privatePassState.pass?.userId, user?.id]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      loading,
      selectedEvent,
      privatePass: privatePassState.pass,
      privatePassOpen: privatePassState.open,
      privatePassIdentifier: privatePassState.identifier,
      login,
      logout,
      register,
      selectEvent,
      loadUser,
      updateUserProfile,
      savePrivatePass,
      closePrivatePass,
    }),
    [
      loadUser,
      loading,
      login,
      logout,
      register,
      selectEvent,
      selectedEvent,
      privatePassState,
      token,
      updateUserProfile,
      user,
      savePrivatePass,
      closePrivatePass,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
