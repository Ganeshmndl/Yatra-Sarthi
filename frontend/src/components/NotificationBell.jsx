import { Bell, X, Trash2, Filter, Clock, Circle, CheckCircle } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import useAuth from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";

const FILTERS = [
  { key: "recent", label: "Recent", icon: Clock },
  { key: "unread", label: "Unread", icon: Circle },
  { key: "read", label: "Read", icon: CheckCircle },
  { key: "all", label: "All", icon: Filter },
];

function NotificationBell() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState("recent");
  const [filterCounts, setFilterCounts] = useState({});
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiRequest("/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(data.notifications);
      
      // Calculate filter counts
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const counts = {
        recent: data.notifications.filter(n => new Date(n.createdAt) >= sevenDaysAgo).length,
        unread: data.notifications.filter(n => !n.isRead).length,
        read: data.notifications.filter(n => n.isRead).length,
        all: data.notifications.length,
      };
      setFilterCounts(counts);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [token]);

  // eslint-disable-next-line no-unused-vars
const markAsRead = async (id) => {
    try {
      await apiRequest(`/notifications/${id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const deleteNotification = async (id, event) => {
    event.stopPropagation();
    try {
      await apiRequest(`/notifications/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  const clearRead = async () => {
    try {
      // Filter read notifications locally and delete each
      const readNotifications = notifications.filter(n => n.isRead);
      for (const n of readNotifications) {
        try {
          await apiRequest(`/notifications/${n._id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch (e) {
          console.error(`Failed to delete ${n._id}:`, e);
        }
      }
      setNotifications((prev) => prev.filter((n) => !n.isRead));
    } catch (error) {
      console.error("Failed to clear read notifications:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [token]);

  useEffect(() => {
    fetchNotifications();
  }, [filter]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  const getFilteredNotifications = () => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    return notifications.filter((n) => {
      if (filter === "recent") return new Date(n.createdAt) >= sevenDaysAgo;
      if (filter === "unread") return !n.isRead;
      if (filter === "read") return n.isRead;
      return true; // all
    });
  };

  const filteredNotifications = getFilteredNotifications();

  const getEmptyStateMessage = () => {
    switch (filter) {
      case "recent": return "No recent notifications";
      case "unread": return "No unread notifications";
      case "read": return "No read notifications";
      default: return "No notifications yet";
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        className="relative !size-11"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </Button>
      {isOpen && (
        <div className="fixed inset-x-4 top-[4.5rem] z-[1200] mx-auto w-auto max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:mx-0 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(false)}
              aria-label="Close"
            >
              <X className="size-4" />
            </Button>
          </div>

          {/* Filter chips */}
          <div className="flex items-center gap-2 overflow-x-auto px-4 pb-2 border-b border-slate-100">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filter === f.key
                    ? "bg-brand-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <f.icon className="size-3.5" />
                {f.label}
                {filterCounts[f.key] !== undefined && (
                  <span className={`flex items-center justify-center min-w-[18px] h-4.5 px-1.5 text-[10px] font-bold rounded-full ${
                    filter === f.key
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                    {filterCounts[f.key]}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="max-h-[calc(100vh-7rem)] sm:max-h-[calc(100vh-8rem)] overflow-y-auto">
            {filteredNotifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                <p>{getEmptyStateMessage()}</p>
                {filter !== "all" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3"
                    onClick={() => setFilter("all")}
                  >
                    View all
                  </Button>
                )}
              </div>
            ) : (
              <>
                {filter !== "unread" && filter !== "all" && notifications.some(n => n.isRead) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mx-4 mt-2 mb-1"
                    onClick={clearRead}
                  >
                    <Trash2 className="size-3.5 mr-1.5" />
                    Clear read
                  </Button>
                )}
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification._id}
                    className={`flex cursor-pointer flex-col gap-1 border-b border-slate-100 p-4 ${
                      !notification.isRead ? "bg-slate-50" : ""
                    } hover:bg-slate-100`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate flex-1 min-w-0">
                        {notification.title}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs text-slate-500 whitespace-nowrap">
                          {formatTime(notification.createdAt)}
                        </span>
                        <button
                          onClick={(e) => deleteNotification(notification._id, e)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          aria-label="Delete notification"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 break-words">{notification.message}</p>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
