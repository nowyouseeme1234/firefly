"use client";

import { useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import {
  generateCommandSpecCode,
  generateCommandCaseSkeleton,
} from "@/lib/missionCodeGenerator";
import type { CommandArgSpec, CommandSpec } from "@/types/game";

const ICON_OPTIONS: CommandSpec["icon"][] = [
  "scan",
  "move",
  "read",
  "clear",
  "help",
  "search",
  "lock",
  "find",
  "count",
];

let argIdCounter = 0;
const makeArgId = () => `arg-${Date.now()}-${argIdCounter++}`;

const blankSpec = (): CommandSpec => ({
  id: "",
  verb: "",
  description: "",
  icon: "scan",
  syntax: "",
  args: [],
  flavor: "",
});

export default function CommandEditorTab() {
  const draftCommands = useGameStore((s) => s.draftCommands);
  const upsertDraftCommand = useGameStore((s) => s.upsertDraftCommand);
  const removeDraftCommand = useGameStore((s) => s.removeDraftCommand);
  const setDraftCommandLivePreview = useGameStore(
    (s) => s.setDraftCommandLivePreview
  );

  const [activeDraftCommandId, setActiveDraftCommandId] = useState<
    string | null
  >(null);
  const [formSpec, setFormSpec] = useState<CommandSpec>(blankSpec());
  const [showCode, setShowCode] = useState(false);

  const activeDraftCommand = draftCommands.find(
    (d) => d.draftCommandId === activeDraftCommandId
  );
  const isLive = activeDraftCommand?.isLiveForPreview ?? false;

  const loadDraftCommand = (id: string) => {
    const draft = draftCommands.find((d) => d.draftCommandId === id);
    if (!draft) return;
    setActiveDraftCommandId(id);
    setFormSpec(draft.spec);
    setShowCode(false);
  };

  const startNewDraftCommand = () => {
    setActiveDraftCommandId(null);
    setFormSpec(blankSpec());
    setShowCode(false);
  };

  const handleFieldChange = (patch: Partial<CommandSpec>) => {
    setFormSpec((prev) => ({ ...prev, ...patch }));
  };

  const addArg = () => {
    const newArg: CommandArgSpec = {
      id: makeArgId(),
      label: "",
      placeholder: "",
      required: true,
    };
    handleFieldChange({ args: [...formSpec.args, newArg] });
  };

  const updateArg = (index: number, patch: Partial<CommandArgSpec>) => {
    const next = formSpec.args.map((arg, i) =>
      i === index ? { ...arg, ...patch } : arg
    );
    handleFieldChange({ args: next });
  };

  const removeArg = (index: number) => {
    handleFieldChange({ args: formSpec.args.filter((_, i) => i !== index) });
  };

  const idIsValid = /^[a-z][a-z0-9]*$/.test(formSpec.id);
  const isDuplicateId =
    formSpec.id.length > 0 &&
    draftCommands.some(
      (d) =>
        d.spec.id === formSpec.id && d.draftCommandId !== activeDraftCommandId
    );
  const canSave =
    formSpec.id.length > 0 &&
    idIsValid &&
    !isDuplicateId &&
    formSpec.verb.trim().length > 0 &&
    formSpec.description.trim().length > 0 &&
    formSpec.syntax.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    const id = upsertDraftCommand(formSpec, activeDraftCommandId ?? undefined);
    setActiveDraftCommandId(id);
  };

  const handleDelete = (id: string) => {
    removeDraftCommand(id);
    if (activeDraftCommandId === id) startNewDraftCommand();
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
      <aside className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-3">
        <button
          onClick={startNewDraftCommand}
          className="mb-3 w-full rounded-md border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
        >
          + New command
        </button>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Draft commands ({draftCommands.length})
        </p>
        <div className="space-y-1.5">
          {draftCommands.map((d) => (
            <button
              key={d.draftCommandId}
              onClick={() => loadDraftCommand(d.draftCommandId)}
              className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left text-sm transition-colors ${
                activeDraftCommandId === d.draftCommandId
                  ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                  : "border-zinc-800 bg-[#0c1010] text-zinc-400 hover:border-zinc-700"
              }`}
            >
              <span className="truncate">{d.spec.verb || d.spec.id}</span>
              {d.isLiveForPreview && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green-400" />
              )}
            </button>
          ))}
          {draftCommands.length === 0 && (
            <p className="text-xs text-zinc-600">
              No draft commands yet — start one above.
            </p>
          )}
        </div>
      </aside>

      <div className="space-y-4">
        <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-yellow-300/90">
          A custom command here defines its <em>data</em> — what it&apos;s
          called, what arguments it takes, how it shows up in the Command
          Deck. Its actual <em>behavior</em> (what it does when run) still
          needs a short bit of code added by hand afterward — that&apos;s
          logic, not data, so it can&apos;t be generated from a form. The
          generated code below includes a starter skeleton for that part.
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Command basics
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-500">
                Command id (lowercase letters/numbers, e.g. nmap)
              </label>
              <input
                type="text"
                value={formSpec.id}
                onChange={(e) =>
                  handleFieldChange({ id: e.target.value.toLowerCase() })
                }
                placeholder="e.g. nmap"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 font-mono text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              />
              {formSpec.id.length > 0 && !idIsValid && (
                <p className="mt-1 text-xs text-red-400">
                  Must start with a letter and contain only lowercase
                  letters/numbers, no spaces or symbols.
                </p>
              )}
              {isDuplicateId && (
                <p className="mt-1 text-xs text-red-400">
                  Another draft command already uses this id.
                </p>
              )}
            </div>
            <div>
              <label className="text-xs text-zinc-500">
                Verb (Command Deck button label)
              </label>
              <input
                type="text"
                value={formSpec.verb}
                onChange={(e) => handleFieldChange({ verb: e.target.value })}
                placeholder="e.g. Scan Network"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="text-xs text-zinc-500">Description</label>
            <input
              type="text"
              value={formSpec.description}
              onChange={(e) =>
                handleFieldChange({ description: e.target.value })
              }
              placeholder="One line explaining what it does"
              className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-500">
                Syntax (shown as a hint, not enforced)
              </label>
              <input
                type="text"
                value={formSpec.syntax}
                onChange={(e) => handleFieldChange({ syntax: e.target.value })}
                placeholder="e.g. nmap <ip>"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 font-mono text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500">Icon</label>
              <select
                value={formSpec.icon}
                onChange={(e) =>
                  handleFieldChange({
                    icon: e.target.value as CommandSpec["icon"],
                  })
                }
                className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
              >
                {ICON_OPTIONS.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3">
            <label className="text-xs text-zinc-500">
              Flavor text (shown in the Command Deck card)
            </label>
            <input
              type="text"
              value={formSpec.flavor}
              onChange={(e) => handleFieldChange({ flavor: e.target.value })}
              placeholder="A short flavorful line"
              className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
            />
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Arguments
          </p>
          <div className="space-y-2">
            {formSpec.args.map((arg, index) => (
              <div
                key={arg.id}
                className="rounded-md border border-zinc-800 bg-[#0c1010] p-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs text-zinc-500">Argument {index + 1}</p>
                  <button
                    onClick={() => removeArg(index)}
                    className="text-xs text-red-400/70 hover:text-red-400"
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={arg.label}
                    onChange={(e) =>
                      updateArg(index, { label: e.target.value })
                    }
                    placeholder="Label, e.g. Target IP"
                    className="rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                  />
                  <input
                    type="text"
                    value={arg.placeholder}
                    onChange={(e) =>
                      updateArg(index, { placeholder: e.target.value })
                    }
                    placeholder="Placeholder, e.g. 192.168.1.1"
                    className="rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                  />
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={arg.required}
                    onChange={(e) =>
                      updateArg(index, { required: e.target.checked })
                    }
                    className="accent-cyan-500"
                  />
                  Required
                </label>
              </div>
            ))}
            <button
              onClick={addArg}
              className="w-full rounded-md border border-dashed border-zinc-700 px-3 py-2 text-sm text-zinc-400 transition-colors hover:border-cyan-500/40 hover:text-cyan-400"
            >
              + Add argument
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="rounded-md border border-cyan-500/50 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {activeDraftCommandId ? "Update draft command" : "Save as draft"}
          </button>
          {activeDraftCommandId && (
            <button
              onClick={() => handleDelete(activeDraftCommandId)}
              className="rounded-md border border-red-500/30 px-4 py-2 text-sm text-red-400 transition-colors hover:bg-red-500/10"
            >
              Delete
            </button>
          )}
        </div>

        {activeDraftCommand && (
          <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() =>
                  setDraftCommandLivePreview(
                    activeDraftCommand.draftCommandId,
                    !isLive
                  )
                }
                className={`rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${
                  isLive
                    ? "border-green-500/50 bg-green-500/10 text-green-300 hover:bg-green-500/20"
                    : "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-cyan-500/40"
                }`}
              >
                {isLive ? "● Live — click to stop" : "Preview in Command Deck"}
              </button>
              {isLive && (
                <p className="text-xs text-zinc-500">
                  It will show up as a button wherever it&apos;s added to a
                  mission&apos;s &quot;commands taught&quot;, but running it
                  will say it&apos;s not implemented yet — see the note above.
                </p>
              )}
            </div>
          </div>
        )}

        {activeDraftCommand && canSave && (
          <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Generated code
              </p>
              <button
                onClick={() => setShowCode((prev) => !prev)}
                className="text-xs text-cyan-400 hover:text-cyan-300"
              >
                {showCode ? "Hide" : "Show"}
              </button>
            </div>

            {showCode && (
              <div className="mt-3 space-y-4">
                <div>
                  <p className="mb-1 text-xs text-zinc-500">
                    1. Add this entry to{" "}
                    <code className="text-cyan-400">COMMAND_SPECS</code> at:
                  </p>
                  <code className="mb-1 block rounded bg-zinc-900 px-2 py-1 font-mono text-xs text-cyan-400">
                    src/data/commands.ts
                  </code>
                  <pre className="overflow-x-auto rounded-md border border-zinc-800 bg-[#050807] p-3 font-mono text-xs text-emerald-300">
                    {generateCommandSpecCode(activeDraftCommand.spec)}
                  </pre>
                </div>

                <div>
                  <p className="mb-1 text-xs text-zinc-500">
                    2. Add this case inside the big switch in{" "}
                    <code className="text-cyan-400">executeCommand</code>, at:
                  </p>
                  <code className="mb-1 block rounded bg-zinc-900 px-2 py-1 font-mono text-xs text-cyan-400">
                    src/store/useGameStore.ts
                  </code>
                  <pre className="overflow-x-auto rounded-md border border-zinc-800 bg-[#050807] p-3 font-mono text-xs text-emerald-300">
                    {generateCommandCaseSkeleton(activeDraftCommand.spec)}
                  </pre>
                </div>

                <p className="text-xs text-zinc-500">
                  After pasting both pieces in and filling in the TODO,
                  restart the dev server, then turn off &quot;Preview in
                  Command Deck&quot; above (or delete the draft) so it
                  doesn&apos;t exist both as a draft and for real.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
