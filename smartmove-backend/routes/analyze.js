import { Router } from "express";
import fetch      from "node-fetch";
import supabase   from "../config/supabase.js";

const router = Router();

// ── Reverse geocode → neighbourhood name ─────────────────────────────────────
async function reverseGeocode(lat, lon, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1200 * attempt));

      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=16&addressdetails=1`;
      const res  = await fetch(url, {
        headers: {
          "User-Agent":      "SmartMove/1.0",
          "Accept-Language": "en",
        },
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json();
      if (json.error) throw new Error(json.error);

      const addr = json.address || {};
      console.log("Nominatim:", JSON.stringify(addr));

      const name = (
        addr.neighbourhood ||
        addr.suburb        ||
        addr.quarter       ||
        addr.road          ||
        addr.city_district ||
        addr.village       ||
        addr.town          ||
        null
      );

      // Reject if it returned the city name (too generic)
      const cityNames = ["dehradun","delhi","mumbai","bangalore","pune","hyderabad",
                         "chennai","kolkata","jaipur","ahmedabad","lucknow","noida"];
      if (name && !cityNames.includes(name.toLowerCase())) {
        return name;
      }

      lat += 0.002; lon += 0.002; // slight offset before retry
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
  const a  =
    Math.sin(dL / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dO / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Generate 0.5km grid over bounding box ────────────────────────────────────
function generateGrid(bounds, cellSizeKm = 0.5) {
  const { minLat, maxLat, minLon, maxLon } = bounds;
  const latStep = cellSizeKm / 111;
  const midLat  = (minLat + maxLat) / 2;
  const lonStep = cellSizeKm / (111 * Math.cos((midLat * Math.PI) / 180));
  const cells   = [];
  for (let lat = minLat + latStep / 2; lat < maxLat; lat += latStep) {
    for (let lon = minLon + lonStep / 2; lon < maxLon; lon += lonStep) {
      cells.push({ lat, lon });
    }
  }
  return cells;
}

// ── Bounding box around city centre ──────────────────────────────────────────
function cityBounds(centerLat, centerLon, radiusKm = 7) {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.cos((centerLat * Math.PI) / 180));
  return {
    minLat: centerLat - latDelta,
    maxLat: centerLat + latDelta,
    minLon: centerLon - lonDelta,
    maxLon: centerLon + lonDelta,
  };
}

// ── Score a cell using Gaussian falloff ──────────────────────────────────────
function scoreCell(cell, pois, priorities, radiusKm = 2) {
  let score = 0;
  for (const poi of pois) {
    const dist   = haversine(cell.lat, cell.lon, poi.lat, poi.lon);
    if (dist > radiusKm) continue;
    const weight = priorities[poi.category] ?? 0;
    if (weight === 0) continue;
    const sigma   = radiusKm / 2;
    const falloff = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    score += weight * falloff;
  }
  return score;
}

// ── Normalise scores 0–100 ────────────────────────────────────────────────────
function normalise(cells) {
  const max = Math.max(...cells.map(c => c.score));
  if (max === 0) return cells.map(c => ({ ...c, score: 0 }));
  return cells.map(c => ({ ...c, score: Math.round((c.score / max) * 100) }));
}

// ── Find centroid of top N cells ──────────────────────────────────────────────
function findBestClusterCentroid(sorted, topN = 20) {
  const top    = sorted.slice(0, topN);
  const avgLat = top.reduce((s, c) => s + c.lat, 0) / top.length;
  const avgLon = top.reduce((s, c) => s + c.lon, 0) / top.length;
  return top.reduce((best, c) =>
    haversine(c.lat, c.lon, avgLat, avgLon) < haversine(best.lat, best.lon, avgLat, avgLon) ? c : best
  );
}

// ── POST /api/analyze ─────────────────────────────────────────────────────────
// Body: { city, centerLat, centerLon, priorities, userId }
router.post("/", async (req, res, next) => {
  try {
    const { city, centerLat, centerLon, priorities, userId } = req.body;

    if (!city || centerLat == null || centerLon == null || !priorities) {
      return res.status(400).json({
        error: "city, centerLat, centerLon, and priorities are required",
      });
    }

    // 1. Load POIs from Supabase
    const { data: pois, error: poisErr } = await supabase
      .from("pois")
      .select("category, lat, lon")
      .eq("city", city);

    if (poisErr) throw poisErr;
    if (!pois || pois.length === 0) {
      return res.status(404).json({
        error: `No POIs found for ${city}. Call POST /api/pois/fetch first.`,
      });
    }

    // 2. Generate fine grid (0.5km cells over 7km radius)
    const bounds = cityBounds(centerLat, centerLon, 7);
    const cells  = generateGrid(bounds, 0.5);

    // 3. Score every cell with 2km Gaussian radius
    const scored = cells.map(cell => ({
      lat:   cell.lat,
      lon:   cell.lon,
      score: scoreCell(cell, pois, priorities, 2),
    }));

    const normalised = normalise(scored);

    // 4. Keep only top 30% scoring cells
    const sorted    = [...normalised].sort((a, b) => b.score - a.score);
    const maxScore  = sorted[0]?.score ?? 0;
    const topCells  = sorted.filter(c => c.score >= maxScore * 0.70);
    const avgScore  = Math.round(normalised.reduce((s, c) => s + c.score, 0) / normalised.length);

    // 5. Reverse geocode the best cluster centroid
    const bestCell     = findBestClusterCentroid(sorted, Math.min(20, sorted.length));
    const bestAreaName = await reverseGeocode(bestCell.lat, bestCell.lon);

    // 6. Save to search history if logged in
    if (userId) {
      const { error: histErr } = await supabase
        .from("search_history")
        .insert({ user_id: userId, city, priorities });
      if (histErr) console.warn("History save failed:", histErr.message);
    }

    // 7. Respond
    res.json({
      city,
      totalCells: normalised.length,
      totalPOIs:  pois.length,
      avgScore,
      topScore:   maxScore,
      bestArea:   bestAreaName,
      topCells,
    });

  } catch (err) {
    next(err);
  }
});

// ── GET /api/analyze/history?userId=uuid ─────────────────────────────────────
router.get("/history", async (req, res, next) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "userId is required" });

    const { data, error } = await supabase
      .from("search_history")
      .select("id, city, priorities, searched_at")
      .eq("user_id", userId)
      .order("searched_at", { ascending: false })
      .limit(20);

    if (error) throw error;
    res.json({ history: data });
  } catch (err) {
    next(err);
  }
});

export default router;
