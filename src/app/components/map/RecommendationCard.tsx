import { motion } from "motion/react";
import { Activity, X } from "lucide-react";
import type { Recommendation } from "../../services/geoService";
import { SECTOR_COLORS } from "../../services/masterDataService";
import { useState } from "react";

interface Props {
  recommendation: Recommendation;
  onClose: () => void;
}

export function RecommendationCard({ recommendation: rec, onClose }: Props) {
  const gap = rec.gapAnalysis;
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      transition={{ duration: 0.5, delay: 2 }}
      className="absolute bottom-14 md:bottom-4 left-3 md:left-4 right-3 md:right-auto w-auto md:w-[360px] z-10"
    >
      <div className="rounded-2xl bg-black/70 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden text-white">
        {/* Score bar */}
        <div className="h-1 bg-white/10">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${rec.score}%` }}
            transition={{ duration: 1.5, delay: 2.5 }}
            className="h-full bg-gradient-to-l from-[#6FCF97] to-[#1F6F5F] rounded-full"
          />
        </div>

        <div className="p-4">
          {/* Header row */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5 px-2.5 py-1 rounded-full bg-[#6FCF97]/20 text-[#6FCF97] text-[11px]" style={{ fontWeight: 800 }}>
                <Activity className="w-3.5 h-3.5" />
                {rec.score}%
              </div>
              {gap && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-zinc-300" style={{ fontWeight: 600 }}>
                  فجوة: {gap.gapScore.toFixed(0)}
                </span>
              )}
            </div>
            <button onClick={onClose} className="w-6 h-6 rounded-full bg-white/10 grid place-items-center hover:bg-white/20 transition">
              <X className="w-3 h-3" />
            </button>
          </div>

          <h4 className="text-sm mb-1.5" style={{ fontWeight: 800 }}>توصية GeoAI</h4>

          {/* Reasoning — collapsible */}
          <p className={`text-[12px] text-zinc-300 leading-relaxed mb-3 ${expanded ? "" : "line-clamp-3"}`} style={{ fontWeight: 400 }}>
            {rec.reasoning}
          </p>
          {rec.reasoning.length > 150 && (
            <button onClick={() => setExpanded(!expanded)} className="text-[11px] text-[#6FCF97] mb-3 hover:underline" style={{ fontWeight: 700 }}>
              {expanded ? "عرض أقل" : "عرض المزيد..."}
            </button>
          )}

          {/* Gap stats — inline */}
          {gap && (
            <div className="flex gap-2 mb-3">
              {[
                { label: "أقرب مرفق", value: `${gap.distanceToNearest.toFixed(1)} كم` },
                { label: "مرافق قريبة", value: `${gap.nearbyProjectCount}` },
                { label: "كثافة", value: `${gap.populationDensityFactor.toFixed(0)}%` },
              ].map(s => (
                <div key={s.label} className="flex-1 py-1.5 rounded-lg bg-white/5 text-center">
                  <div className="text-xs" style={{ fontWeight: 800 }}>{s.value}</div>
                  <div className="text-[9px] text-zinc-400">{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Nearby projects — compact */}
          {rec.nearbyProjects.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {rec.nearbyProjects.slice(0, 3).map(p => (
                <span key={p.id} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-zinc-300">
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: SECTOR_COLORS[p.sector] || "#888" }} />
                  <span className="truncate max-w-[120px]">{p.name.split(" ").slice(0, 3).join(" ")}</span>
                </span>
              ))}
              {rec.nearbyProjects.length > 3 && (
                <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-zinc-400">
                  +{rec.nearbyProjects.length - 3}
                </span>
              )}
            </div>
          )}

          {/* Coordinates */}
          <div className="text-[10px] text-zinc-500 font-mono">
            {rec.lat.toFixed(4)}, {rec.lng.toFixed(4)}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
