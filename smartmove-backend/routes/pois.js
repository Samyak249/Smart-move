import { Router } from "express";
import fetch      from "node-fetch";
import supabase   from "../config/supabase.js";

const router = Router();

// ── Category → Overpass query bodies ─────────────────────────────────────────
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
    node[office=company](area.city);    way[office=company](area.city);
    node[office=commercial](area.city); way[office=commercial](area.city);
    node[building=office](area.city);   way[building=office](area.city);
    node[landuse=commercial](area.city); way[landuse=commercial](area.city);
  `,
};

// ── Build Overpass QL query ───────────────────────────────────────────────────
function buildQuery(city, queryBody) {
  return `
    [out:json][timeout:60];
    area[name="${city}"]->.city;
    (
      ${queryBody}
    );
    out center tags;
  `;
}

// ── Fetch one category from Overpass ─────────────────────────────────────────
async function fetchCategory(city, category) {
  const query = buildQuery(city, CATEGORY_QUERIES[category]);
  const res   = await fetch("https://overpass-api.de/api/interpreter", {
    method:  "POST",
    body:    `data=${encodeURIComponent(query)}`,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  if (!res.ok) throw new Error(`Overpass HTTP ${res.status} for ${category}`);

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
}

// ── Count POIs per category for a city ───────────────────────────────────────
async function getCategoryBreakdown(city) {
  const breakdown = {};
  for (const cat of Object.keys(CATEGORY_QUERIES)) {
    const { count } = await supabase
      .from("pois")
      .select("*", { count: "exact", head: true })
      .eq("city", city)
      .eq("category", cat);
    breakdown[cat] = count ?? 0;
  }
  return breakdown;
}

// ── POST /api/pois/fetch ──────────────────────────────────────────────────────
// Body: { city: "Dehradun", force: false }
router.post("/fetch", async (req, res, next) => {
  try {
    const { city, force = false } = req.body;
    if (!city) return res.status(400).json({ error: "city is required" });

    // Check if data already exists
    const { count, error: countErr } = await supabase
      .from("pois")
      .select("*", { count: "exact", head: true })
      .eq("city", city);

    if (countErr) throw countErr;

    if (count > 0 && !force) {
      return res.json({
        message: `POIs for ${city} already exist. Pass force:true to re-fetch.`,
        city, count,
        breakdown: await getCategoryBreakdown(city),
      });
    }

    // Delete stale data if force re-fetching
    if (force && count > 0) {
      const { error: delErr } = await supabase.from("pois").delete().eq("city", city);
      if (delErr) throw delErr;
      console.log(`Deleted ${count} existing POIs for ${city}`);
    }

    console.log(`Fetching POIs for ${city}...`);

    const allPOIs = [];
    const summary = {};

    // Sequential fetch — respects Overpass rate limits
    for (const category of Object.keys(CATEGORY_QUERIES)) {
      try {
        const pois = await fetchCategory(city, category);
        allPOIs.push(...pois);
        summary[category] = pois.length;
        await new Promise(r => setTimeout(r, 1000)); // 1s delay between requests
      } catch (err) {
        console.warn(`  [${category}] Failed: ${err.message}`);
        summary[category] = 0;
      }
    }

    if (allPOIs.length === 0) {
      return res.status(404).json({
        error: `No POIs found for "${city}". Check spelling or try overpass-turbo.eu.`,
      });
    }

    // Batch insert in chunks of 500
    const CHUNK = 500;
    let inserted = 0;
    for (let i = 0; i < allPOIs.length; i += CHUNK) {
      const { error: insErr } = await supabase.from("pois").insert(allPOIs.slice(i, i + CHUNK));
      if (insErr) throw insErr;
      inserted += Math.min(CHUNK, allPOIs.length - i);
    }

    console.log(`Done — inserted ${inserted} POIs for ${city}`);
    res.json({ message: "POIs fetched and stored", city, total: inserted, breakdown: summary });

  } catch (err) {
    next(err);
  }
});

// ── GET /api/pois?city=Dehradun ───────────────────────────────────────────────
router.get("/", async (req, res, next) => {
  try {
    const { city } = req.query;
    if (!city) return res.status(400).json({ error: "city is required" });

    const breakdown = await getCategoryBreakdown(city);
    const total     = Object.values(breakdown).reduce((a, b) => a + b, 0);
    res.json({ city, total, breakdown });
  } catch (err) {
    next(err);
  }
});

export default router;
