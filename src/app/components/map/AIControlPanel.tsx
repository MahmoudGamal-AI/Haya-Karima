import { motion, AnimatePresence } from "motion/react";
import { useState } from "react";
import {
  Sparkles, MapPin, ChevronDown, ChevronUp, HeartPulse,
  GraduationCap, Activity, Locate, Droplets, Waves, Wrench
} from "lucide-react";
import type { AmenityType, District } from "../../services/geoService";

const AMENITY_BUTTONS: { type: AmenityType; label: string; icon: any; clr: string }[] = [
  { type: "hospital", label: "مستشفى / مركز صحي", icon: HeartPulse, clr: "#2FA084" },
  { type: "school", label: "مدرسة جديدة", icon: GraduationCap, clr: "#1F6F5F" },
  { type: "sewage_station", label: "محطة صرف صحي", icon: Droplets, clr: "#f59e0b" },
  { type: "water_station", label: "محطة مياه", icon: Waves, clr: "#3b82f6" },
  { type: "post_office", label: "مكتب بريد / مجمع خدمات", icon: Activity, clr: "#F2994A" },
  { type: "youth_center", label: "مركز شباب / ملعب", icon: Locate, clr: "#2D9CDB" },
  { type: "fire_station", label: "وحدة إطفاء حريق", icon: Sparkles, clr: "#EB5757" },
  { type: "infrastructure", label: "بنية تحتية شاملة", icon: Wrench, clr: "#8b5cf6" },
];

interface Props {
  onRecommend: (type: AmenityType) => void;
  districts: District[];
  selectedDistrict: District;
  setSelectedDistrict: (d: District) => void;
  districtProjectCount: number;
}

export function AIControlPanel({ onRecommend, districts, selectedDistrict, setSelectedDistrict, districtProjectCount }: Props) {
  const [loadingType, setLoadingType] = useState<AmenityType | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const handleRecommend = async (type: AmenityType) => {
    setLoadingType(type);
    await onRecommend(type);
    setLoadingType(null);
    setMobileExpanded(false);
  };

  return (
    <>
      {/* Desktop panel */}
      <div className="absolute top-4 right-4 w-[330px] z-10 flex-col gap-3 hidden md:flex">
        <div className="rounded-3xl bg-white/95 dark:bg-zinc-950/90 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.3)] p-5 relative overflow-visible">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#2FA084]/20 rounded-full blur-3xl -z-10" />

          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1F6F5F] to-[#6FCF97] grid place-items-center text-white shadow-lg">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[#1F6F5F] dark:text-white text-sm" style={{ fontWeight: 900 }}>محرك GeoAI</h3>
              <p className="text-[10px] text-zinc-500" style={{ fontWeight: 700 }}>Groq AI · بيانات حياة كريمة الحقيقية</p>
            </div>
          </div>

          <div className="space-y-3">
            {/* District Selector */}
            <div className="relative">
              <div className="text-xs text-zinc-500 mb-1.5" style={{ fontWeight: 700 }}>المركز المستهدف:</div>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full px-3 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between text-sm text-[#1F6F5F] dark:text-white"
                style={{ fontWeight: 800 }}
              >
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#2FA084]" />
                  {selectedDistrict.nameAr}
                  <span className="text-[10px] text-zinc-400">({districtProjectCount} مشروع)</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {isDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 rounded-xl shadow-xl overflow-hidden z-20 max-h-48 overflow-y-auto"
                  >
                    {districts.map(d => (
                      <button
                        key={d.id}
                        onClick={() => { setSelectedDistrict(d); setIsDropdownOpen(false); }}
                        className="w-full text-right px-3 py-2.5 text-sm hover:bg-black/5 dark:hover:bg-white/5 transition border-b border-black/5 dark:border-white/5 last:border-0 dark:text-white"
                        style={{ fontWeight: d.id === selectedDistrict.id ? 800 : 500 }}
                      >
                        {d.nameAr}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="h-px bg-black/5 dark:bg-white/5" />
            <div className="text-xs text-zinc-500 mb-1" style={{ fontWeight: 700 }}>ماذا تريد أن تبني؟</div>

            <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
              {AMENITY_BUTTONS.map(b => (
                <button
                  key={b.type}
                  onClick={() => handleRecommend(b.type)}
                  disabled={loadingType !== null}
                  className="w-full relative px-3 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-transparent hover:border-current/20 transition flex items-center justify-between text-right group"
                  style={{ color: b.clr }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg grid place-items-center" style={{ background: `${b.clr}20` }}>
                      <b.icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs text-[#1F6F5F] dark:text-white" style={{ fontWeight: 700 }}>{b.label}</span>
                  </div>
                  {loadingType === b.type && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile bottom sheet */}
      <div className="md:hidden absolute bottom-0 left-0 right-0 z-10">
        <div className="rounded-t-3xl bg-white/95 dark:bg-zinc-950/90 backdrop-blur-xl border-t border-x border-white/20 dark:border-white/10 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.3)]">
          <button onClick={() => setMobileExpanded(!mobileExpanded)} className="w-full px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1F6F5F] to-[#6FCF97] grid place-items-center text-white shadow-md">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-right">
                <div className="text-[#1F6F5F] dark:text-white text-sm" style={{ fontWeight: 800 }}>محرك GeoAI</div>
                <div className="text-[10px] text-zinc-500">{selectedDistrict.nameAr} · {districtProjectCount} مشروع</div>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/5 grid place-items-center">
              {mobileExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </div>
          </button>

          <AnimatePresence>
            {mobileExpanded && (
              <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                <div className="px-4 pb-4 space-y-2 max-h-[50vh] overflow-y-auto">
                  <select
                    value={selectedDistrict.id}
                    onChange={e => { const d = districts.find(dd => dd.id === e.target.value); if (d) setSelectedDistrict(d); }}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm text-[#1F6F5F] dark:text-white"
                    style={{ fontWeight: 700 }}
                  >
                    {districts.map(d => <option key={d.id} value={d.id}>{d.nameAr}</option>)}
                  </select>

                  <div className="grid grid-cols-2 gap-1.5">
                    {AMENITY_BUTTONS.map(b => (
                      <button key={b.type} onClick={() => handleRecommend(b.type)} disabled={loadingType !== null}
                        className="px-2 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex items-center gap-1.5 text-[11px] transition" style={{ fontWeight: 700 }}>
                        <b.icon className="w-3.5 h-3.5" style={{ color: b.clr }} />
                        <span className="text-[#1F6F5F] dark:text-white truncate">{b.label.split("/")[0]}</span>
                        {loadingType === b.type && <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
