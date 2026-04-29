import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <span className="logo-mark">⬡</span>
        <span>Loading...</span>
      </div>
    );
  }

  // Not logged in → send to landing page (not /login directly)
  // Landing page has Sign In + Get Started buttons
  return user ? children : <Navigate to="/" replace />;
}
