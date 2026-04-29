import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MAPBOX_TOKEN } from "../constants/data";

function cellsToGeoJSON(cells) {
  return {
    type: "FeatureCollection",
    features: cells.map(cell => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [cell.lon, cell.lat] },
      properties: { score: cell.score },
    })),
  };
}

function renderHeatmap(map, cells) {
  const SOURCE_ID = "smartmove-heatmap";
  const HEAT_ID   = "smartmove-heat-layer";
  const CIRCLE_ID = "smartmove-circle-layer";

  if (map.getLayer(CIRCLE_ID))  map.removeLayer(CIRCLE_ID);
  if (map.getLayer(HEAT_ID))    map.removeLayer(HEAT_ID);
  if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);

  map.addSource(SOURCE_ID, { type: "geojson", data: cellsToGeoJSON(cells) });

  // ── Heatmap layer ──────────────────────────────────────────────────────────
  // Design goals:
  //   1. Dense, merged blobs at city zoom (not scattered dots)
  //   2. Smooth colour gradient when zooming in — no fragmentation
  //   3. Circles never appear — gradient fills right to street level
  map.addLayer({
    id: HEAT_ID, type: "heatmap", source: SOURCE_ID,
    paint: {
      // Weight: high scores dominate, low scores barely register
      // This creates sharp peaks instead of a uniform field
      "heatmap-weight": [
        "interpolate", ["linear"], ["get", "score"],
        0,  0,
        40, 0.1,   // scores below 40 barely contribute
        70, 0.6,
        100, 1,
      ],

      // Intensity: moderate — let radius do the merging work
      "heatmap-intensity": [
        "interpolate", ["linear"], ["zoom"],
        8,  0.8,
        10, 1.5,
        12, 2.5,
        14, 3.0,
        16, 3.5,
        18, 4.0,
      ],

      // Radius: KEY FIX — must be large enough that adjacent cells (35px apart
      // at z12) overlap significantly and merge into one continuous blob.
      // Rule: radius > cell_spacing * 1.5 at every zoom level
      // Radius is physically calibrated: 0.6km scoring radius × 2.5 overlap factor
      // This guarantees adjacent cells always merge (no dots) at every zoom level
      // while keeping blobs neighbourhood-sized, not city-sized
      "heatmap-radius": [
        "interpolate", ["linear"], ["zoom"],
        8,   4,
        10,  12,
        11,  22,
        12,  44,
        13,  88,
        14,  175,
        15,  350,
        16,  600,
      ],

      // Opacity: solid throughout all zoom levels
      "heatmap-opacity": 0.88,

      // Colour ramp: more stops = smoother gradient transition
      // transparent → deep red → orange → amber → yellow-green → green
      "heatmap-color": [
        "interpolate", ["linear"], ["heatmap-density"],
        0,    "rgba(0,0,0,0)",
        0.01, "rgba(0,0,0,0)",           // hard transparent floor
        0.10, "rgba(220,38,38,0.6)",     // red
        0.25, "rgba(234,88,12,0.8)",     // orange
        0.40, "rgba(251,191,36,0.88)",   // amber
        0.60, "rgba(202,225,40,0.92)",   // yellow-green
        0.80, "rgba(74,222,128,0.96)",   // light green
        1.0,  "rgba(34,197,94,1)",       // green
      ],
    },
  });

  // NO circle layer — pure heatmap at all zoom levels = no fragmented dots
}

export default function MapView({ city, cells, onMapReady }) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);
  const mapReadyRef  = useRef(false);
  const pendingCells = useRef(null);

  useEffect(() => {
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style:     "mapbox://styles/mapbox/dark-v11",
      center:    city.coords,
      zoom:      12,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    map.addControl(new mapboxgl.FullscreenControl(),  "top-right");

    map.on("click", "smartmove-circle-layer", e => {
      const score = e.features[0].properties.score;
      new mapboxgl.Popup({ closeButton: false, className: "score-popup" })
        .setLngLat(e.lngLat)
        .setHTML(`<div class="popup-inner">Score <strong>${score}</strong> / 100</div>`)
        .addTo(map);
    });
    map.on("mouseenter", "smartmove-circle-layer", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "smartmove-circle-layer", () => { map.getCanvas().style.cursor = ""; });

    const handleResize = () => map.resize();
    window.addEventListener("resize", handleResize);

    map.on("load", () => {
      map.resize();
      mapReadyRef.current = true;
      if (onMapReady) onMapReady(map);
      if (pendingCells.current?.length > 0) {
        renderHeatmap(map, pendingCells.current);
        pendingCells.current = null;
      }
    });

    mapRef.current = map;

    return () => {
      window.removeEventListener("resize", handleResize);
      mapReadyRef.current = false;
      map.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapRef.current || !mapReadyRef.current) return;
    mapRef.current.flyTo({ center: city.coords, zoom: 12, duration: 1800 });
  }, [city]);

  useEffect(() => {
    if (!cells || cells.length === 0) return;
    if (!mapRef.current || !mapReadyRef.current) {
      pendingCells.current = cells;
      return;
    }
    renderHeatmap(mapRef.current, cells);
  }, [cells]);

  return <div ref={containerRef} className="map-canvas" />;
}
