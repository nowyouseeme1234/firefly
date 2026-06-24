"use client";

import type { MissionObjectiveCheck } from "@/types/game";

interface ObjectiveEditorProps {
  objectives: MissionObjectiveCheck[];
  onChange: (objectives: MissionObjectiveCheck[]) => void;
}

let objectiveIdCounter = 0;
const makeObjectiveId = (missionIdHint: string) =>
  `${missionIdHint || "objective"}-${Date.now()}-${objectiveIdCounter++}`;

export default function ObjectiveEditor({
  objectives,
  onChange,
}: ObjectiveEditorProps) {
  const updateObjective = (
    index: number,
    patch: Partial<MissionObjectiveCheck>
  ) => {
    const next = objectives.map((obj, i) =>
      i === index ? { ...obj, ...patch } : obj
    );
    onChange(next);
  };

  const addObjective = () => {
    onChange([
      ...objectives,
      {
        id: makeObjectiveId("new-objective"),
        description: "",
        command: "",
        exampleCommand: "",
        isComplete: false,
      },
    ]);
  };

  const removeObjective = (index: number) => {
    onChange(objectives.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      {objectives.map((obj, index) => (
        <div
          key={obj.id}
          className="rounded-md border border-zinc-800 bg-[#0c1010] p-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Objective {index + 1}
            </p>
            <button
              onClick={() => removeObjective(index)}
              className="text-xs text-red-400/70 transition-colors hover:text-red-400"
            >
              Remove
            </button>
          </div>

          <div className="mt-2 space-y-2">
            <div>
              <label className="text-xs text-zinc-500">Description</label>
              <input
                type="text"
                value={obj.description}
                onChange={(e) =>
                  updateObjective(index, { description: e.target.value })
                }
                placeholder="What should the player do, in plain English?"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-zinc-500">Command</label>
                <input
                  type="text"
                  value={obj.command}
                  onChange={(e) =>
                    updateObjective(index, { command: e.target.value })
                  }
                  placeholder="e.g. grep"
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500">
                  Required arg (optional)
                </label>
                <input
                  type="text"
                  value={obj.requiredArg ?? ""}
                  onChange={(e) =>
                    updateObjective(index, {
                      requiredArg: e.target.value || undefined,
                    })
                  }
                  placeholder="e.g. AUTH_FAIL"
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-500">
                Second required arg (optional, for two-arg commands like chmod)
              </label>
              <input
                type="text"
                value={obj.requiredArg2 ?? ""}
                onChange={(e) =>
                  updateObjective(index, {
                    requiredArg2: e.target.value || undefined,
                  })
                }
                placeholder="e.g. vault.key"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-500">
                Example command (shown to the player, full syntax)
              </label>
              <input
                type="text"
                value={obj.exampleCommand}
                onChange={(e) =>
                  updateObjective(index, { exampleCommand: e.target.value })
                }
                placeholder="e.g. grep AUTH_FAIL /logs/system.log"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 font-mono text-sm text-cyan-300 outline-none focus:border-cyan-500/60"
              />
            </div>
          </div>
        </div>
      ))}

      <button
        onClick={addObjective}
        className="w-full rounded-md border border-dashed border-zinc-700 px-3 py-2 text-sm text-zinc-400 transition-colors hover:border-cyan-500/40 hover:text-cyan-400"
      >
        + Add objective
      </button>
    </div>
  );
}
