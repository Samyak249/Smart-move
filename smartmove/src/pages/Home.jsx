import { useState, useCallback, useEffect, useRef } from "react";
import "../styles/home.css";

import Header  from "../components/Header";
import Sidebar from "../components/Sidebar";
import MapView from "../components/MapView";

import { useAuth }              from "../hooks/useAuth";
import { CITIES, facilities, API_BASE } from "../constants/data";

export default function Home() {
  const { user } = useAuth();

  const [priorities,   setPriorities]   = useState(Object.fromEntries(facilities.map(f => [f.id, 5])));
  const [cityIndex,    setCityIndex]    = useState(0);
  const [isAnalyzing,  setIsAnalyzing]  = useState(false);
  const [isSeedingPOI, setIsSeedingPOI] = useState(false);
  const [result,       setResult]       = useState(null);
  const [error,        setError]        = useState(null);
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [isMobile,     setIsMobile]     = useState(false);
  const mapRef = useRef(null);

  const city = CITIES[cityIndex];

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [cityIndex]);

  const handleAnalyze = useCallback(async () => {
    setIsAnalyzing(true);
    setError(null);
    setResult(null);
    if (isMobile) setSidebarOpen(false);

    try {
      setIsSeedingPOI(true);
      const poisRes = await fetch(`${API_BASE}/pois/fetch`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ city: city.osmName || city.name }),
      });
      if (!poisRes.ok) throw new Error(`POI fetch failed: ${poisRes.status}`);
      setIsSeedingPOI(false);

      const res = await fetch(`${API_BASE}/analyze`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city:      city.osmName || city.name,   // use OSM name for DB lookup
          centerLat: city.coords[1],
          centerLon: city.coords[0],
          priorities,
          userId:    user?.id ?? null,
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || `Server error ${res.status}`);
      }

      setResult(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setIsAnalyzing(false);
      setIsSeedingPOI(false);
    }
  }, [city, priorities, isMobile, user]);

  return (
    <div className="root">
      <div className="orb orb1" />
      <div className="orb orb2" />

      <Header
        isMobile={isMobile}
        onMenuClick={() => setSidebarOpen(o => !o)}
      />

      <main className="main">
        <Sidebar
          priorities={priorities}     setPriorities={setPriorities}
          cityIndex={cityIndex}       setCityIndex={setCityIndex}
          isAnalyzing={isAnalyzing}   isSeedingPOI={isSeedingPOI}
          result={result}             error={error}
          onAnalyze={handleAnalyze}
          isOpen={sidebarOpen}        isMobile={isMobile}
          onClose={() => setSidebarOpen(false)}
        />

        <section className="map-section">
          <div className="map-container">
            <MapView
              city={city}
              cells={result?.topCells ?? []}
              onMapReady={map => { mapRef.current = map; }}
            />
            {result && (
              <div className="legend">
                <p className="legend-title">Score</p>
                <div className="legend-bar" />
                <div className="legend-labels">
                  <span>Low</span><span>High</span>
                </div>
              </div>
            )}
          </div>

          {isMobile && !sidebarOpen && (
            <button className="fab" onClick={() => setSidebarOpen(true)}>
              ⚙ Preferences
            </button>
          )}

          {result && (
            <div className="stat-bar">
              {[
                { label: "Zones Scored", val: result.totalCells },
                { label: "Best Area",    val: result.bestArea   },
                { label: "Top Score",    val: `${result.topScore}/100` },
                { label: "Avg Score",    val: `${result.avgScore}/100` },
              ].map(s => (
                <div key={s.label} className="stat-item">
                  <span className="stat-val">{s.val}</span>
                  <span className="stat-label">{s.label}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
