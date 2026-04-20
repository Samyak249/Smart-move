export default function PrioritySlider({ facility, value, onChange }) {
  return (
    <div className="slider-row">
      <div className="slider-label">
        <span className="fac-icon">{facility.icon}</span>
        <span className="fac-name">{facility.label}</span>
        <span className="fac-badge">{value}</span>
      </div>
      <div className="slider-track-wrap">
        <input
          type="range"
          min={0} max={10}
          value={value}
          onChange={e => onChange(facility.id, Number(e.target.value))}
          className="fac-slider"
        />
        <div className="slider-fill" style={{ width: `${value * 10}%` }} />
      </div>
    </div>
  );
}
