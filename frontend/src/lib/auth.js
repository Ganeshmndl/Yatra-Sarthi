const dashboardPaths = {
  user: "/user/dashboard",
  committee: "/committee/dashboard",
  admin: "/admin/dashboard",
  checkin_staff: "/checkin",
};

const getDashboardPath = (role) => dashboardPaths[role] || "/";
const getPostAuthPath = (user) => {
  if (user?.role === "checkin_staff") {
    return getDashboardPath(user.role);
  }

  if (user?.role === "committee" || user?.role === "admin") {
    return getDashboardPath(user.role);
  }

  return user?.eventId ? getDashboardPath(user.role) : "/select-event";
};

export { getDashboardPath, getPostAuthPath };
