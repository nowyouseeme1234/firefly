"use client";

import { useState } from "react";
import Link from "next/link";
import { useGameStore } from "@/store/useGameStore";
import { MISSION_TREE } from "@/data/missions";
import {
  generateMissionCode,
  generateChapterFileCode,
} from "@/lib/missionCodeGenerator";
import ObjectiveEditor from "@/components/editor/ObjectiveEditor";
import CommandEditorTab from "@/components/editor/CommandEditorTab";
import type { MissionNode } from "@/types/game";

const blankMission = (): MissionNode => ({
  id: "",
  title: "",
  codename: "",
  tier: 0,
  prerequisites: [],
  briefing: "",
  commandsTaught: [],
  objectives: [],
  xpReward: 100,
  treeX: 50,
  treeY: 50,
});

export default function MissionEditorPage() {
  const [activeTab, setActiveTab] = useState<"missions" | "commands">(
    "missions"
  );

  const drafts = useGameStore((s) => s.drafts);
  const upsertDraft = useGameStore((s) => s.upsertDraft);
  const removeDraft = useGameStore((s) => s.removeDraft);
  const setDraftLivePreview = useGameStore((s) => s.setDraftLivePreview);
  const suggestOpenTreeSlot = useGameStore((s) => s.suggestOpenTreeSlot);
  const hiddenMissionIds = useGameStore((s) => s.hiddenMissionIds);
  const hideMission = useGameStore((s) => s.hideMission);
  const unhideMission = useGameStore((s) => s.unhideMission);
  const getEffectiveCommandSpecs = useGameStore((s) => s.getEffectiveCommandSpecs);

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [formMission, setFormMission] = useState<MissionNode>(blankMission());
  const [selectedPrereqs, setSelectedPrereqs] = useState<string[]>([]);
  const [selectedCommands, setSelectedCommands] = useState<string[]>([]);
  const [showCode, setShowCode] = useState(false);
  const [chapterFileName, setChapterFileName] = useState("CHAPTER_4_MISSIONS");

  const activeDraft = drafts.find((d) => d.draftId === activeDraftId);
  const commandSpecs = getEffectiveCommandSpecs();

  // Every mission that could be picked as a prerequisite: real missions
  // not hidden, plus other drafts (so you can chain a new draft onto one
  // you're still building), excluding the mission currently being edited.
  const prereqCandidates = [
    ...MISSION_TREE.filter((m) => !hiddenMissionIds.has(m.id)).map((m) => ({
      id: m.id,
      title: m.title,
      isDraft: false,
    })),
    ...drafts
      .filter((d) => d.mission.id && d.mission.id !== formMission.id)
      .map((d) => ({
        id: d.mission.id,
        title: d.mission.title || "(untitled draft)",
        isDraft: true,
      })),
  ];

  const loadDraft = (draftId: string) => {
    const draft = drafts.find((d) => d.draftId === draftId);
    if (!draft) return;
    setActiveDraftId(draftId);
    setFormMission(draft.mission);
    setSelectedPrereqs(draft.mission.prerequisites);
    setSelectedCommands(draft.mission.commandsTaught);
    setShowCode(false);
  };

  const startNewDraft = () => {
    setActiveDraftId(null);
    setFormMission(blankMission());
    setSelectedPrereqs([]);
    setSelectedCommands([]);
    setShowCode(false);
  };

  const handleFieldChange = (patch: Partial<MissionNode>) => {
    setFormMission((prev) => ({ ...prev, ...patch }));
  };

  const togglePrereq = (missionId: string) => {
    setSelectedPrereqs((prev) =>
      prev.includes(missionId)
        ? prev.filter((id) => id !== missionId)
        : [...prev, missionId]
    );
  };

  const toggleCommand = (commandId: string) => {
    setSelectedCommands((prev) =>
      prev.includes(commandId)
        ? prev.filter((id) => id !== commandId)
        : [...prev, commandId]
    );
  };

  const applyAutoPosition = () => {
    const { treeX, treeY } = suggestOpenTreeSlot(formMission.tier);
    handleFieldChange({ treeX, treeY });
  };

  const handleSave = () => {
    const mission: MissionNode = {
      ...formMission,
      prerequisites: selectedPrereqs,
      commandsTaught: selectedCommands,
    };
    const id = upsertDraft(mission, activeDraftId ?? undefined);
    setActiveDraftId(id);
  };

  const handleDeleteDraft = (draftId: string) => {
    removeDraft(draftId);
    if (activeDraftId === draftId) {
      startNewDraft();
    }
  };

  const issues = activeDraft?.validationIssues ?? [];
  const isLive = activeDraft?.isLiveForPreview ?? false;
  const canGoLive = !!activeDraft && issues.length === 0;

  return (
    <main className="min-h-screen bg-[#050505] p-4 text-zinc-200 md:p-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-500">
              Editor
            </p>
            <h1 className="mt-1 text-xl font-bold text-zinc-100">
              Build new content
            </h1>
          </div>
          <Link
            href="/"
            className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:border-cyan-500/50 hover:text-cyan-400"
          >
            ← Back to game
          </Link>
        </div>

        <div className="mb-4 flex gap-2 border-b border-zinc-800">
          <button
            onClick={() => setActiveTab("missions")}
            className={`px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "missions"
                ? "border-b-2 border-cyan-500 text-cyan-300"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Missions
          </button>
          <button
            onClick={() => setActiveTab("commands")}
            className={`px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "commands"
                ? "border-b-2 border-cyan-500 text-cyan-300"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Commands
          </button>
        </div>

        {activeTab === "commands" ? (
          <CommandEditorTab />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
            {/* Draft list + hidden missions sidebar */}
            <aside className="space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-3">
                <button
                  onClick={startNewDraft}
                  className="mb-3 w-full rounded-md border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
                >
                  + New mission
                </button>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Drafts ({drafts.length})
                </p>
                <div className="space-y-1.5">
                  {drafts.map((draft) => (
                    <button
                      key={draft.draftId}
                      onClick={() => loadDraft(draft.draftId)}
                      className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left text-sm transition-colors ${
                        activeDraftId === draft.draftId
                          ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                          : "border-zinc-800 bg-[#0c1010] text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <span className="truncate">
                        {draft.mission.title || draft.mission.id || "Untitled"}
                      </span>
                      <span className="flex items-center gap-1 text-xs">
                        {draft.isLiveForPreview && (
                          <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                        )}
                        {draft.validationIssues.length > 0 && (
                          <span className="text-red-400">
                            {draft.validationIssues.length}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                  {drafts.length === 0 && (
                    <p className="text-xs text-zinc-600">
                      No drafts yet — start one above.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Real missions
                </p>
                <p className="mb-2 text-xs text-zinc-600">
                  &quot;Hide&quot; removes a mission from your farm and skill
                  tree without editing code — useful if you want it gone but
                  aren&apos;t ready to touch the chapter file yet.
                </p>
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {MISSION_TREE.map((m) => {
                    const isHidden = hiddenMissionIds.has(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded px-1.5 py-1 text-xs"
                      >
                        <span
                          className={`truncate ${isHidden ? "text-zinc-600 line-through" : "text-zinc-400"}`}
                        >
                          {m.title}
                        </span>
                        <button
                          onClick={() =>
                            isHidden ? unhideMission(m.id) : hideMission(m.id)
                          }
                          className={`shrink-0 rounded border px-1.5 py-0.5 ${
                            isHidden
                              ? "border-green-500/30 text-green-400 hover:bg-green-500/10"
                              : "border-red-500/30 text-red-400 hover:bg-red-500/10"
                          }`}
                        >
                          {isHidden ? "Unhide" : "Hide"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Main form */}
            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Mission basics
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-500">
                      Mission id (lowercase-with-hyphens)
                    </label>
                    <input
                      type="text"
                      value={formMission.id}
                      onChange={(e) => handleFieldChange({ id: e.target.value })}
                      placeholder="e.g. network-101"
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">
                      Tier (depth in tree — higher = later/higher up)
                    </label>
                    <input
                      type="number"
                      value={formMission.tier}
                      onChange={(e) =>
                        handleFieldChange({ tier: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">Title</label>
                    <input
                      type="text"
                      value={formMission.title}
                      onChange={(e) => handleFieldChange({ title: e.target.value })}
                      placeholder="Short display title"
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">Codename</label>
                    <input
                      type="text"
                      value={formMission.codename}
                      onChange={(e) => handleFieldChange({ codename: e.target.value })}
                      placeholder="e.g. Operation: Whatever"
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <label className="text-xs text-zinc-500">Briefing</label>
                  <textarea
                    value={formMission.briefing}
                    onChange={(e) => handleFieldChange({ briefing: e.target.value })}
                    placeholder="The paragraph the player reads before starting this mission."
                    rows={3}
                    className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                  />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="text-xs text-zinc-500">
                      Prerequisites — missions that must be completed first
                    </label>
                    <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-zinc-700 bg-[#0a0a0a] p-2">
                      {prereqCandidates.length === 0 && (
                        <p className="px-1 py-1 text-xs text-zinc-600">
                          No other missions exist yet — this would be a
                          starting mission with no prerequisites.
                        </p>
                      )}
                      {prereqCandidates.map((candidate) => (
                        <label
                          key={candidate.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800/50"
                        >
                          <input
                            type="checkbox"
                            checked={selectedPrereqs.includes(candidate.id)}
                            onChange={() => togglePrereq(candidate.id)}
                            className="accent-cyan-500"
                          />
                          <span className="truncate">
                            {candidate.title}
                            <span className="ml-1.5 font-mono text-xs text-zinc-500">
                              ({candidate.id})
                            </span>
                            {candidate.isDraft && (
                              <span className="ml-1.5 rounded bg-purple-500/20 px-1 text-[10px] text-purple-300">
                                draft
                              </span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">
                      Commands taught in this mission
                    </label>
                    <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-zinc-700 bg-[#0a0a0a] p-2">
                      {Object.values(commandSpecs).map((spec) => (
                        <label
                          key={spec.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800/50"
                        >
                          <input
                            type="checkbox"
                            checked={selectedCommands.includes(spec.id)}
                            onChange={() => toggleCommand(spec.id)}
                            className="accent-cyan-500"
                          />
                          <span>
                            {spec.verb}
                            <span className="ml-1.5 font-mono text-xs text-zinc-500">
                              ({spec.id})
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-zinc-600">
                      Don&apos;t see a command you need? Add it on the{" "}
                      <button
                        onClick={() => setActiveTab("commands")}
                        className="text-cyan-400 underline hover:text-cyan-300"
                      >
                        Commands tab
                      </button>
                      .
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-zinc-500">XP reward</label>
                    <input
                      type="number"
                      value={formMission.xpReward}
                      onChange={(e) =>
                        handleFieldChange({ xpReward: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">Tree X (0-100)</label>
                    <input
                      type="number"
                      value={formMission.treeX}
                      onChange={(e) =>
                        handleFieldChange({ treeX: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500">Tree Y (0-100)</label>
                    <input
                      type="number"
                      value={formMission.treeY}
                      onChange={(e) =>
                        handleFieldChange({ treeY: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-md border border-zinc-700 bg-[#0a0a0a] px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-cyan-500/60"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={applyAutoPosition}
                      className="w-full rounded-md border border-zinc-700 px-2 py-1.5 text-xs text-zinc-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
                    >
                      Auto-position
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-zinc-600">
                  Auto-position finds an open spot for this tier so new
                  missions don&apos;t overlap existing ones — newer/higher
                  tiers are placed toward the top of the farm.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Objectives
                </p>
                <ObjectiveEditor
                  objectives={formMission.objectives}
                  onChange={(objectives) => handleFieldChange({ objectives })}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  className="rounded-md border border-cyan-500/50 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
                >
                  {activeDraftId ? "Update draft" : "Save as draft"}
                </button>
                {activeDraftId && (
                  <button
                    onClick={() => handleDeleteDraft(activeDraftId)}
                    className="rounded-md border border-red-500/30 px-4 py-2 text-sm text-red-400 transition-colors hover:bg-red-500/10"
                  >
                    Delete draft
                  </button>
                )}
              </div>

              {activeDraft && (
                <div className="rounded-lg border border-zinc-800 bg-[#0a0e0e] p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Validation
                  </p>
                  {issues.length === 0 ? (
                    <p className="text-sm text-green-400">
                      ✓ No issues — ready to preview or commit to code.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {issues.map((issue, idx) => (
                        <li key={idx} className="text-sm text-red-400">
                          <span className="font-mono text-xs text-red-500/70">
                            [{issue.field}]
                          </span>{" "}
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 flex items-center gap-3 border-t border-zinc-800 pt-4">
                    <button
                      onClick={() =>
                        setDraftLivePreview(activeDraft.draftId, !isLive)
                      }
                      disabled={!canGoLive && !isLive}
                      className={`rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${
                        isLive
                          ? "border-green-500/50 bg-green-500/10 text-green-300 hover:bg-green-500/20"
                          : "border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:border-cyan-500/40 disabled:cursor-not-allowed disabled:opacity-40"
                      }`}
                    >
                      {isLive ? "● Live in farm — click to stop" : "Preview in farm"}
                    </button>
                    {isLive && (
                      <p className="text-xs text-zinc-500">
                        Go back to the game and find this plot on your farm —
                        it&apos;s playable right now, but only for you, and
                        only until you remove it or refresh with it turned
                        off.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeDraft && issues.length === 0 && (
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
                          Paste this object into an existing chapter&apos;s
                          array, at:
                        </p>
                        <code className="mb-1 block rounded bg-zinc-900 px-2 py-1 font-mono text-xs text-cyan-400">
                          src/data/missions/chapter1-recon.ts{" "}
                          <span className="text-zinc-500">(or chapter2/3...)</span>
                        </code>
                        <pre className="overflow-x-auto rounded-md border border-zinc-800 bg-[#050807] p-3 font-mono text-xs text-emerald-300">
                          {generateMissionCode(activeDraft.mission)}
                        </pre>
                      </div>

                      <div>
                        <p className="mb-1 text-xs text-zinc-500">
                          Or, to start a brand new chapter file at:
                        </p>
                        <code className="mb-1 flex flex-wrap items-center gap-1 rounded bg-zinc-900 px-2 py-1 font-mono text-xs text-cyan-400">
                          src/data/missions/
                          <input
                            type="text"
                            value={chapterFileName
                              .toLowerCase()
                              .replace(/_missions$/i, "")
                              .replace(/_/g, "-")}
                            onChange={(e) =>
                              setChapterFileName(
                                `${e.target.value.replace(/[^a-z0-9-]/gi, "")}_MISSIONS`.toUpperCase()
                              )
                            }
                            placeholder="chapter4-name"
                            className="w-32 border-b border-dashed border-cyan-700 bg-transparent text-cyan-300 outline-none"
                          />
                          .ts
                        </code>
                        <pre className="overflow-x-auto rounded-md border border-zinc-800 bg-[#050807] p-3 font-mono text-xs text-emerald-300">
                          {generateChapterFileCode(activeDraft.mission, chapterFileName)}
                        </pre>
                      </div>

                      <p className="text-xs text-zinc-500">
                        If it&apos;s a new chapter file, also add it to{" "}
                        <code className="text-cyan-400">ALL_CHAPTERS</code>{" "}
                        in{" "}
                        <code className="rounded bg-zinc-900 px-1 py-0.5 text-cyan-400">
                          src/data/missions/index.ts
                        </code>
                        . Then restart the dev server so the validator
                        confirms everything&apos;s wired correctly, and turn
                        off &quot;Preview in farm&quot; above (or delete the
                        draft) so you don&apos;t end up with the mission both
                        as a draft and for real at the same time.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
