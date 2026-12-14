import { Navigate } from "react-router-dom";
import { isAuthenticated } from "../utils/auth";

export default function ProtectedRoute({ children, role }) {
  if (!isAuthenticated(role)) {
    const loginPath =
      role === "admin"
        ? "/admin/login"
        : role === "university"
        ? "/login/university"
        : "/login/student";
    return <Navigate to={loginPath} replace />;
  }

  return children;
}
