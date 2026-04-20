import { CITIES, facilities, facilityColors } from "../constants/data";
import PrioritySlider from "./PrioritySlider";

export default function Sidebar({
  priorities, setPriorities,
  cityIndex,  setCityIndex,
  isAnalyzing, isSeedingPOI,
  result, error,
  onAnalyze,
  isOpen, isMobile, onClose,
}) {
  const totalWeight = Object.values(priorities).reduce((a, b) => a + b, 0);

  return (
    <>
      <aside className={`sidebar ${isMobile && !isOpen ? "sidebar-hidden" : ""}`}>
        <div className="sidebar-inner">

          <p className="eyebrow">Relocate smarter</p>
          <h1 className="title">Find your<br />ideal locality.</h1>
          <p className="subtitle">
            Rank what matters to you. We score every neighborhood automatically.
          </p>

          {/* City selector */}
          <div className="field-group">
            <label className="field-label">Target City</label>
            <select
              className="city-select"
              value={cityIndex}
              onChange={e => setCityIndex(Number(e.target.value))}
            >
              {CITIES.map((c, i) => (
                <option key={c.name} value={i}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Priority sliders */}
          <div className="field-group">
            <label className="field-label">Priority Weights</label>
            <div className="slider-list">
              {facilities.map(f => (
                <PrioritySlider
                  key={f.id}
                  facility={f}
                  value={priorities[f.id]}
                  onChange={(id, val) => setPriorities(p => ({ ...p, [id]: val }))}
                />
              ))}
            </div>
          </div>

          {/* Weight bar */}
          <div className="weight-bar">
            {facilities.map(f => (
              <div
                key={f.id}
                title={f.label}
                className="weight-seg"
                style={{ flex: priorities[f.id] || 0.1, background: facilityColors[f.id] }}
              />
            ))}
          </div>
          <p className="weight-note">Total weight: {totalWeight} pts</p>

          {/* Error */}
          {error && <div className="error-note">⚠ {error}</div>}

          {/* Analyze button */}
          <button
            className={`analyze-btn ${isAnalyzing ? "loading" : ""}`}
            onClick={onAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <span>
                {isSeedingPOI ? "Loading POIs" : "Analyzing"}
                <span className="d1">.</span>
                <span className="d2">.</span>
                <span className="d3">.</span>
              </span>
            ) : result ? "✓ Re-analyze Area" : "Analyze Area →"}
          </button>

          {result && !isAnalyzing && (
            <div className="result-note">
              <span className="result-dot" />
              {result.topCells?.length} hotspots · best: {result.bestArea}
            </div>
          )}

        </div>
      </aside>

      {/* Mobile backdrop */}
      {isMobile && isOpen && (
        <div className="overlay" onClick={onClose} />
      )}
    </>
  );
}
