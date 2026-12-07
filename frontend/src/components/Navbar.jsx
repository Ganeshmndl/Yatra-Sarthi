import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import useAuth from "@/hooks/useAuth";
import { getDashboardPath } from "@/lib/auth";

const links = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "Events", href: "#events" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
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

  return (
    <AppHeader
      brandTo="/"
      links={links}
      roleLabel={isAuthenticated ? `${user.role} account` : "Explore"}
      actions={actions}
    />
  );
}

export default Navbar;
