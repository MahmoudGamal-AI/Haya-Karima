/**
 * GeoAI Service v2 — Powered by real Hayah Karima project data + OSM + Groq AI.
 * 
 * Key improvements over v1:
 * 1. Uses REAL master.json data as PRIMARY source (not just OSM)
 * 2. Multi-Factor Gap Analysis algorithm
 * 3. Enriched AI prompts with actual project data
 * 4. New analysis types (sewage, water, infrastructure)
 * 5. OSM data merged as SECONDARY source
 * 6. Caching + AbortController support
 */

import {
  allProjects,
  analyzeGaps,
  findNearestProjects,
  findAllNearbyProjects,
  getProjectsByDistrict,
  getDistrictSummaryForAI,
  DISTRICTS,
  type District,
  type AmenityMapping,
  type EnrichedProject,
  type GapAnalysisResult,
} from "./masterDataService";

/* ─────────────────── TYPES ─────────────────── */

export type AmenityType =
  | "hospital"
  | "school"
  | "post_office"
  | "youth_center"
  | "fire_station"
  | "sewage_station"
  | "water_station"
  | "infrastructure";

export interface GeoFeature {
  id: number | string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
  type: string;
  source: "osm" | "master"; // track data source
}

export interface Recommendation {
  lat: number;
  lng: number;
  reasoning: string;
  score: number;
  gapAnalysis: GapAnalysisResult | null;
  nearbyProjects: EnrichedProject[];
  existingCount: number;
  distanceToNearest: number;
}

// Re-export District type from masterDataService
export { DISTRICTS as QENA_DISTRICTS };
export type { District };

/* ─────────────────── CONFIG ─────────────────── */

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const GROQ_MODEL = "openai/gpt-oss-120b";

/* ─────────────────── OSM CACHE ─────────────────── */

const osmCache = new Map<string, { data: GeoFeature[]; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

function getCachedOSM(key: string): GeoFeature[] | null {
  const cached = osmCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;
  return null;
}

/* ─────────────────── MAP AMENITY → MASTER DATA ─────────────────── */

function amenityToMasterMapping(amenity: AmenityType): AmenityMapping | null {
  switch (amenity) {
    case "school": return "school";
    case "hospital": return "hospital";
    case "sewage_station": return "sewage_station";
    case "water_station": return "water_station";
    default: return null;
  }
}

function amenityToLabel(amenity: AmenityType): string {
  const labels: Record<AmenityType, string> = {
    hospital: "مستشفى / مركز طبي",
    school: "مدرسة جديدة",
    post_office: "مكتب بريد / مجمع خدمات",
    youth_center: "مركز شباب / ملعب رياضي",
    fire_station: "وحدة إطفاء حريق",
    sewage_station: "محطة صرف صحي",
    water_station: "محطة مياه",
    infrastructure: "مشروع بنية تحتية شامل",
  };
  return labels[amenity];
}

/* ─────────────────── OSM FETCHING ─────────────────── */

export async function fetchOsmAmenities(
  amenity: AmenityType,
  bbox: [number, number, number, number],
  signal?: AbortSignal
): Promise<GeoFeature[]> {
  const cacheKey = `${amenity}-${bbox.join(",")}`;
  const cached = getCachedOSM(cacheKey);
  if (cached) return cached;

  const [s, w, n, e] = bbox;

  let osmFilter = "";
  if (amenity === "hospital") osmFilter = '["amenity"~"hospital|clinic"]';
  else if (amenity === "school") osmFilter = '["amenity"="school"]';
  else if (amenity === "post_office") osmFilter = '["amenity"="post_office"]';
  else if (amenity === "youth_center") osmFilter = '["leisure"~"pitch|sports_centre"]';
  else if (amenity === "fire_station") osmFilter = '["amenity"="fire_station"]';
  else if (amenity === "sewage_station") osmFilter = '["man_made"~"wastewater_plant|water_works"]';
  else if (amenity === "water_station") osmFilter = '["man_made"="water_works"]';
  else if (amenity === "infrastructure") osmFilter = '["building"="industrial"]';

  const query = `
    [out:json][timeout:15];
    (
      node${osmFilter}(${s},${w},${n},${e});
      way${osmFilter}(${s},${w},${n},${e});
    );
    out center;
  `;

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal,
    });

    if (!response.ok) return [];
    const data = await response.json();

    const features: GeoFeature[] = data.elements
      .map((el: any) => ({
        id: el.id,
        lat: el.lat || el.center?.lat,
        lon: el.lon || el.center?.lon,
        tags: el.tags || {},
        type: el.type,
        source: "osm" as const,
      }))
      .filter((el: any) => el.lat && el.lon);

    osmCache.set(cacheKey, { data: features, timestamp: Date.now() });
    return features;
  } catch (err: any) {
    if (err.name === "AbortError") return [];
    console.error("OSM fetch failed:", err);
    return [];
  }
}

export async function fetchOsmPlaces(
  bbox: [number, number, number, number],
  signal?: AbortSignal
): Promise<{ id: number; lat: number; lon: number; name: string }[]> {
  const cacheKey = `places-${bbox.join(",")}`;
  const cached = getCachedOSM(cacheKey);
  if (cached) return cached.map(f => ({ id: f.id as number, lat: f.lat, lon: f.lon, name: f.tags.name || "منطقة سكنية" }));

  const [s, w, n, e] = bbox;
  // Comprehensive query: villages, towns, hamlets, residential areas, AND major buildings
  const query = `
    [out:json][timeout:20];
    (
      node["place"~"village|town|hamlet|suburb|neighbourhood|city_block|quarter"](${s},${w},${n},${e});
      node["landuse"="residential"](${s},${w},${n},${e});
      way["landuse"="residential"](${s},${w},${n},${e});
      node["amenity"~"marketplace|townhall|community_centre"](${s},${w},${n},${e});
    );
    out center;
  `;

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal,
    });

    if (!response.ok) return [];
    const data = await response.json();

    const places = data.elements
      .map((el: any) => ({
        id: el.id,
        lat: el.lat || el.center?.lat,
        lon: el.lon || el.center?.lon,
        name: el.tags?.["name:ar"] || el.tags?.name || "منطقة سكنية",
      }))
      .filter((el: any) => el.lat && el.lon);

    // Cache as GeoFeatures for reuse
    osmCache.set(cacheKey, {
      data: places.map((p: any) => ({ id: p.id, lat: p.lat, lon: p.lon, tags: { name: p.name }, type: "node", source: "osm" as const })),
      timestamp: Date.now(),
    });

    return places;
  } catch (err: any) {
    if (err.name === "AbortError") return [];
    return [];
  }
}

/* ─────────────────── MERGE MASTER + OSM DATA ─────────────────── */

function masterProjectsToGeoFeatures(projects: EnrichedProject[]): GeoFeature[] {
  return projects.map(p => ({
    id: p.id,
    lat: p.lat,
    lon: p.lng,
    tags: { name: p.name, sector: p.sector, type: p.projectType },
    type: "master",
    source: "master" as const,
  }));
}

function deduplicateFeatures(
  masterFeatures: GeoFeature[],
  osmFeatures: GeoFeature[],
  thresholdKm = 0.15
): GeoFeature[] {
  const merged = [...masterFeatures];

  for (const osmF of osmFeatures) {
    const isDuplicate = masterFeatures.some(mf => {
      const dist = haversineKm(mf.lat, mf.lon, osmF.lat, osmF.lon);
      return dist < thresholdKm;
    });
    if (!isDuplicate) {
      merged.push(osmF);
    }
  }

  return merged;
}

/* ─────────────────── DISTANCE CALCULATION ─────────────────── */

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ─────────────────── GROQ AI CALL ─────────────────── */

async function callGroqAI(
  amenityType: AmenityType,
  districtName: string,
  targetAreaName: string,
  existingCount: number,
  lat: number,
  lng: number,
  distanceToNearest: number,
  districtSummary: string,
  nearbyProjectNames: string[],
  gapAnalysis: GapAnalysisResult | null,
  signal?: AbortSignal
): Promise<{ reasoning: string; score: number }> {
  const amenityNameAr = amenityToLabel(amenityType);

  const gapSection = gapAnalysis
    ? `
## نتائج تحليل الفجوات (Multi-Factor Gap Score):
| المؤشر | القيمة | التفسير |
|--------|--------|---------|
| درجة الفجوة الكلية | ${gapAnalysis.gapScore.toFixed(1)}/100 | ${gapAnalysis.gapScore > 60 ? "فجوة حادة تستدعي تدخل عاجل" : gapAnalysis.gapScore > 35 ? "فجوة متوسطة" : "فجوة منخفضة"} |
| المسافة لأقرب مرفق مشابه | ${gapAnalysis.distanceToNearest.toFixed(2)} كم | ${gapAnalysis.distanceToNearest > 3 ? "بعيد جداً — عجز واضح" : "في النطاق المقبول"} |
| عدد المرافق في نطاق 5 كم | ${gapAnalysis.nearbyProjectCount} | ${gapAnalysis.nearbyProjectCount < 2 ? "نقص حاد" : "تغطية جزئية"} |
| مؤشر الكثافة السكانية | ${gapAnalysis.populationDensityFactor.toFixed(0)}% | يعكس الطلب المحتمل |
| تكامل البنية التحتية | ${gapAnalysis.infrastructureSynergy.toFixed(0)}% | فرصة التكامل مع المشاريع المجاورة |`
    : "";

  const nearbySection = nearbyProjectNames.length > 0
    ? `\n## مشاريع حياة كريمة المحيطة (في نطاق 5 كم):\n${nearbyProjectNames.map((n, i) => `${i + 1}. ${n}`).join("\n")}\n\nهذه المشاريع تمثل فرصاً حقيقية للتكامل الخدمي والتشغيلي.`
    : "\nلا توجد مشاريع حياة كريمة قريبة — مما يؤكد وجود فجوة خدمية حادة.";

  const systemPrompt = `أنت "GeoAI Advisor" — مستشار ذكاء اصطناعي جغرافي متقدم ومتخصص في التخطيط العمراني الاستراتيجي لمبادرة "حياة كريمة" الرئاسية بمحافظة قنا، صعيد مصر.

خبرتك تشمل:
- التحليل المكاني متعدد العوامل (Multi-Factor Spatial Analysis)
- نمذجة الفجوات الخدمية وتحليل العجز في البنية التحتية
- تخطيط توزيع المرافق العامة بناءً على الكثافة السكانية
- تقييم أثر المشاريع التنموية على المجتمعات المحلية في صعيد مصر

أسلوبك:
- مهني واستشاري رفيع المستوى
- مبني على أرقام وحقائق وليس عبارات عامة
- تذكر أسماء القرى والمشاريع المحددة
- تربط بين البيانات والتوصيات بشكل منطقي
- تقدم رؤية استراتيجية واضحة

ممنوع: العبارات العامة مثل "يحقق التكامل" أو "يخدم شريحة واسعة" بدون ذكر أرقام أو أسماء محددة.`;

  const userPrompt = `# طلب تحليل موقع: ${amenityNameAr} جديد

## المركز: ${districtName} — محافظة قنا
## الموقع المقترح: "${targetAreaName}" (${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E)

## بيانات المركز:
${districtSummary}

## البيانات المكانية:
- إجمالي المرافق المشابهة الموجودة: ${existingCount}
- أقرب مرفق مشابه يبعد: ${distanceToNearest.toFixed(2)} كم
- المنطقة المستهدفة: ${targetAreaName}
${gapSection}
${nearbySection}

---

## المطلوب:
اكتب تحليلاً استراتيجياً احترافياً (6-8 أسطر) يتضمن:

1. **لماذا "${targetAreaName}" تحديداً؟** — اذكر الموقع الجغرافي وعلاقته بالقرى المحيطة
2. **تحليل الفجوة**: استخدم الأرقام الفعلية (المسافة ${distanceToNearest.toFixed(1)} كم، عدد المرافق ${existingCount}) لإثبات الحاجة
3. **فرص التكامل**: اذكر مشاريع حياة كريمة المحيطة بالاسم وكيف يمكن التكامل معها تحديداً
4. **الأثر المتوقع**: عدد السكان المستفيدين التقديري ونطاق الخدمة

أرجع الرد بصيغة JSON فقط:
{"reasoning": "التحليل الكامل هنا...", "score": رقم من 75 إلى 99}`;

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.5,
        max_tokens: 1200,
      }),
      signal,
    });

    if (!response.ok) {
      console.error("Groq API Error:", response.status, await response.text());
      throw new Error("Groq API failed");
    }

    const data = await response.json();
    const raw = data.choices[0]?.message?.content || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      try {
        const content = JSON.parse(jsonMatch[0]);
        return {
          reasoning: content.reasoning || raw,
          score: Math.min(99, Math.max(75, content.score || 85)),
        };
      } catch {
        return { reasoning: raw.replace(/```json|```/g, "").trim(), score: 85 };
      }
    }

    return { reasoning: raw.replace(/```json|```/g, "").trim(), score: 85 };
  } catch (error: any) {
    if (error.name === "AbortError") throw error;
    console.error("Groq error:", error);

    // Rich fallback with real data
    const nearbyNames = nearbyProjectNames.slice(0, 3).join("، ");
    const gapText = gapAnalysis
      ? `بدرجة فجوة خدمية ${gapAnalysis.gapScore.toFixed(0)}/100`
      : "";
    return {
      reasoning: `يكشف التحليل المكاني لمركز ${districtName} عن فجوة خدمية واضحة في منطقة "${targetAreaName}"${gapText ? " " + gapText : ""}. يبعد أقرب ${amenityNameAr} مسافة ${distanceToNearest.toFixed(1)} كم، بينما لا يتجاوز عدد المرافق المشابهة في المحيط ${existingCount} مرفقاً. ${nearbyNames ? `تحيط بالموقع مشاريع حياة كريمة قائمة تشمل: ${nearbyNames}، مما يوفر فرصة حقيقية للتكامل الخدمي وتعظيم الأثر التنموي.` : `غياب مشاريع حياة كريمة القريبة يؤكد أولوية هذا الموقع لسد العجز الخدمي.`} إنشاء ${amenityNameAr} هنا سيخدم تقديرياً ${Math.round(distanceToNearest * 2000 + 3000)} مواطن في نطاق 3 كم.`,
      score: Math.min(92, Math.max(80, gapAnalysis ? Math.round(gapAnalysis.gapScore * 0.9) : 85)),
    };
  }
}

/* ─────────────────── MAIN ANALYSIS FUNCTION ─────────────────── */

export async function analyzeAreaForNewFacility(
  amenity: AmenityType,
  district: District,
  signal?: AbortSignal
): Promise<{
  existing: GeoFeature[];
  recommendation: Recommendation | null;
}> {
  const bbox = district.bbox;
  const masterMapping = amenityToMasterMapping(amenity);

  // Step 1: Get existing facilities from MASTER DATA (primary)
  let masterFeatures: GeoFeature[] = [];
  let masterProjects: EnrichedProject[] = [];

  if (masterMapping) {
    masterProjects = allProjects.filter(
      p =>
        p.amenityType === masterMapping &&
        p.lat >= bbox[0] && p.lat <= bbox[2] &&
        p.lng >= bbox[1] && p.lng <= bbox[3]
    );
    masterFeatures = masterProjectsToGeoFeatures(masterProjects);
  }

  // Step 2: Get from OSM (secondary) + Populated places concurrently
  const [osmFeatures, populatedPlaces] = await Promise.all([
    fetchOsmAmenities(amenity, bbox, signal),
    fetchOsmPlaces(bbox, signal),
  ]);

  // Step 3: Merge and deduplicate
  const allExisting = deduplicateFeatures(masterFeatures, osmFeatures);

  // Step 4: Multi-Factor Gap Analysis using master data
  let gapResult: GapAnalysisResult | null = null;
  if (masterMapping) {
    gapResult = analyzeGaps(masterMapping, district);
  }

  // Step 5: Build candidates from REAL settlements only (no farmland/desert)
  // Priority: OSM villages/towns → master project locations (exact, no offset)
  const candidatePoints: { lat: number; lon: number; name: string }[] = [];

  // Primary: OSM populated places — these are ALWAYS real settlements
  for (const p of populatedPlaces) {
    candidatePoints.push({ lat: p.lat, lon: p.lon, name: p.name });
  }

  // Fallback ONLY if OSM returned nothing: use master project locations (exact coords)
  if (candidatePoints.length < 3) {
    const districtProjects = allProjects.filter(
      p => p.lat >= bbox[0] && p.lat <= bbox[2] && p.lng >= bbox[1] && p.lng <= bbox[3]
    );
    for (const p of districtProjects) {
      // Use EXACT coords — these are real locations, no random offset
      const isDup = candidatePoints.some(
        c => haversineKm(c.lat, c.lon, p.lat, p.lng) < 0.2
      );
      if (!isDup) {
        candidatePoints.push({ lat: p.lat, lon: p.lng, name: p.center || p.name });
      }
    }
  }

  // Last resort: district center
  if (candidatePoints.length === 0) {
    candidatePoints.push({
      lat: district.center[1],
      lon: district.center[0],
      name: district.nameAr,
    });
  }

  // Step 6: Score each candidate — find most underserved settlement
  let bestLat = candidatePoints[0].lat;
  let bestLng = candidatePoints[0].lon;
  let bestName = candidatePoints[0].name;
  let bestDist = 0;
  let bestScore = -1;

  for (const pt of candidatePoints) {
    let minDist = Infinity;
    for (const f of allExisting) {
      const d = haversineKm(pt.lat, pt.lon, f.lat, f.lon);
      if (d < minDist) minDist = d;
    }
    if (minDist === Infinity) minDist = 10;

    // Gap analysis bonus
    let gapBonus = 0;
    if (gapResult) {
      const distToGap = haversineKm(pt.lat, pt.lon, gapResult.lat, gapResult.lng);
      gapBonus = Math.max(0, 1 - distToGap / 10) * gapResult.gapScore * 0.3;
    }

    const score = minDist + gapBonus;
    if (score > bestScore) {
      bestScore = score;
      bestLat = pt.lat;
      bestLng = pt.lon;
      bestName = pt.name;
      bestDist = minDist;
    }
  }

  // Step 7: Find nearby HK projects for context
  const nearbyHK = findAllNearbyProjects(bestLat, bestLng, 5);

  // Step 8: Get AI reasoning from Groq
  const districtSummary = getDistrictSummaryForAI(district.nameAr);
  const nearbyProjectNames = nearbyHK.slice(0, 6).map(
    r => `${r.project.name} (${r.project.sector}) — ${r.distance.toFixed(1)} كم`
  );

  const groqResponse = await callGroqAI(
    amenity,
    district.nameAr,
    bestName,
    allExisting.length,
    bestLat,
    bestLng,
    bestDist,
    districtSummary,
    nearbyProjectNames,
    gapResult,
    signal
  );

  return {
    existing: allExisting,
    recommendation: {
      lat: bestLat,
      lng: bestLng,
      reasoning: groqResponse.reasoning,
      score: groqResponse.score,
      gapAnalysis: gapResult,
      nearbyProjects: nearbyHK.slice(0, 5).map(r => r.project),
      existingCount: allExisting.length,
      distanceToNearest: bestDist,
    },
  };
}
