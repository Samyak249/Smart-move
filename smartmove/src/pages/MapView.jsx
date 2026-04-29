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
    // maxzoom removed → heatmap stays visible at ALL zoom levels
    paint: {
      // Weight: score drives how much each cell contributes
      "heatmap-weight": [
        "interpolate", ["linear"], ["get", "score"],
        0, 0, 50, 0.5, 100, 1,
      ],

      // Intensity: ramp up strongly with zoom so merged areas stay solid
      "heatmap-intensity": [
        "interpolate", ["linear"], ["zoom"],
        8,  0.6,
        10, 1.2,
        12, 2.0,
        14, 3.5,
        16, 5.0,
        18, 7.0,
      ],

      // Radius: LARGE at city zoom to merge blobs, grows with zoom to stay
      // physically large on the ground (each cell ≈ 0.35km so we need ~35px
      // per cell at z12, more at higher zooms)
      "heatmap-radius": [
        "interpolate", ["linear"], ["zoom"],
        8,  20,
        10, 35,
        12, 55,
        13, 75,
        14, 100,
        15, 140,
        16, 200,
        18, 300,
      ],

      // Opacity: stays high all the way in — no fade-out, no circle takeover
      "heatmap-opacity": [
        "interpolate", ["linear"], ["zoom"],
        8,  0.7,
        12, 0.88,
        16, 0.82,
        18, 0.75,
      ],

      // Colour ramp: transparent core → red → amber → green
      // Using more stops for a smoother, richer gradient
      "heatmap-color": [
        "interpolate", ["linear"], ["heatmap-density"],
        0,    "rgba(0,0,0,0)",
        0.05, "rgba(239,68,68,0.0)",
        0.15, "rgba(239,68,68,0.55)",
        0.30, "rgba(251,146,60,0.75)",
        0.50, "rgba(251,191,36,0.88)",
        0.70, "rgba(163,230,53,0.92)",
        0.85, "rgba(34,197,94,0.96)",
        1.0,  "rgba(34,197,94,1)",
      ],
    },
  });

  // NO circle layer — heatmap handles all zoom levels
  // This prevents the fragmented-dots problem entirely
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
