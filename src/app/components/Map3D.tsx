import { motion, AnimatePresence } from "motion/react";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import Map, { NavigationControl, FullscreenControl, Source, Layer, Marker, Popup } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import { Locate, Compass, Pause } from "lucide-react";
import { circle as turfCircle, point as turfPoint } from "@turf/turf";

import { analyzeAreaForNewFacility, QENA_DISTRICTS } from "../services/geoService";
import type { AmenityType, GeoFeature, Recommendation, District } from "../services/geoService";
import { allProjects, toGeoJSON, getProjectsByDistrict, SECTOR_COLORS } from "../services/masterDataService";
import type { EnrichedProject } from "../services/masterDataService";

import { AIControlPanel } from "./map/AIControlPanel";
import { MapFilters } from "./map/MapFilters";
import { RecommendationCard } from "./map/RecommendationCard";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const ALL_SECTORS = ["المدارس", "الوحدات الصحية", "محطات الصرف", "محطات المياه"];

/* ── helper: create circle GeoJSON polygon ── */
function createCircleGeoJSON(lng: number, lat: number, radiusKm: number, steps = 64) {
  return turfCircle(turfPoint([lng, lat]), radiusKm, { steps, units: "kilometers" });
}

/* ── Static layer definitions (OUTSIDE component — created once) ── */
const clusterLayer: any = {
  id: "clusters",
  type: "circle",
  source: "projects",
  filter: ["has", "point_count"],
  paint: {
    "circle-color": ["step", ["get", "point_count"], "rgba(47,160,132,0.85)", 10, "rgba(31,111,95,0.9)", 30, "rgba(4,120,87,0.95)"],
    "circle-radius": ["step", ["get", "point_count"], 18, 10, 24, 30, 32],
    "circle-stroke-width": 2,
    "circle-stroke-color": "rgba(111,207,151,0.6)",
    "circle-opacity": 0.9,
    "circle-blur": 0.15,
  },
};

const clusterCountLayer: any = {
  id: "cluster-count",
  type: "symbol",
  source: "projects",
  filter: ["has", "point_count"],
  layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 },
  paint: { "text-color": "#ffffff" },
};

const projectCirclesLayer: any = {
  id: "project-circles",
  type: "circle",
  source: "projects",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 3, 14, 6, 18, 10],
    "circle-color": ["get", "color"],
    "circle-stroke-width": 1.5,
    "circle-stroke-color": "rgba(255,255,255,0.4)",
    "circle-opacity": 0.85,
    "circle-blur": 0.05,
  },
};

const heatmapLayer: any = {
  id: "projects-heat",
  type: "heatmap",
  source: "projects",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "heatmap-weight": 1,
    "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 8, 1, 15, 3],
    "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 8, 15, 15, 30],
    "heatmap-color": [
      "interpolate", ["linear"], ["heatmap-density"],
      0, "rgba(0,0,0,0)",
      0.2, "rgba(16,185,129,0.3)",
      0.4, "rgba(47,160,132,0.5)",
      0.6, "rgba(31,111,95,0.6)",
      0.8, "rgba(249,115,22,0.7)",
      1, "rgba(239,68,68,0.85)",
    ],
    "heatmap-opacity": 0.7,
  },
};

const coverageFillLayer: any = {
  id: "coverage-fill", type: "fill", source: "coverage",
  paint: { "fill-color": "#6FCF97", "fill-opacity": 0.12 },
};

const coverageLineLayer: any = {
  id: "coverage-line", type: "line", source: "coverage",
  paint: { "line-color": "#6FCF97", "line-width": 2, "line-dasharray": [3, 2], "line-opacity": 0.6 },
};

export function Map3D() {
  const mapRef = useRef<any>(null);
  const abortRef = useRef<AbortController | null>(null);
  const flyTourRef = useRef<boolean>(false);

  const [existingFacilities, setExistingFacilities] = useState<GeoFeature[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<District>(QENA_DISTRICTS[0]);
  const [activeSectors, setActiveSectors] = useState<string[]>([...ALL_SECTORS]);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [popupProject, setPopupProject] = useState<EnrichedProject | null>(null);
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(-1);

  const [viewState, setViewState] = useState({
    longitude: QENA_DISTRICTS[0].center[0],
    latitude: QENA_DISTRICTS[0].center[1],
    zoom: 13,
    pitch: 50,
    bearing: -10,
  });

  // Filtered GeoJSON — only recalculated when sectors change
  const projectsGeoJSON = useMemo(() => {
    const filtered = allProjects.filter(p => activeSectors.includes(p.sector));
    return toGeoJSON(filtered);
  }, [activeSectors]);

  const districtProjectCount = useMemo(
    () => getProjectsByDistrict(selectedDistrict.nameAr).length,
    [selectedDistrict]
  );

  // Coverage circle — only recalculated when recommendation changes
  const coverageCircle = useMemo(() => {
    if (!recommendation) return null;
    return createCircleGeoJSON(recommendation.lng, recommendation.lat, 3);
  }, [recommendation]);

  /* ── FLY TOUR ── */
  const startFlyTour = useCallback(() => {
    flyTourRef.current = true;
    setIsTourActive(true);
    setTourIndex(0);
  }, []);

  const stopFlyTour = useCallback(() => {
    flyTourRef.current = false;
    setIsTourActive(false);
    setTourIndex(-1);
  }, []);

  useEffect(() => {
    if (!isTourActive || tourIndex < 0) return;
    if (tourIndex >= QENA_DISTRICTS.length) {
      stopFlyTour();
      return;
    }

    const dist = QENA_DISTRICTS[tourIndex];
    const map = mapRef.current?.getMap();
    if (!map) return;

    map.flyTo({
      center: dist.center,
      zoom: 14,
      pitch: 60,
      bearing: -30 + tourIndex * 40,
      duration: 4000,
      essential: true,
      curve: 1.5,
      speed: 0.6,
    });

    const timer = setTimeout(() => {
      setTourIndex(i => i + 1);
    }, 5000);

    return () => clearTimeout(timer);
  }, [tourIndex, isTourActive]);

  /* ── District change — cinematic two-phase ── */
  useEffect(() => {
    if (mapRef.current && !isTourActive) {
      const map = mapRef.current.getMap();
      map.easeTo({
        center: map.getCenter(),
        zoom: 10,
        pitch: 0,
        bearing: map.getBearing() + 60,
        duration: 1200,
        easing: (t: number) => t * (2 - t),
      });
      setTimeout(() => {
        map.flyTo({
          center: selectedDistrict.center,
          zoom: 13.5,
          pitch: 55,
          bearing: -15,
          duration: 2500,
          essential: true,
          curve: 1.5,
          speed: 0.8,
        });
      }, 1300);
      setRecommendation(null);
      setExistingFacilities([]);
    }
  }, [selectedDistrict]);

  const handleMapClick = useCallback((e: any) => {
    const features = e.features;
    if (features && features.length > 0) {
      const f = features[0];
      if (f.layer?.id === "project-circles") {
        const proj = allProjects.find(p => p.id === f.properties.id);
        if (proj) setPopupProject(proj);
      }
    }
  }, []);

  const toggleSector = useCallback((s: string) => {
    setActiveSectors(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    );
  }, []);

  const handleRecommend = async (type: AmenityType) => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    const map = mapRef.current?.getMap();
    const result = await analyzeAreaForNewFacility(type, selectedDistrict, abortRef.current.signal);

    setExistingFacilities(result.existing);
    setRecommendation(result.recommendation);

    if (result.recommendation && map) {
      const rec = result.recommendation;
      map.easeTo({
        center: [rec.lng, rec.lat],
        zoom: 12,
        pitch: 20,
        bearing: map.getBearing() - 40,
        duration: 1500,
        easing: (t: number) => t * (2 - t),
      });
      setTimeout(() => {
        map.flyTo({
          center: [rec.lng, rec.lat],
          zoom: 16,
          pitch: 70,
          bearing: Math.random() * 50 - 25,
          duration: 3000,
          essential: true,
          curve: 1.8,
          speed: 0.6,
        });
      }, 1600);
    }
  };

  return (
    <section id="map" className="relative app-section overflow-hidden bg-[#EEEEEE] dark:bg-zinc-950 pt-20">
      <div className="app-container mb-8 relative z-20 pointer-events-none">
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "50px" }} className="text-center">
          <span className="inline-block px-4 py-1.5 rounded-full bg-gradient-to-r from-[#1F6F5F] to-[#2FA084] text-white text-xs shadow-lg mb-4" style={{ fontWeight: 800 }}>
            GeoAI Engine · {allProjects.length} مشروع حقيقي
          </span>
          <h2 className="text-4xl md:text-5xl text-[#1F6F5F] dark:text-white" style={{ fontWeight: 900 }}>
            اكتشف أين نبني غداً
          </h2>
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400 max-w-lg mx-auto">
            تحليل مكاني متعدد العوامل يدمج بيانات حياة كريمة الحقيقية مع OpenStreetMap ونماذج Groq الفائقة
          </p>
        </motion.div>
      </div>

      <div className="app-container relative">
        <div className="relative h-[650px] md:h-[750px] rounded-[2.5rem] overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.4)] border border-white/10">
          <Map
            ref={mapRef}
            {...viewState}
            onMove={evt => setViewState(evt.viewState)}
            onClick={handleMapClick}
            interactiveLayerIds={["project-circles"]}
            mapboxAccessToken={MAPBOX_TOKEN}
            mapStyle="mapbox://styles/mapbox/satellite-streets-v12"
            terrain={{ source: "mapbox-dem", exaggeration: 0.8 }}
            attributionControl={false}
          >
            <Source id="mapbox-dem" type="raster-dem" url="mapbox://mapbox.mapbox-terrain-dem-v1" tileSize={512} maxzoom={14} />

            <Layer id="sky" type="sky" paint={{
              "sky-type": "atmosphere",
              "sky-atmosphere-sun": [0.0, 90.0],
              "sky-atmosphere-sun-intensity": 15,
            }} />

            {/* All projects with clustering */}
            <Source id="projects" type="geojson" data={projectsGeoJSON}
              cluster={true} clusterMaxZoom={14} clusterRadius={50}>
              {showHeatmap && <Layer {...heatmapLayer} />}
              <Layer {...clusterLayer} />
              <Layer {...clusterCountLayer} />
              <Layer {...projectCirclesLayer} />
            </Source>

            {/* Service coverage circle */}
            {coverageCircle && (
              <Source id="coverage" type="geojson" data={coverageCircle}>
                <Layer {...coverageFillLayer} />
                <Layer {...coverageLineLayer} />
              </Source>
            )}

            <FullscreenControl position="bottom-right" />
            <NavigationControl position="bottom-right" />

            {/* OSM existing facilities */}
            {existingFacilities.filter(f => f.source === "osm").map(f => (
              <Marker key={f.id} longitude={f.lon} latitude={f.lat}>
                <div className="w-3 h-3 rounded-full bg-red-400 border-2 border-white shadow-[0_0_8px_rgba(239,68,68,0.6)]"
                  title={f.tags.name || "OSM"} />
              </Marker>
            ))}

            {/* AI recommendation marker */}
            {recommendation && (
              <Marker longitude={recommendation.lng} latitude={recommendation.lat} anchor="bottom">
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 20, delay: 2 }}
                  className="relative cursor-pointer"
                >
                  <div className="absolute inset-0 bg-[#6FCF97] rounded-full blur-xl opacity-60 animate-pulse" />
                  <div className="relative w-12 h-12 bg-gradient-to-br from-[#1F6F5F] to-[#6FCF97] rounded-full flex items-center justify-center border-4 border-white shadow-2xl">
                    <Locate className="w-6 h-6 text-white animate-[spin_4s_linear_infinite]" />
                  </div>
                  <div className="w-1 h-10 bg-gradient-to-b from-white to-transparent mx-auto mt-1 opacity-40" />
                </motion.div>
              </Marker>
            )}

            {/* Popup */}
            {popupProject && (
              <Popup
                longitude={popupProject.lng}
                latitude={popupProject.lat}
                onClose={() => setPopupProject(null)}
                closeOnClick={false}
                anchor="bottom"
                className="!rounded-xl"
              >
                <div className="p-2 min-w-[200px]" dir="rtl">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full" style={{ background: SECTOR_COLORS[popupProject.sector] }} />
                    <span className="text-xs text-zinc-500">{popupProject.sector}</span>
                  </div>
                  <div className="text-sm text-zinc-800" style={{ fontWeight: 800 }}>{popupProject.name}</div>
                  <div className="text-xs text-zinc-500 mt-1">{popupProject.center} · {popupProject.projectType}</div>
                </div>
              </Popup>
            )}
          </Map>

          {/* Overlays */}
          <MapFilters
            sectors={ALL_SECTORS}
            activeSectors={activeSectors}
            toggleSector={toggleSector}
            showHeatmap={showHeatmap}
            toggleHeatmap={() => setShowHeatmap(!showHeatmap)}
            projectCount={projectsGeoJSON.features.length}
            totalCount={allProjects.length}
          />

          <AIControlPanel
            onRecommend={handleRecommend}
            districts={QENA_DISTRICTS}
            selectedDistrict={selectedDistrict}
            setSelectedDistrict={setSelectedDistrict}
            districtProjectCount={districtProjectCount}
          />

          <AnimatePresence>
            {recommendation && (
              <RecommendationCard
                recommendation={recommendation}
                onClose={() => setRecommendation(null)}
              />
            )}
          </AnimatePresence>

          {/* Fly Tour button */}
          <button
            onClick={isTourActive ? stopFlyTour : startFlyTour}
            className={`absolute bottom-3 right-20 z-10 flex items-center gap-2 px-3 py-2 rounded-xl backdrop-blur-md border text-[11px] text-white transition-all hover:scale-105 ${
              isTourActive
                ? "bg-red-500/60 border-red-400/40"
                : "bg-black/50 border-white/10 hover:bg-black/70"
            }`}
            style={{ fontWeight: 700 }}
          >
            {isTourActive ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>إيقاف الجولة</span>
                <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px]">
                  {tourIndex + 1}/{QENA_DISTRICTS.length}
                </span>
              </>
            ) : (
              <>
                <Compass className="w-3.5 h-3.5" />
                <span>جولة افتراضية</span>
              </>
            )}
          </button>

          {/* Tour district label */}
          <AnimatePresence>
            {isTourActive && tourIndex >= 0 && tourIndex < QENA_DISTRICTS.length && (
              <motion.div
                key={tourIndex}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute top-6 left-1/2 -translate-x-1/2 z-10 px-6 py-3 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/15 text-white text-center"
              >
                <div className="text-lg" style={{ fontWeight: 900 }}>{QENA_DISTRICTS[tourIndex].nameAr}</div>
                <div className="text-[11px] text-zinc-400">
                  {getProjectsByDistrict(QENA_DISTRICTS[tourIndex].nameAr).length} مشروع
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 px-3 py-2 rounded-xl bg-black/50 backdrop-blur-md border border-white/10 text-white text-[10px] flex items-center gap-3 z-[5]">
            {ALL_SECTORS.map(s => (
              <div key={s} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: SECTOR_COLORS[s], boxShadow: `0 0 4px ${SECTOR_COLORS[s]}` }} />
                <span>{s.replace('محطات ', '').replace('الوحدات ', '')}</span>
              </div>
            ))}
            <span className="w-px h-3 bg-white/20" />
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#6FCF97] shadow-[0_0_4px_#6FCF97]" />
              <span style={{ fontWeight: 700 }}>AI</span>
            </div>
            {recommendation && (
              <>
                <span className="w-px h-3 bg-white/20" />
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded border border-dashed border-[#6FCF97]/60" style={{ background: "rgba(111,207,151,0.15)" }} />
                  <span>نطاق 3 كم</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
