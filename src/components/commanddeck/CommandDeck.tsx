"use client";

import { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import type { CommandSpec } from "@/types/game";

const ICONS: Record<CommandSpec["icon"], string> = {
  scan: "◎",
  move: "➤",
  read: "▤",
  clear: "⟲",
  help: "?",
  search: "⌕",
  lock: "🔒",
  find: "⌖",
  count: "#",
};

const stripAnsi = (line: string) => line.replace(/\x1b\[[0-9;]*m/g, "");

export default function CommandDeck() {
  const executeCommand = useGameStore((s) => s.executeCommand);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const terminalLog = useGameStore((s) => s.terminalLog);
  const getEffectiveCommandSpecs = useGameStore((s) => s.getEffectiveCommandSpecs);
  const [openCommandId, setOpenCommandId] = useState<string | null>(null);
  const [argValues, setArgValues] = useState<Record<string, string>>({});
  const [isObjectiveCommandRevealed, setIsObjectiveCommandRevealed] =
    useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  const COMMAND_SPECS = getEffectiveCommandSpecs();
  const getEffectiveMissionById = useGameStore((s) => s.getEffectiveMissionById);
  const mission = activeMissionId ? getEffectiveMissionById(activeMissionId) : undefined;
  const nextObjective = mission?.objectives.find((o) => !o.isComplete);

  // reset the reveal state whenever the objective itself changes, so the
  // answer doesn't stay exposed for the NEXT task automatically
  useEffect(() => {
    setIsObjectiveCommandRevealed(false);
  }, [nextObjective?.id]);

  // surface only commands relevant to the active mission, plus always-
  // available basics and any live draft commands (so you can test a new
  // command standalone before building a whole mission around it)
  const draftCommands = useGameStore((s) => s.draftCommands);
  const liveDraftCommandIds = draftCommands
    .filter((d) => d.isLiveForPreview)
    .map((d) => d.spec.id);
  const availableCommandIds = new Set<string>([
    "pwd",
    "clear",
    "help",
    ...(mission?.commandsTaught ?? []),
    ...liveDraftCommandIds,
  ]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [terminalLog]);

  const handleRun = (spec: CommandSpec) => {
    const argString = spec.args
      .map((arg) => argValues[arg.id]?.trim())
      .filter(Boolean)
      .join(" ");
    const fullCommand = argString ? `${spec.id} ${argString}` : spec.id;

    executeCommand(fullCommand);
    setOpenCommandId(null);
    setArgValues({});
  };

  return (
    <div className="flex h-full flex-col rounded-lg border border-cyan-900/40 bg-[#0a0e0e]">
      <div className="border-b border-cyan-900/40 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-500">
          Command Deck
        </p>
      </div>

      {nextObjective && (
        <div className="mx-3 mt-3 rounded-md border border-yellow-500/30 bg-yellow-500/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-yellow-400">
            Next objective
          </p>
          <p className="mt-1 text-sm text-zinc-300">
            {nextObjective.description}
          </p>
          <button
            onClick={() => setIsObjectiveCommandRevealed((prev) => !prev)}
            className="mt-2 inline-block rounded border border-yellow-500/30 bg-yellow-500/10 px-2 py-1 font-mono text-xs text-yellow-300 transition-colors hover:bg-yellow-500/20"
          >
            {isObjectiveCommandRevealed
              ? nextObjective.exampleCommand
              : nextObjective.exampleCommand.split(" ")[0]}
            {!isObjectiveCommandRevealed && (
              <span className="ml-1.5 text-yellow-400/60">
                (tap to reveal)
              </span>
            )}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
        {Object.values(COMMAND_SPECS)
          .filter((spec) => availableCommandIds.has(spec.id))
          .map((spec) => (
            <button
              key={spec.id}
              onClick={() =>
                spec.args.length > 0
                  ? setOpenCommandId(spec.id)
                  : handleRun(spec)
              }
              className="group flex flex-col items-start gap-1 rounded-md border border-zinc-800 bg-[#0c1010] p-3 text-left transition-colors hover:border-cyan-500/40 hover:bg-cyan-500/5"
            >
              <span className="text-lg text-cyan-400">
                {ICONS[spec.icon]}
              </span>
              <span className="text-sm font-semibold text-zinc-200">
                {spec.verb}
              </span>
              <span className="font-mono text-[11px] text-zinc-500">
                {spec.syntax}
              </span>
            </button>
          ))}
      </div>

      {/* inline argument form when a command with args is selected */}
      {openCommandId && COMMAND_SPECS[openCommandId] && (
        <div className="mx-3 mb-3 rounded-md border border-cyan-500/30 bg-cyan-500/5 p-3">
          <p className="text-sm font-semibold text-cyan-300">
            {COMMAND_SPECS[openCommandId].verb}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {COMMAND_SPECS[openCommandId].flavor}
          </p>
          <div className="mt-3 space-y-2">
            {COMMAND_SPECS[openCommandId].args.map((arg) => (
              <div key={arg.id}>
                <label className="text-xs text-zinc-500">{arg.label}</label>
                {arg.options ? (
                  <select
                    value={argValues[arg.id] ?? ""}
                    onChange={(e) =>
                      setArgValues((prev) => ({
                        ...prev,
                        [arg.id]: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                  >
                    <option value="" disabled>
                      {arg.placeholder}
                    </option>
                    {arg.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder={arg.placeholder}
                    value={argValues[arg.id] ?? ""}
                    onChange={(e) =>
                      setArgValues((prev) => ({
                        ...prev,
                        [arg.id]: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                  />
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              onClick={() => {
                setOpenCommandId(null);
                setArgValues({});
              }}
              className="rounded-md px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300"
            >
              Cancel
            </button>
            <button
              onClick={() => handleRun(COMMAND_SPECS[openCommandId])}
              className="rounded-md border border-cyan-500/50 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              Run
            </button>
          </div>
        </div>
      )}

      {/* shared terminal log — same history shown in Advanced Mode */}
      <div className="m-3 flex-1 overflow-y-auto rounded-md border border-zinc-800 bg-[#050807] p-3 font-mono text-xs">
        {terminalLog.length === 0 ? (
          <p className="text-zinc-600">// command output appears here</p>
        ) : (
          terminalLog.map((entry) => (
            <div key={entry.id} className="mb-2">
              <p className="text-emerald-400">
                <span className="text-zinc-500">
                  root@firefly:{entry.cwdAtPrompt}${" "}
                </span>
                {entry.command}
              </p>
              {entry.output.map((line, idx) => (
                <p
                  key={idx}
                  className="whitespace-pre-wrap break-all text-emerald-300"
                >
                  {stripAnsi(line)}
                </p>
              ))}
            </div>
          ))
        )}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}
