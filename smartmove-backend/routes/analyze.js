import { Router } from "express";
import fetch      from "node-fetch";
import supabase   from "../config/supabase.js";

const router = Router();

// ── Reverse geocode ───────────────────────────────────────────────────────────
async function reverseGeocode(lat, lon, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1200 * attempt));
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=16&addressdetails=1`;
      const res  = await fetch(url, {
        headers: { "User-Agent": "SmartMove/1.0", "Accept-Language": "en" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      const addr = json.address || {};
      console.log("Nominatim:", JSON.stringify(addr));
      const name = addr.neighbourhood || addr.suburb || addr.quarter ||
                   addr.road || addr.city_district || addr.village || addr.town || null;
      const cityNames = ["dehradun","delhi","mumbai","bangalore","pune","hyderabad",
                         "chennai","kolkata","jaipur","ahmedabad","lucknow","noida"];
      if (name && !cityNames.includes(name.toLowerCase())) return name;
      lat += 0.002; lon += 0.002;
    } catch (err) {
      console.warn(`reverseGeocode attempt ${attempt} failed:`, err.message);
    }
  }
  return "City Centre";
}

// ── Haversine distance in km ──────────────────────────────────────────────────
function haversine(lat1, lon1, lat2, lon2) {
  const R  = 6371;
  const dL = ((lat2 - lat1) * Math.PI) / 180;
  const dO = ((lon2 - lon1) * Math.PI) / 180;
  const a  = Math.sin(dL/2)**2 +
    Math.cos((lat1*Math.PI)/180) * Math.cos((lat2*Math.PI)/180) * Math.sin(dO/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ── Generate grid ─────────────────────────────────────────────────────────────
// cellSizeKm: 0.35km → fine enough to show street-level variation
function generateGrid(bounds, cellSizeKm = 0.35) {
  const { minLat, maxLat, minLon, maxLon } = bounds;
  const latStep = cellSizeKm / 111;
  const midLat  = (minLat + maxLat) / 2;
  const lonStep = cellSizeKm / (111 * Math.cos((midLat * Math.PI) / 180));
  const cells   = [];
  for (let lat = minLat + latStep/2; lat < maxLat; lat += latStep)
    for (let lon = minLon + lonStep/2; lon < maxLon; lon += lonStep)
      cells.push({ lat, lon });
  return cells;
}

// ── Bounding box ──────────────────────────────────────────────────────────────
// radiusKm: 6km — tight enough to keep cells dense, wide enough to cover city
function cityBounds(centerLat, centerLon, radiusKm = 6) {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.cos((centerLat * Math.PI) / 180));
  return {
    minLat: centerLat - latDelta, maxLat: centerLat + latDelta,
    minLon: centerLon - lonDelta, maxLon: centerLon + lonDelta,
  };
}

// ── Score a cell ──────────────────────────────────────────────────────────────
// scoringRadiusKm: 0.8km → tight radius means only nearby POIs count
// This creates sharp, localised hotspots instead of one big blur
// Gaussian sigma = radius/3 → falloff is steep, centres are crisp
function scoreCell(cell, pois, priorities, scoringRadiusKm = 0.8) {
  let score = 0;
  const sigma = scoringRadiusKm / 3;
  for (const poi of pois) {
    const weight = priorities[poi.category] ?? 0;
    if (weight === 0) continue;
    const dist = haversine(cell.lat, cell.lon, poi.lat, poi.lon);
    if (dist > scoringRadiusKm) continue;
    // Gaussian falloff — drops sharply with distance
    const falloff = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    score += weight * falloff;
  }
  return score;
}

// ── Normalise 0–100 using power-law ──────────────────────────────────────────
// Power-law (squaring) creates sharp separation between good and great zones.
// Min-max makes everything look similar — avoid it.
function normalise(cells) {
  const max = Math.max(...cells.map(c => c.score));
  if (max === 0) return cells.map(c => ({ ...c, score: 0 }));
  return cells.map(c => {
    const ratio      = c.score / max;          // 0–1 linear
    const powerRatio = Math.pow(ratio, 0.5);   // sqrt: compresses low scores down, keeps highs high
    return { ...c, score: Math.round(powerRatio * 100) };
  });
}

// ── Find best cluster centroid ────────────────────────────────────────────────
function findBestClusterCentroid(sorted, topN = 15) {
  const top    = sorted.slice(0, topN);
  const avgLat = top.reduce((s, c) => s + c.lat, 0) / top.length;
  const avgLon = top.reduce((s, c) => s + c.lon, 0) / top.length;
  return top.reduce((best, c) =>
    haversine(c.lat, c.lon, avgLat, avgLon) <
    haversine(best.lat, best.lon, avgLat, avgLon) ? c : best
  );
}

// ── POST /api/analyze ─────────────────────────────────────────────────────────
router.post("/", async (req, res, next) => {
  try {
    const { city, centerLat, centerLon, priorities, userId } = req.body;

    if (!city || centerLat == null || centerLon == null || !priorities)
      return res.status(400).json({ error: "city, centerLat, centerLon, priorities required" });

    // 1. Load POIs
    const { data: pois, error: poisErr } = await supabase
      .from("pois").select("category, lat, lon").eq("city", city);
    if (poisErr) throw poisErr;
    if (!pois?.length)
      return res.status(404).json({ error: `No POIs for ${city}. Run /api/pois/fetch first.` });

    // 2. Grid: 0.35km cells over 6km radius → ~1,200 cells
    const bounds = cityBounds(centerLat, centerLon, 6);
    const cells  = generateGrid(bounds, 0.35);
    console.log(`Grid: ${cells.length} cells, ${pois.length} POIs`);

    // 3. Score with tight 0.8km Gaussian radius → sharp localised hotspots
    const scored = cells.map(cell => ({
      lat:   cell.lat,
      lon:   cell.lon,
      score: scoreCell(cell, pois, priorities, 0.6),
    }));

    // 4. Drop zero-score cells before normalising (areas with no POIs at all)
    const nonZero = scored.filter(c => c.score > 0);
    if (nonZero.length === 0)
      return res.status(404).json({ error: "No POIs found within grid. Try fetching POIs first." });

    // 5. Min-max normalise so scores spread across the full 0–100 range
    const normalised = normalise(nonZero);

    // 6. Adaptive threshold:
    //    - Sort descending
    //    - Keep cells above the 70th percentile score (not 70% of max)
    //    - This always returns a meaningful number of hotspots regardless of city density
    const sorted     = [...normalised].sort((a, b) => b.score - a.score);
    // Top 15% only — ~80–120 cells max, sharp peaks not a grid
    const p15index   = Math.floor(sorted.length * 0.15);
    const threshold  = Math.max(sorted[p15index]?.score ?? 0, 60); // also enforce min score of 60
    const topCells   = sorted.filter(c => c.score >= threshold).slice(0, 120); // hard cap at 120
    const avgScore   = Math.round(normalised.reduce((s, c) => s + c.score, 0) / normalised.length);
    const maxScore   = sorted[0]?.score ?? 0;

    // 7. Reverse geocode best cluster
    const bestCell     = findBestClusterCentroid(sorted, Math.min(15, sorted.length));
    const bestAreaName = await reverseGeocode(bestCell.lat, bestCell.lon);

    // 8. Save history — only if profile row exists (avoids FK violation)
    if (userId) {
      // Ensure profile exists first (upsert so it never fails on missing row)
      await supabase.from("profiles").upsert(
        { id: userId },
        { onConflict: "id", ignoreDuplicates: true }
      );
      const { error: histErr } = await supabase
        .from("search_history").insert({ user_id: userId, city, priorities });
      if (histErr) console.warn("History save failed:", histErr.message);
    }

    console.log(`Done: ${topCells.length} hotspot cells, best area: ${bestAreaName}`);

    res.json({
      city,
      totalCells: cells.length,
      totalPOIs:  pois.length,
      avgScore,
      topScore:   maxScore,
      bestArea:   bestAreaName,
      topCells,
    });

  } catch (err) { next(err); }
});

// ── GET /api/analyze/history ──────────────────────────────────────────────────
router.get("/history", async (req, res, next) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "userId required" });
    const { data, error } = await supabase
      .from("search_history").select("id, city, priorities, searched_at")
      .eq("user_id", userId).order("searched_at", { ascending: false }).limit(20);
    if (error) throw error;
    res.json({ history: data });
  } catch (err) { next(err); }
});

export default router;
