import { motion, AnimatePresence } from "motion/react";
import { Filter, X, Layers, MapPin } from "lucide-react";
import { useState } from "react";
import { SECTOR_COLORS } from "../../services/masterDataService";

interface MapFiltersProps {
  sectors: string[];
  activeSectors: string[];
  toggleSector: (s: string) => void;
  showHeatmap: boolean;
  toggleHeatmap: () => void;
  projectCount: number;
  totalCount: number;
}

export function MapFilters({
  sectors, activeSectors, toggleSector,
  showHeatmap, toggleHeatmap,
  projectCount, totalCount
}: MapFiltersProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute top-4 left-4 z-10">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl border border-black/10 dark:border-white/10 shadow-xl text-sm hover:scale-105 transition"
      >
        <Filter className="w-4 h-4 text-[#2FA084]" />
        <span className="text-zinc-800 dark:text-white" style={{ fontWeight: 700 }}>
          الفلاتر
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#2FA084]/20 text-[#2FA084] text-xs" style={{ fontWeight: 800 }}>
          {projectCount}/{totalCount}
        </span>
        {open ? <X className="w-3.5 h-3.5" /> : null}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="mt-2 p-4 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-black/10 dark:border-white/10 shadow-2xl w-64"
          >
            <div className="text-xs text-zinc-500 mb-2" style={{ fontWeight: 700 }}>القطاعات:</div>
            <div className="flex flex-wrap gap-2 mb-4">
              {sectors.map(s => {
                const active = activeSectors.includes(s);
                const color = SECTOR_COLORS[s] || "#6b7280";
                return (
                  <button
                    key={s}
                    onClick={() => toggleSector(s)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition ${
                      active
                        ? "border-current shadow-md"
                        : "border-transparent bg-black/5 dark:bg-white/5 opacity-50"
                    }`}
                    style={{ color, fontWeight: active ? 800 : 500 }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: color, opacity: active ? 1 : 0.3 }} />
                    {s}
                  </button>
                );
              })}
            </div>

            <div className="h-px bg-black/5 dark:bg-white/5 mb-3" />

            <button
              onClick={toggleHeatmap}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition ${
                showHeatmap
                  ? "bg-[#2FA084]/15 text-[#2FA084] border border-[#2FA084]/30"
                  : "bg-black/5 dark:bg-white/5 text-zinc-600 dark:text-zinc-400"
              }`}
              style={{ fontWeight: 700 }}
            >
              <Layers className="w-4 h-4" />
              خريطة حرارية
              <span className={`mr-auto px-1.5 py-0.5 rounded text-[10px] ${showHeatmap ? "bg-[#2FA084]/20" : "bg-black/5 dark:bg-white/5"}`}>
                {showHeatmap ? "مفعّلة" : "معطّلة"}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
