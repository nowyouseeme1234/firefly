"use client";

import { useGameStore } from "@/store/useGameStore";
import { levelFromXp, xpProgressInLevel } from "@/lib/progression";

export default function XpBar() {
  const xp = useGameStore((s) => s.xp);
  const streakDays = useGameStore((s) => s.streakDays);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);

  const level = levelFromXp(xp);
  const { current, needed, percent } = xpProgressInLevel(xp);

  return (
    <div className="flex items-center gap-4 rounded-lg border border-zinc-800 bg-[#0a0e0e] px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-500/40 bg-cyan-500/10 text-sm font-bold text-cyan-300">
          {level}
        </div>
        <div className="hidden text-xs text-zinc-500 sm:block">Level</div>
      </div>

      <div className="flex-1">
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>{current} / {needed} XP</span>
          <span>{completedMissionIds.size} missions complete</span>
        </div>
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 rounded-md border border-orange-500/30 bg-orange-500/10 px-2.5 py-1.5 text-xs font-semibold text-orange-300">
        <span>🔥</span>
        <span>{streakDays}</span>
      </div>
    </div>
  );
}
