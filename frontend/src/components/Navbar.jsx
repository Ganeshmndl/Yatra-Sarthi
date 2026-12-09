import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import useAuth from "@/hooks/useAuth";
import { getDashboardPath } from "@/lib/auth";
import { handleSectionClick } from "@/lib/scroll";

const sectionLinks = [
  { label: "Home", sectionId: "home" },
  { label: "Features", sectionId: "features" },
  { label: "Events", sectionId: "events" },
  { label: "About", sectionId: "about" },
  { label: "Contact", sectionId: "contact" },
];

function Navbar() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const actions = isAuthenticated ? (
    <Button
      type="button"
      onClick={() => navigate(getDashboardPath(user.role))}
    >
      Dashboard
    </Button>
  ) : (
    <div className="grid grid-cols-2 gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={() => navigate("/login")}
      >
        Login
      </Button>
      <Button type="button" onClick={() => navigate("/register")}>
        Register
      </Button>
    </div>
  );

  // Create link objects with scroll handlers for desktop nav
  const links = sectionLinks.map((link) => ({
    ...link,
    onClick: (e) => handleSectionClick(link.sectionId, e, null),
  }));

  // Mobile drawer links - role-based when authenticated
  const drawerLinks = isAuthenticated
    ? [
        { label: "Dashboard", onClick: () => navigate(getDashboardPath(user.role)) },
        { label: "Events", onClick: () => navigate("/select-event") },
        { label: "Profile", onClick: () => navigate("/profile") },
        { label: "Logout", onClick: () => {
            // Logout is handled by AppHeader
          } },
      ]
    : [
        { label: "Login", onClick: () => navigate("/login") },
        { label: "Register", onClick: () => navigate("/register") },
      ];

  // Add section links to drawer for non-authenticated users
  const enhancedDrawerLinks = !isAuthenticated
    ? [
        ...sectionLinks.map((link) => ({
          ...link,
          onClick: (e) => handleSectionClick(link.sectionId, e, () => {}), // closeDrawer will be called by AppHeader
        })),
        ...drawerLinks,
      ]
    : drawerLinks;

  return (
    <AppHeader
      brandTo="/"
      links={links}
      roleLabel={isAuthenticated ? `${user.role} account` : "Explore"}
      actions={actions}
      drawerLinks={enhancedDrawerLinks}
    />
  );
}

export default Navbar;
