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

  map.addLayer({
    id: HEAT_ID, type: "heatmap", source: SOURCE_ID, maxzoom: 15,
    paint: {
      "heatmap-weight":    ["interpolate", ["linear"], ["get", "score"], 60, 0.5, 100, 1],
      "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 5],
      "heatmap-radius":    ["interpolate", ["linear"], ["zoom"], 10, 50, 12, 80, 15, 130],
      "heatmap-opacity":   ["interpolate", ["linear"], ["zoom"], 12, 0.88, 15, 0.5],
      "heatmap-color": [
        "interpolate", ["linear"], ["heatmap-density"],
        0,    "rgba(0,0,0,0)",
        0.15, "rgba(239,68,68,0.4)",
        0.45, "rgba(251,191,36,0.75)",
        0.75, "rgba(132,204,22,0.9)",
        1,    "rgba(34,197,94,1)",
      ],
    },
  });

  map.addLayer({
    id: CIRCLE_ID, type: "circle", source: SOURCE_ID, minzoom: 14,
    paint: {
      "circle-radius":       ["interpolate", ["linear"], ["zoom"], 14, 14, 17, 40],
      "circle-color":        ["interpolate", ["linear"], ["get", "score"], 60, "#f59e0b", 80, "#84cc16", 100, "#22c55e"],
      "circle-opacity":      0.82,
      "circle-stroke-width": 1.5,
      "circle-stroke-color": "rgba(255,255,255,0.2)",
      "circle-blur":         0.2,
    },
  });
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
