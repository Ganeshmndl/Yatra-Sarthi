import { LogOut, Menu, X, User, BadgeCheck } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import useAuth from "@/hooks/useAuth";
import Brand from "@/components/Brand";
import NotificationBell from "@/components/NotificationBell";
import UserEventSwitcher from "@/components/UserEventSwitcher";
import ProfileMenu from "@/components/ProfileMenu";
import { cn } from "@/lib/utils";
import { scrollToSection } from "@/lib/scroll";

const isWideScreen = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(min-width: 1280px)").matches;

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";

function AppHeader({
  brandTo = "/",
  links = [],
  controls,
  roleLabel,
  className,
  showProfile = true,
  actions,
  userRole = "user",
  drawerLinks = [],
}) {
  const { user, logout, selectedEvent, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wideScreen, setWideScreen] = useState(isWideScreen);
  const [drawerAnimating, setDrawerAnimating] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1280px)");
    const updateViewport = (event) => {
      setWideScreen(event.matches);
      if (event.matches) {
        setDrawerOpen(false);
        setDrawerAnimating(false);
      }
    };
    setWideScreen(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  // Track active section based on scroll position
  const [activeSection, setActiveSection] = useState("home");

  useEffect(() => {
    const sections = ["home", "features", "events", "about", "contact"];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-80px 0px -80% 0px", // Account for fixed header
        threshold: 0.1,
      }
    );

    sections.forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerAnimating(true);
    setDrawerOpen(false);
    setTimeout(() => setDrawerAnimating(false), 200);
  }, []);

  const handleLogout = useCallback(() => {
    closeDrawer();
    logout();
    navigate("/", { replace: true });
  }, [closeDrawer, logout, navigate]);

  const handleNavLinkClick = useCallback(() => {
    closeDrawer();
  }, [closeDrawer]);

  const handleSectionClick = useCallback((sectionId, event) => {
    event.preventDefault();
    closeDrawer();
    
    // If we're not on the landing page, navigate first
    if (location.pathname !== '/') {
      window.location.href = `/#${sectionId}`;
      return;
    }
    
    scrollToSection(sectionId);
    history.pushState(null, null, `#${sectionId}`);
  }, [closeDrawer, location.pathname]);

  const renderLink = (item) => {
    const activeClass =
      "bg-blue-50 text-[#1D4ED8] xl:bg-blue-50 xl:text-[#1D4ED8]";
    const idleClass =
      "text-slate-600 hover:bg-slate-50 hover:text-slate-950";
    const commonClass = cn(
      "flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
      item.className,
    );
    const label = (
      <>
        {item.icon && <item.icon className="size-4 shrink-0" />}
        <span>{item.label}</span>
      </>
    );

    // Handle section links (smooth scroll to anchor)
    if (item.sectionId) {
      const isActive = activeSection === item.sectionId;
      return (
        <button
          key={item.label}
          type="button"
          onClick={(e) => handleSectionClick(item.sectionId, e)}
          className={cn(commonClass, isActive ? activeClass : idleClass)}
        >
          {label}
        </button>
      );
    }

    if (item.onClick) {
      return (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            item.onClick();
            handleNavLinkClick();
          }}
          className={commonClass}
        >
          {label}
        </button>
      );
    }

    if (item.href) {
      return (
        <a
          key={item.label}
          href={item.href}
          onClick={handleNavLinkClick}
          className={commonClass}
        >
          {label}
        </a>
      );
    }

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={handleNavLinkClick}
        className={({ isActive }) =>
          cn(commonClass, isActive && !item.active && activeClass)
        }
      >
        {label}
      </NavLink>
    );
  };

  const renderControls = () =>
    typeof controls === "function" ? controls() : controls;

  const renderProfileCard = () => {
    if (!user) return null;
    const profileImageUrl =
      typeof user?.profileImage === "string"
        ? user.profileImage
        : user?.profileImage?.url;

    return (
      <div className="mx-4 mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">
            {profileImageUrl ? (
              <img
                src={profileImageUrl}
                alt=""
                className="size-full rounded-xl object-cover"
              />
            ) : (
              getInitials(user?.name)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user?.name}
            </p>
            <p className="mt-0.5 break-all text-xs text-slate-500">
              {user?.email}
            </p>
            {user?.userCode && (
              <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-slate-500">
                <BadgeCheck className="size-3" />
                {user.userCode}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Link
            to="/profile"
            onClick={handleNavLinkClick}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-brand-700 bg-brand-50 hover:bg-brand-100 transition"
          >
            <User className="size-4" />
            View profile
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 transition"
          >
            <LogOut className="size-4" />
            Logout
          </button>
        </div>
      </div>
    );
  };

  // Build drawer-specific controls: event switcher for user/committee
  const drawerControls = () => {
    const role = userRole;
    if (role === "user" && selectedEvent) {
      return <UserEventSwitcher />;
    }
    if (role === "committee" && selectedEvent) {
      return <UserEventSwitcher />;
    }
    return null;
  };

  // Build drawer-specific links - use provided drawerLinks or fall back to links
    const effectiveDrawerLinks = drawerLinks.length > 0 ? drawerLinks : links;

  return (
    <>
      <header
        className={cn(
                "sticky top-0 z-[1100] border-b border-[#E5E7EB] bg-white/95 backdrop-blur isolate",
          className,
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Brand to={brandTo} />

          <nav
            aria-label="Primary navigation"
            className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex"
          >
            {links.map(renderLink)}
          </nav>

          {wideScreen ? (
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {renderControls()}
              {actions}
                    {showProfile && user && <NotificationBell />}
                    {showProfile && user && <ProfileMenu />}
            </div>
          ) : (
                  <div className="ml-auto flex items-center gap-2">
                    {showProfile && user && <NotificationBell />}
                              {/* Show Login button beside hamburger on mobile when logged out */}
                              {!isAuthenticated && (
                                <button
                                  type="button"
                                  onClick={() => navigate("/login")}
                                  className="hidden sm:flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 transition"
                                >
                                  Login
                                </button>
                              )}
                    <button
                      type="button"
                      className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      aria-label={drawerOpen ? "Close navigation" : "Open navigation"}
                      aria-expanded={drawerOpen}
                      aria-controls="app-navigation-drawer"
                      onClick={() => {
                        setDrawerAnimating(true);
                        setDrawerOpen((open) => !open);
                      }}
                    >
                      {drawerOpen ? (
                        <X className="size-5" />
                      ) : (
                        <Menu className="size-5" />
                      )}
                    </button>
                  </div>
          )}
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-[1150] xl:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 size-full cursor-default bg-slate-950/40 transition-opacity duration-200"
            onClick={closeDrawer}
            style={{ opacity: drawerAnimating ? 0.4 : 1 }}
          />
          <aside
            id="app-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 right-0 flex max-w-[320px] w-[min(320px,92vw)] flex-col overflow-y-auto bg-white p-4 shadow-2xl transform transition-transform duration-200 ease-out"
            style={{
              transform: drawerAnimating && !drawerOpen
                ? "translateX(100%)"
                : "translateX(0)",
            }}
          >
            <div className="flex min-h-12 items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <Brand to={brandTo} onClick={closeDrawer} />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={closeDrawer}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Event switcher/selector for user and committee */}
            {drawerControls() && (
              <div className="mt-4 mb-2">
                {drawerControls()}
              </div>
            )}

            {roleLabel && (
              <p className="px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {roleLabel}
              </p>
            )}
            <nav aria-label="Mobile navigation" className="mt-2 grid gap-1">
                          {effectiveDrawerLinks.map(renderLink)}
            </nav>

            {renderProfileCard()}

                        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-center">
                          <p className="text-xs text-slate-400">Swipe or tap to close</p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export default AppHeader;
