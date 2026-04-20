import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function Header({ onMenuClick, isMobile }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleAuth = async () => {
    if (user) {
      await signOut();
      navigate("/login");
    } else {
      navigate("/login");
    }
  };

  return (
    <header className="header">
      <div className="logo-wrap" onClick={() => navigate("/")} style={{ cursor: "pointer" }}>
        <span className="logo-mark">⬡</span>
        <span className="logo-text">SmartMove</span>
      </div>

      <nav className="nav">
        <span className="nav-item">How it works</span>
        <span className="nav-item">About</span>
        {user && (
          <span className="nav-item nav-user" title={user.email}>
            👤 {user.email?.split("@")[0]}
          </span>
        )}
        <button className="nav-cta" onClick={handleAuth}>
          {user ? "Sign Out" : "Sign In"}
        </button>
        {isMobile && (
          <button className="menu-btn" onClick={onMenuClick}>☰</button>
        )}
      </nav>
    </header>
  );
}
