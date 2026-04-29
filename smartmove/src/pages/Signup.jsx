import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/auth.css";
import supabase from "../lib/supabase";

export default function Signup() {
  const navigate = useNavigate();
  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");

    if (password !== confirm) { setError("Passwords don't match.");           return; }
    if (password.length < 6)  { setError("Password must be at least 6 characters."); return; }

    setLoading(true);

    const { data, error: signupErr } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } },
    });

    if (signupErr) {
      setError(signupErr.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      await supabase.from("profiles").insert({ id: data.user.id, name, email });
    }

    navigate("/app");
  };

  return (
    <div className="auth-root">
      <div className="orb orb1" />
      <div className="orb orb2" />

      <div className="auth-logo" onClick={() => navigate("/")}>
        <span className="logo-mark">⬡</span>
        <span className="logo-text">SmartMove</span>
      </div>

      <div className="auth-card">
        <h2 className="auth-title">Create account</h2>
        <p className="auth-sub">Start finding your ideal locality</p>

        <form className="auth-form" onSubmit={handleSignup}>
          <div className="input-group">
            <label className="input-label">Full Name</label>
            <input
              className="auth-input" type="text" placeholder="Aryan Singh"
              value={name} onChange={e => setName(e.target.value)} required autoFocus
            />
          </div>

          <div className="input-group">
            <label className="input-label">Email</label>
            <input
              className="auth-input" type="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              className="auth-input" type="password" placeholder="Min. 6 characters"
              value={password} onChange={e => setPassword(e.target.value)} required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Confirm Password</label>
            <input
              className="auth-input" type="password" placeholder="Repeat password"
              value={confirm} onChange={e => setConfirm(e.target.value)} required
            />
          </div>

          {error && <div className="auth-error">⚠ {error}</div>}

          <button className="auth-btn" type="submit" disabled={loading}>
            {loading
              ? <span>Creating account<span className="d1">.</span><span className="d2">.</span><span className="d3">.</span></span>
              : "Create Account →"}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{" "}
          <Link to="/login" className="auth-link">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
