import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Landing        from "./pages/Landing";
import Home           from "./pages/Home";
import Login          from "./pages/Login";
import Signup         from "./pages/Signup";
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/"       element={<Landing />} />
        <Route path="/login"  element={<Login />}   />
        <Route path="/signup" element={<Signup />}  />

        {/* Protected — the actual map app */}
        <Route path="/app" element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        } />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
