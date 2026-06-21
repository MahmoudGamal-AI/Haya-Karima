/**
 * Master Data Service — Central hub for all Hayah Karima project data.
 * Enriches raw master.json with classifications, provides spatial queries,
 * gap analysis, and district-level statistics.
 */

import rawData from "../data/master.json";

/* ─────────────────── TYPES ─────────────────── */

export type ProjectType = "إنشاء" | "تطوير" | "رفع كفاءة" | "توسع" | "تعلية" | "إنشاء وتطوير" | "أخرى";
export type SectorType = "المدارس" | "الوحدات الصحية" | "محطات الصرف" | "محطات المياه";
export type AmenityMapping = "school" | "hospital" | "sewage_station" | "water_station";

export interface EnrichedProject {
  id: string;
  center: string;        // المركز
  sector: SectorType;    // القطاع
  number: number;        // الرقم
  name: string;          // اسم المشروع
  lng: number;           // خط الطول (corrected)
  lat: number;           // دائرة العرض (corrected)
  projectType: ProjectType;
  amenityType: AmenityMapping;
}

export interface DistrictStats {
  id: string;
  name: string;
  totalProjects: number;
  bySector: Record<string, number>;
  byType: Record<string, number>;
  center: [number, number]; // [lng, lat]
  bbox: [number, number, number, number]; // [south, west, north, east]
  projects: EnrichedProject[];
}

export interface GapAnalysisResult {
  lat: number;
  lng: number;
  gapScore: number;         // 0-100, higher = more underserved
  distanceToNearest: number; // km
  nearbyProjectCount: number;
  populationDensityFactor: number;
  infrastructureSynergy: number;
  nearestProjects: EnrichedProject[];
  targetAreaName: string;
}

/* ─────────────────── CLASSIFICATION ─────────────────── */

function classifyProjectType(name: string): ProjectType {
  const n = name.toLowerCase();
  if (n.includes("تطوير") && (n.includes("انشاء") || n.includes("إنشاء"))) return "إنشاء وتطوير";
  if (n.includes("تطوير")) return "تطوير";
  if (n.includes("رفع كفاءة")) return "رفع كفاءة";
  if (n.includes("توسع")) return "توسع";
  if (n.includes("تعلية")) return "تعلية";
  if (n.includes("استكمال") || n.includes("انشاء") || n.includes("إنشاء")) return "إنشاء";
  return "إنشاء"; // default for new construction
}

function mapSectorToAmenity(sector: string): AmenityMapping {
  switch (sector) {
    case "المدارس": return "school";
    case "الوحدات الصحية": return "hospital";
    case "محطات الصرف": return "sewage_station";
    case "محطات المياه": return "water_station";
    default: return "school";
  }
}

/* ─────────────────── DATA ENRICHMENT ─────────────────── */

function enrichData(): EnrichedProject[] {
  return (rawData as any[])
    .map((d, i) => {
      let lng = d["خط الطول"] as number;
      let lat = d["دائرة العرض"] as number;

      // Fix swapped/bad coordinates: lng should be ~32, lat should be ~26
      if (lng < 30 && lat < 28) {
        // Both are lat values — use lat as lng approximation from district center
        // Skip this record as it has invalid coordinates
        return null;
      }
      if (lng > 33 || lat > 28 || lat < 24) {
        return null; // out of Qena range
      }

      return {
        id: `hk-${d["المركز"]}-${d["القطاع"]}-${d["الرقم"]}-${i}`,
        center: d["المركز"] as string,
        sector: d["القطاع"] as SectorType,
        number: d["الرقم"] as number,
        name: (d["اسم المشروع"] as string).trim(),
        lng,
        lat,
        projectType: classifyProjectType(d["اسم المشروع"] || ""),
        amenityType: mapSectorToAmenity(d["القطاع"]),
      };
    })
    .filter(Boolean) as EnrichedProject[];
}

export const allProjects: EnrichedProject[] = enrichData();

/* ─────────────────── SECTOR COLORS ─────────────────── */

export const SECTOR_COLORS: Record<string, string> = {
  "المدارس": "#10b981",
  "الوحدات الصحية": "#ef4444",
  "محطات الصرف": "#f59e0b",
  "محطات المياه": "#3b82f6",
};

export const AMENITY_COLORS: Record<AmenityMapping, string> = {
  school: "#10b981",
  hospital: "#ef4444",
  sewage_station: "#f59e0b",
  water_station: "#3b82f6",
};

export const AMENITY_LABELS: Record<AmenityMapping, string> = {
  school: "مدرسة",
  hospital: "وحدة صحية / مستشفى",
  sewage_station: "محطة صرف صحي",
  water_station: "محطة مياه",
};

/* ─────────────────── DISTRICT DEFINITIONS ─────────────────── */

export interface District {
  id: string;
  name: string;
  nameAr: string;
  center: [number, number]; // [lng, lat]
  bbox: [number, number, number, number]; // [south, west, north, east]
}

// Compute districts dynamically from data + static definitions
export const DISTRICTS: District[] = [
  { id: "abu_tesht", name: "abu_tesht", nameAr: "ابو تشت", center: [32.0625, 26.1200], bbox: [26.0500, 31.9800, 26.1950, 32.1700] },
  { id: "el_waqf", name: "el_waqf", nameAr: "الوقف", center: [32.4200, 26.0830], bbox: [26.0550, 32.3500, 26.1100, 32.4800] },
  { id: "dishna", name: "dishna", nameAr: "دشنا", center: [32.4550, 26.1450], bbox: [26.0700, 32.3400, 26.2000, 32.5700] },
  { id: "farshut", name: "farshut", nameAr: "فرشوط", center: [32.1500, 26.0550], bbox: [25.9900, 32.1000, 26.1200, 32.2000] },
  { id: "qous", name: "qous", nameAr: "قوص", center: [32.7900, 25.8800], bbox: [25.7400, 32.7300, 25.9700, 32.8900] },
  // Centers without master.json data — kept for map/AI coverage
  { id: "qena", name: "qena", nameAr: "مركز قنا", center: [32.7214, 26.1642], bbox: [26.1000, 32.6500, 26.2500, 32.8000] },
  { id: "naga_hammadi", name: "naga_hammadi", nameAr: "نجع حمادي", center: [32.2415, 26.0511], bbox: [26.0000, 32.1500, 26.1500, 32.3000] },
  { id: "qift", name: "qift", nameAr: "قفط", center: [32.8105, 25.9983], bbox: [25.9500, 32.7500, 26.0500, 32.8500] },
  { id: "naqada", name: "naqada", nameAr: "نقادة", center: [32.7144, 25.9083], bbox: [25.8500, 32.6500, 25.9500, 32.7500] },
];

/* ─────────────────── QUERY FUNCTIONS ─────────────────── */

export function getProjectsByDistrict(districtNameAr: string): EnrichedProject[] {
  return allProjects.filter(p => p.center === districtNameAr);
}

export function getProjectsBySector(sector: SectorType): EnrichedProject[] {
  return allProjects.filter(p => p.sector === sector);
}

export function getProjectsByAmenity(amenity: AmenityMapping): EnrichedProject[] {
  return allProjects.filter(p => p.amenityType === amenity);
}

export function getProjectsInBbox(bbox: [number, number, number, number]): EnrichedProject[] {
  const [south, west, north, east] = bbox;
  return allProjects.filter(p =>
    p.lat >= south && p.lat <= north && p.lng >= west && p.lng <= east
  );
}

export function getDistrictStats(): DistrictStats[] {
  return DISTRICTS.map(d => {
    const projects = getProjectsByDistrict(d.nameAr);
    const bySector: Record<string, number> = {};
    const byType: Record<string, number> = {};

    projects.forEach(p => {
      bySector[p.sector] = (bySector[p.sector] || 0) + 1;
      byType[p.projectType] = (byType[p.projectType] || 0) + 1;
    });

    return {
      id: d.id,
      name: d.nameAr,
      totalProjects: projects.length,
      bySector,
      byType,
      center: d.center,
      bbox: d.bbox,
      projects,
    };
  });
}

/* ─────────────────── SPATIAL FUNCTIONS ─────────────────── */

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestProjects(
  lat: number,
  lng: number,
  amenity: AmenityMapping,
  maxCount = 5,
  maxDistKm = 50
): { project: EnrichedProject; distance: number }[] {
  const matching = allProjects.filter(p => p.amenityType === amenity);

  return matching
    .map(p => ({ project: p, distance: haversineKm(lat, lng, p.lat, p.lng) }))
    .filter(r => r.distance <= maxDistKm)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, maxCount);
}

export function findAllNearbyProjects(
  lat: number,
  lng: number,
  maxDistKm = 5
): { project: EnrichedProject; distance: number }[] {
  return allProjects
    .map(p => ({ project: p, distance: haversineKm(lat, lng, p.lat, p.lng) }))
    .filter(r => r.distance <= maxDistKm)
    .sort((a, b) => a.distance - b.distance);
}

/**
 * Multi-Factor Gap Analysis — finds the most underserved location
 * for a given amenity type within a district.
 */
export function analyzeGaps(
  amenity: AmenityMapping,
  district: District
): GapAnalysisResult {
  const [south, west, north, east] = district.bbox;
  const existingOfType = allProjects.filter(
    p => p.amenityType === amenity &&
      p.lat >= south && p.lat <= north &&
      p.lng >= west && p.lng <= east
  );
  const allInDistrict = allProjects.filter(
    p => p.lat >= south && p.lat <= north &&
      p.lng >= west && p.lng <= east
  );

  // Generate a grid of candidate points
  const gridSteps = 20;
  const latStep = (north - south) / gridSteps;
  const lngStep = (east - west) / gridSteps;

  let bestCandidate: GapAnalysisResult = {
    lat: district.center[1],
    lng: district.center[0],
    gapScore: 0,
    distanceToNearest: 0,
    nearbyProjectCount: 0,
    populationDensityFactor: 50,
    infrastructureSynergy: 0,
    nearestProjects: [],
    targetAreaName: district.nameAr,
  };

  for (let i = 1; i < gridSteps; i++) {
    for (let j = 1; j < gridSteps; j++) {
      const testLat = south + i * latStep;
      const testLng = west + j * lngStep;

      // Factor 1: Distance to nearest same-type facility (40% weight)
      let distToNearest = existingOfType.length === 0 ? 15 : Infinity;
      for (const f of existingOfType) {
        const d = haversineKm(testLat, testLng, f.lat, f.lng);
        if (d < distToNearest) distToNearest = d;
      }
      const distScore = Math.min(distToNearest / 15, 1) * 100; // normalize to 0-100

      // Factor 2: Count same-type facilities within 5km (20% weight) — fewer = higher score
      const nearby5km = existingOfType.filter(
        f => haversineKm(testLat, testLng, f.lat, f.lng) <= 5
      ).length;
      const densityScore = Math.max(0, 100 - nearby5km * 25);

      // Factor 3: Infrastructure synergy — other HK projects nearby (15% weight)
      const otherProjects = allInDistrict.filter(
        f => f.amenityType !== amenity &&
          haversineKm(testLat, testLng, f.lat, f.lng) <= 3
      );
      const synergyScore = Math.min(otherProjects.length * 15, 100);

      // Factor 4: Population proxy — distance from district center (25% weight)
      // Closer to center = higher population density assumption
      const distFromCenter = haversineKm(
        testLat, testLng,
        district.center[1], district.center[0]
      );
      const popScore = Math.max(0, 100 - distFromCenter * 10);

      // Weighted composite score
      const totalScore =
        distScore * 0.40 +
        densityScore * 0.20 +
        synergyScore * 0.15 +
        popScore * 0.25;

      if (totalScore > bestCandidate.gapScore) {
        bestCandidate = {
          lat: testLat,
          lng: testLng,
          gapScore: totalScore,
          distanceToNearest: distToNearest,
          nearbyProjectCount: nearby5km,
          populationDensityFactor: popScore,
          infrastructureSynergy: synergyScore,
          nearestProjects: existingOfType
            .map(f => ({
              project: f,
              dist: haversineKm(testLat, testLng, f.lat, f.lng),
            }))
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 3)
            .map(r => r.project),
          targetAreaName: district.nameAr,
        };
      }
    }
  }

  return bestCandidate;
}

/* ─────────────────── GEOJSON CONVERTERS ─────────────────── */

export function toGeoJSON(projects: EnrichedProject[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: projects.map(p => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [p.lng, p.lat],
      },
      properties: {
        id: p.id,
        name: p.name,
        center: p.center,
        sector: p.sector,
        projectType: p.projectType,
        amenityType: p.amenityType,
        color: SECTOR_COLORS[p.sector] || "#6b7280",
      },
    })),
  };
}

/**
 * Get a summary text for a district — used by AI prompts
 */
export function getDistrictSummaryForAI(districtNameAr: string): string {
  const projects = getProjectsByDistrict(districtNameAr);
  if (projects.length === 0) return `لا توجد بيانات مشاريع لمركز ${districtNameAr} في قاعدة البيانات.`;

  const bySector: Record<string, number> = {};
  const byType: Record<string, number> = {};
  projects.forEach(p => {
    bySector[p.sector] = (bySector[p.sector] || 0) + 1;
    byType[p.projectType] = (byType[p.projectType] || 0) + 1;
  });

  let summary = `مركز ${districtNameAr} يحتوي على ${projects.length} مشروع ضمن مبادرة حياة كريمة:\n`;
  summary += `القطاعات: ${Object.entries(bySector).map(([k, v]) => `${k}: ${v}`).join("، ")}\n`;
  summary += `أنواع المشاريع: ${Object.entries(byType).map(([k, v]) => `${k}: ${v}`).join("، ")}\n`;
  summary += `أسماء بعض المشاريع: ${projects.slice(0, 5).map(p => p.name).join("، ")}`;

  return summary;
}
