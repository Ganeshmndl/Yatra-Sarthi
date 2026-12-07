import { LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Brand from "@/components/Brand";
import ProfileMenu from "@/components/ProfileMenu";
import useAuth from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const isWideScreen = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(min-width: 1280px)").matches;

function AppHeader({
  brandTo = "/",
  links = [],
  controls,
  roleLabel,
  className,
  showProfile = true,
  logoutEnabled = true,
  actions,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wideScreen, setWideScreen] = useState(isWideScreen);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1280px)");
    const updateViewport = (event) => {
      setWideScreen(event.matches);
      if (event.matches) setDrawerOpen(false);
    };
    setWideScreen(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);
  const handleLogout = () => {
    closeDrawer();
    logout();
    navigate("/", { replace: true });
  };

  const renderLink = (item) => {
    const activeClass =
      "bg-blue-50 text-[#1D4ED8] xl:bg-blue-50 xl:text-[#1D4ED8]";
    const idleClass =
      "text-slate-600 hover:bg-slate-50 hover:text-slate-950";
    const commonClass = cn(
      "flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
      item.active ? activeClass : idleClass,
      item.className,
    );
    const label = (
      <>
        {item.icon && <item.icon className="size-4 shrink-0" />}
        <span>{item.label}</span>
      </>
    );

    if (item.onClick) {
      return (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            item.onClick();
            closeDrawer();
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
          onClick={closeDrawer}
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
        onClick={closeDrawer}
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

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 border-b border-[#E5E7EB] bg-white/95 backdrop-blur",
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
              {showProfile && user && <ProfileMenu />}
            </div>
          ) : (
            <button
              type="button"
              className="ml-auto grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              aria-label={drawerOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={drawerOpen}
              aria-controls="app-navigation-drawer"
              onClick={() => setDrawerOpen((open) => !open)}
            >
              {drawerOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          )}
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-[60] xl:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 size-full cursor-default bg-slate-950/40"
            onClick={closeDrawer}
          />
          <aside
            id="app-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 right-0 flex w-[min(22rem,92vw)] flex-col overflow-y-auto bg-white p-4 shadow-2xl"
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

            {roleLabel && (
              <p className="px-2 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {roleLabel}
              </p>
            )}
            <nav aria-label="Mobile navigation" className="mt-2 grid gap-1">
              {links.map(renderLink)}
            </nav>

            {(controls || actions || (showProfile && user)) && (
              <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
                {renderControls()}
                {actions && (
                  <div onClickCapture={closeDrawer}>{actions}</div>
                )}
                {showProfile && user && (
                  <div className="flex justify-end">
                    <ProfileMenu />
                  </div>
                )}
              </div>
            )}

            {logoutEnabled && user && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-auto flex min-h-11 items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="size-4" />
                Log out
              </button>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

export default AppHeader;
