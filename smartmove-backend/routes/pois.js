import { Router } from "express";
import fetch      from "node-fetch";
import supabase   from "../config/supabase.js";

const router = Router();

const CATEGORY_QUERIES = {
  hospitals: `
    node[amenity=hospital](area.city);     way[amenity=hospital](area.city);
    node[amenity=clinic](area.city);       way[amenity=clinic](area.city);
    node[amenity=doctors](area.city);      way[amenity=doctors](area.city);
    node[amenity=pharmacy](area.city);     way[amenity=pharmacy](area.city);
  `,
  schools: `
    node[amenity=school](area.city);       way[amenity=school](area.city);
    node[amenity=college](area.city);      way[amenity=college](area.city);
    node[amenity=university](area.city);   way[amenity=university](area.city);
    node[amenity=kindergarten](area.city); way[amenity=kindergarten](area.city);
  `,
  gyms: `
    node[leisure=fitness_centre](area.city); way[leisure=fitness_centre](area.city);
    node[leisure=sports_centre](area.city);  way[leisure=sports_centre](area.city);
    node[amenity=gym](area.city);            way[amenity=gym](area.city);
  `,
  parks: `
    node[leisure=park](area.city);              way[leisure=park](area.city);
    node[leisure=garden](area.city);            way[leisure=garden](area.city);
    node[leisure=playground](area.city);        way[leisure=playground](area.city);
    node[landuse=recreation_ground](area.city); way[landuse=recreation_ground](area.city);
  `,
  supermarkets: `
    node[shop=supermarket](area.city);  way[shop=supermarket](area.city);
    node[shop=grocery](area.city);      way[shop=grocery](area.city);
    node[shop=convenience](area.city);  way[shop=convenience](area.city);
    node[shop=mall](area.city);         way[shop=mall](area.city);
  `,
  offices: `
    node[office=company](area.city);     way[office=company](area.city);
    node[office=commercial](area.city);  way[office=commercial](area.city);
    node[building=office](area.city);    way[building=office](area.city);
    node[landuse=commercial](area.city); way[landuse=commercial](area.city);
  `,
};

// ── Fetch one category from Overpass with retry ───────────────────────────────
async function fetchCategory(city, category, retries = 2) {
  const query = `
    [out:json][timeout:60];
    area[name="${city}"]->.city;
    (${CATEGORY_QUERIES[category]});
    out center tags;
  `;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Exponential backoff on retry
      if (attempt > 0) {
        const wait = 2000 * attempt;
        console.log(`  [${category}] Retry ${attempt} in ${wait}ms...`);
        await new Promise(r => setTimeout(r, wait));
      }

      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method:  "POST",
        body:    `data=${encodeURIComponent(query)}`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        // 70 second timeout — Overpass can be slow
        signal: AbortSignal.timeout(70_000),
      });

      if (res.status === 429 || res.status === 503) {
        // Rate limited — wait longer before retry
        console.warn(`  [${category}] Rate limited (${res.status}), waiting 10s...`);
        await new Promise(r => setTimeout(r, 10_000));
        continue;
      }

      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);

      const { elements = [] } = await res.json();
      const pois = elements
        .map(el => ({
          name:     el.tags?.name || category,
          category,
          lat:      el.type === "way" ? el.center?.lat : el.lat,
          lon:      el.type === "way" ? el.center?.lon : el.lon,
          city,
        }))
        .filter(p => p.lat != null && p.lon != null);

      console.log(`  [${category}] ${pois.length} POIs`);
      return pois;

    } catch (err) {
      if (attempt === retries) {
        console.warn(`  [${category}] Failed after ${retries + 1} attempts: ${err.message}`);
        return [];  // Return empty rather than crashing the whole fetch
      }
    }
  }
  return [];
}

// ── Category breakdown from DB ────────────────────────────────────────────────
async function getCategoryBreakdown(city) {
  const breakdown = {};
  for (const cat of Object.keys(CATEGORY_QUERIES)) {
    const { count } = await supabase
      .from("pois").select("*", { count: "exact", head: true })
      .eq("city", city).eq("category", cat);
    breakdown[cat] = count ?? 0;
  }
  return breakdown;
}

// ── POST /api/pois/fetch ──────────────────────────────────────────────────────
// KEY BEHAVIOUR:
//   - If city already has POIs in DB → return immediately, skip Overpass entirely
//   - Only hits Overpass on first fetch per city, or when force=true
//   - Fetches categories sequentially with 1.5s gap to stay within rate limits
router.post("/fetch", async (req, res, next) => {
  try {
    const { city, force = false } = req.body;
    if (!city) return res.status(400).json({ error: "city is required" });

    // ── DB-first check ──────────────────────────────────────────────────────
    const { count, error: countErr } = await supabase
      .from("pois").select("*", { count: "exact", head: true }).eq("city", city);
    if (countErr) throw countErr;

    if (count > 0 && !force) {
      // Data exists — return immediately without touching Overpass
      console.log(`[pois] ${city} already in DB (${count} POIs) — skipping Overpass`);
      return res.json({
        cached:    true,
        message:   `Using cached POIs for ${city}.`,
        city,
        count,
        breakdown: await getCategoryBreakdown(city),
      });
    }

    // ── Force re-fetch: delete old data ────────────────────────────────────
    if (force && count > 0) {
      await supabase.from("pois").delete().eq("city", city);
      console.log(`[pois] Deleted ${count} stale POIs for ${city}`);
    }

    // ── Fetch from Overpass ─────────────────────────────────────────────────
    console.log(`[pois] Fetching from Overpass for ${city}...`);
    const allPOIs = [];
    const summary = {};

    for (const category of Object.keys(CATEGORY_QUERIES)) {
      const pois = await fetchCategory(city, category);
      allPOIs.push(...pois);
      summary[category] = pois.length;
      // 1.5s between each category request — stays well under Overpass rate limit
      await new Promise(r => setTimeout(r, 1500));
    }

    if (allPOIs.length === 0) {
      return res.status(404).json({
        error: `No POIs found for "${city}". Check spelling or try overpass-turbo.eu.`,
      });
    }

    // ── Batch insert ────────────────────────────────────────────────────────
    const CHUNK = 500;
    for (let i = 0; i < allPOIs.length; i += CHUNK) {
      const { error: insErr } = await supabase.from("pois").insert(allPOIs.slice(i, i + CHUNK));
      if (insErr) throw insErr;
    }

    console.log(`[pois] Inserted ${allPOIs.length} POIs for ${city}`);
    res.json({
      cached:    false,
      message:   "POIs fetched from Overpass and stored.",
      city,
      total:     allPOIs.length,
      breakdown: summary,
    });

  } catch (err) { next(err); }
});

// ── GET /api/pois?city=Dehradun ───────────────────────────────────────────────
router.get("/", async (req, res, next) => {
  try {
    const { city } = req.query;
    if (!city) return res.status(400).json({ error: "city is required" });
    const breakdown = await getCategoryBreakdown(city);
    const total     = Object.values(breakdown).reduce((a, b) => a + b, 0);
    res.json({ city, total, breakdown });
  } catch (err) { next(err); }
});

export default router;
