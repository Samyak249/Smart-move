import { useNavigate } from "react-router-dom";
import "../styles/landing.css";
import { useAuth } from "../hooks/useAuth";

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleStart = () => {
    if (user) {
      navigate("/app");
    } else {
      navigate("/signup");
    }
  };

  const handleLogin = () => navigate("/login");

  return (
    <div className="landing-root">

      {/* ── Background ── */}
      <div className="landing-bg">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
        <div className="bg-orb bg-orb-3" />
      </div>

      {/* ── Nav ── */}
      <nav className="landing-nav">
        <div className="nav-logo">
          <span className="logo-mark">⬡</span>
          <span className="logo-text">SmartMove</span>
        </div>
        <div className="nav-links">
          <a className="nav-link" href="#how-it-works">How it works</a>
          <a className="nav-link" href="#features">Features</a>
          <a className="nav-link" href="#cities">Cities</a>
        </div>
        <div className="nav-actions">
          {user ? (
            <button className="btn-primary" onClick={() => navigate("/app")}>
              Open App →
            </button>
          ) : (
            <>
              <button className="btn-ghost" onClick={handleLogin}>Sign In</button>
              <button className="btn-primary" onClick={handleStart}>Get Started</button>
            </>
          )}
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-badge">
          <span className="badge-dot" />
          AI-powered locality scoring
        </div>

        <h1 className="hero-title">
          Find your perfect<br />
          <em>neighbourhood</em><br />
          in any Indian city.
        </h1>

        <p className="hero-sub">
          Stop manually comparing areas on Google Maps.
          Set your priorities — hospitals, schools, parks — and we score
          every zone in the city for you instantly.
        </p>

        <div className="hero-cta-group">
          <button className="btn-hero" onClick={handleStart}>
            Start Finding →
          </button>
          <a className="btn-hero-outline" href="#how-it-works">
            See how it works
          </a>
        </div>

        {/* Map preview graphic */}
        <div className="hero-graphic">
          <div className="map-preview">
            <div className="map-preview-inner">
              <div className="map-grid-lines" />
              <div className="map-road map-road-h1" />
              <div className="map-road map-road-h2" />
              <div className="map-road map-road-v1" />
              <div className="map-road map-road-v2" />

              {/* Sidebar preview */}
              <div className="map-sidebar-preview">
                <div className="preview-title">Priority Weights</div>
                {["Hospitals","Schools","Parks","Gyms","Supermarkets"].map((label, i) => (
                  <div key={label} style={{ display:"flex", flexDirection:"column", gap:4 }}>
                    <span style={{ fontSize:10, color:"rgba(245,240,232,0.35)" }}>{label}</span>
                    <div className={`preview-bar preview-bar-${i+1}`} />
                  </div>
                ))}
                <button className="preview-btn">Analyze Area →</button>
              </div>

              {/* Heatmap blobs */}
              <div className="map-blob map-blob-1" />
              <div className="map-blob map-blob-2" />
              <div className="map-blob map-blob-3" />
              <div className="map-blob map-blob-4" />

              {/* Score card */}
              <div className="map-score-card">
                <div className="score-card-label">Best Area</div>
                <div className="score-card-area">Rajpur Road</div>
                <div className="score-card-score">● Score 91 / 100</div>
              </div>

              {/* Tag */}
              <div className="map-tag">✓ 784 zones scored</div>
            </div>
          </div>
          <div className="graphic-glow" />
        </div>
      </section>

      {/* ── Stats ── */}
      <div className="stats-strip">
        {[
          { number: "20",  unit: "+",  desc: "Indian cities supported"   },
          { number: "6",   unit: "",   desc: "Facility types scored"      },
          { number: "784", unit: "",   desc: "Zones analysed per city"    },
          { number: "100", unit: "%",  desc: "Free to use, no ads"        },
        ].map(s => (
          <div className="stat-block" key={s.desc}>
            <div className="stat-number">
              {s.number}<span className="stat-unit">{s.unit}</span>
            </div>
            <div className="stat-desc">{s.desc}</div>
          </div>
        ))}
      </div>

      {/* ── How it works ── */}
      <section className="section" id="how-it-works">
        <p className="section-eyebrow">How it works</p>
        <h2 className="section-title">Three steps to your ideal locality.</h2>
        <div className="steps-grid">
          {[
            {
              num: "01", icon: "📍", title: "Pick your city",
              desc: "Choose from 20+ major Indian cities. We've already mapped every hospital, school, gym, park, supermarket and office."
            },
            {
              num: "02", icon: "⚖️", title: "Set your priorities",
              desc: "Drag sliders to rank what matters most to you. A family might weight schools highest. A fitness enthusiast might prioritise gyms."
            },
            {
              num: "03", icon: "🗺️", title: "See the heatmap",
              desc: "We score every neighbourhood using your weights and render a live heatmap. Green = great match. Your best area is highlighted instantly."
            },
          ].map(s => (
            <div className="step-card" key={s.num}>
              <div className="step-num">{s.num}</div>
              <span className="step-icon">{s.icon}</span>
              <div className="step-title">{s.title}</div>
              <div className="step-desc">{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section className="section" id="features">
        <p className="section-eyebrow">Features</p>
        <h2 className="section-title">Built for real relocation decisions.</h2>
        <div className="features-grid">
          {[
            { icon: "🔥", title: "Live heatmap",            desc: "Scores rendered directly on Mapbox with smooth colour gradients — red to green based on your priorities." },
            { icon: "📊", title: "Weighted scoring",         desc: "Our Gaussian falloff algorithm gives closer facilities higher weight, creating more accurate zone scores." },
            { icon: "🗂️", title: "Search history",          desc: "Every search you run is saved to your account. Revisit past analyses or compare cities side by side." },
            { icon: "🌍", title: "OpenStreetMap powered",    desc: "All facility data comes from OpenStreetMap's Overpass API — crowd-sourced, always up to date, completely free." },
          ].map(f => (
            <div className="feature-card" key={f.title}>
              <span className="feature-icon">{f.icon}</span>
              <div className="feature-title">{f.title}</div>
              <div className="feature-desc">{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-section" id="cities">
        <div className="cta-box">
          <h2 className="cta-title">Ready to find your ideal neighbourhood?</h2>
          <p className="cta-sub">
            Free to use. No credit card. Works for Dehradun, Delhi, Mumbai,
            Bangalore and 16 more cities across India.
          </p>
          <button className="btn-hero" onClick={handleStart}>
            {user ? "Open App →" : "Create Free Account →"}
          </button>
          {!user && (
            <p className="cta-note">Already have an account? <span style={{ color:"#c9a84c", cursor:"pointer" }} onClick={handleLogin}>Sign in</span></p>
          )}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="landing-footer">
        <div className="footer-logo">
          <span className="logo-mark">⬡</span>
          <span className="logo-text">SmartMove</span>
        </div>
        <span className="footer-copy">© 2026 Team Segmentation Fault · GEU</span>
        <div className="footer-links">
          <span className="footer-link">About</span>
          <span className="footer-link">GitHub</span>
          <span className="footer-link">Contact</span>
        </div>
      </footer>

    </div>
  );
}
