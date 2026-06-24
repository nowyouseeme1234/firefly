"use client";

import { useState } from "react";
import { useGameStore } from "@/store/useGameStore";

export default function MissionDetailPanel() {
  const selectedMissionId = useGameStore((s) => s.selectedMissionId);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const setActiveMission = useGameStore((s) => s.setActiveMission);
  const selectMissionForDetail = useGameStore((s) => s.selectMissionForDetail);
  const getEffectiveMissionById = useGameStore((s) => s.getEffectiveMissionById);
  const drafts = useGameStore((s) => s.drafts);
  const [revealedObjectiveIds, setRevealedObjectiveIds] = useState<Set<string>>(
    new Set()
  );

  const toggleReveal = (objectiveId: string) => {
    setRevealedObjectiveIds((prev) => {
      const next = new Set(prev);
      if (next.has(objectiveId)) {
        next.delete(objectiveId);
      } else {
        next.add(objectiveId);
      }
      return next;
    });
  };

  if (!selectedMissionId) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-lg border border-zinc-800 bg-[#0a0e0e] p-6 text-center">
        <p className="text-sm text-zinc-500">
          Tap a plot in your farm to view its mission.
        </p>
      </div>
    );
  }

  const mission = getEffectiveMissionById(selectedMissionId);
  if (!mission) return null;

  const isDraft = drafts.some((d) => d.mission.id === mission.id);
  const isComplete = completedMissionIds.has(mission.id);
  const isActive = activeMissionId === mission.id;
  const completedObjectives = mission.objectives.filter(
    (o) => o.isComplete
  ).length;

  return (
    <div className="flex h-full flex-col overflow-y-auto rounded-lg border border-cyan-900/40 bg-[#0a0e0e] p-5">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-500">
              {mission.codename}
            </p>
            {isDraft && (
              <span className="rounded border border-purple-500/40 bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-purple-300">
                Draft preview
              </span>
            )}
          </div>
          <h2 className="mt-1 text-lg font-bold text-zinc-100">
            {mission.title}
          </h2>
        </div>
        <button
          onClick={() => selectMissionForDetail(null)}
          className="rounded-md p-1 text-zinc-500 transition-colors hover:text-zinc-300"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-zinc-400">
        {mission.briefing}
      </p>

      <div className="mt-4 rounded-md border border-zinc-800 bg-[#0c1010] p-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Objectives ({completedObjectives}/{mission.objectives.length})
        </p>
        <ul className="mt-2 space-y-3">
          {mission.objectives.map((obj) => {
            const commandName = obj.exampleCommand.split(" ")[0];
            const isRevealed = revealedObjectiveIds.has(obj.id);

            return (
              <li key={obj.id} className="flex items-start gap-2 text-sm">
                <span
                  className={
                    obj.isComplete
                      ? "mt-0.5 text-green-400"
                      : "mt-0.5 text-zinc-600"
                  }
                >
                  {obj.isComplete ? "✓" : "○"}
                </span>
                <div className="flex-1">
                  <span
                    className={
                      obj.isComplete
                        ? "text-zinc-500 line-through"
                        : "text-zinc-300"
                    }
                  >
                    {obj.description}
                  </span>
                  <div className="mt-1">
                    <button
                      onClick={() => toggleReveal(obj.id)}
                      className={`rounded border px-1.5 py-0.5 font-mono text-xs transition-colors ${
                        obj.isComplete
                          ? "border-zinc-800 bg-zinc-900/40 text-zinc-600"
                          : "border-cyan-900/50 bg-cyan-500/5 text-cyan-300 hover:bg-cyan-500/10"
                      }`}
                    >
                      {isRevealed ? obj.exampleCommand : commandName}
                      {!isRevealed && (
                        <span className="ml-1.5 text-zinc-500">
                          (tap to reveal)
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
        <span>Reward</span>
        <span className="font-mono text-cyan-400">+{mission.xpReward} XP</span>
      </div>

      {!isComplete && !isActive && (
        <button
          onClick={() => setActiveMission(mission.id)}
          className="mt-4 rounded-md border border-cyan-500/50 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
        >
          Set as active mission
        </button>
      )}

      {isActive && !isComplete && (
        <div className="mt-4 rounded-md border border-yellow-500/30 bg-yellow-500/5 px-3 py-2 text-center text-xs font-semibold text-yellow-400">
          Active mission — use the command deck to proceed
        </div>
      )}

      {isComplete && (
        <div className="mt-4 rounded-md border border-green-500/30 bg-green-500/5 px-3 py-2 text-center text-xs font-semibold text-green-400">
          Mission complete — plot fully grown 🌳
        </div>
      )}
    </div>
  );
}
