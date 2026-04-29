import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function Header({ onMenuClick, isMobile }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");          // → landing page after sign out
  };

  return (
    <header className="header">
      {/* Logo → back to landing */}
      <div className="logo-wrap" onClick={() => navigate("/")} style={{ cursor: "pointer" }}>
        <span className="logo-mark">⬡</span>
        <span className="logo-text">SmartMove</span>
      </div>

      <nav className="nav">
        <span className="nav-item" onClick={() => navigate("/")}>How it works</span>
        <span className="nav-item" onClick={() => navigate("/")}>About</span>
        {user && (
          <span className="nav-item nav-user" title={user.email}>
            👤 {user.email?.split("@")[0]}
          </span>
        )}
        {user ? (
          <button className="nav-cta" onClick={handleSignOut}>Sign Out</button>
        ) : (
          <button className="nav-cta" onClick={() => navigate("/login")}>Sign In</button>
        )}
        {isMobile && (
          <button className="menu-btn" onClick={onMenuClick}>☰</button>
        )}
      </nav>
    </header>
  );
}
