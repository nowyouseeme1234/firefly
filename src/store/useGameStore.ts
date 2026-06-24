import { create } from "zustand";
import { persist, type StorageValue } from "zustand/middleware";
import type {
  VirtualDirectory,
  PlotGrowth,
  ToastMessage,
  GameEvent,
  TerminalLogEntry,
  DraftMission,
  DraftCommand,
  MissionNode,
  CommandSpec,
} from "@/types/game";
import { INITIAL_FILE_SYSTEM } from "@/data/filesystem";
import { findHostByIp } from "@/data/network";
import { MISSION_TREE, getMissionById, collectValidationIssues, COMMAND_SPECS } from "@/data/missions";
import {
  resolveNode,
  resolvePath,
  findInFileSystem,
  withUpdatedPermissions,
  hasReadPermission,
  octalToPermissionString,
} from "@/lib/fsUtils";
import {
  growthStageFromProgress,
  randomEncouragement,
  randomWeedWarning,
  levelFromXp,
} from "@/lib/progression";

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

const WEED_DECAY_MS = 1000 * 60 * 60 * 24 * 3; // 3 days of inactivity

const buildInitialPlots = (): Record<string, PlotGrowth> => {
  const plots: Record<string, PlotGrowth> = {};
  MISSION_TREE.forEach((mission) => {
    plots[mission.id] = {
      nodeId: mission.id,
      stage: "seed",
      progress: 0,
      isOvergrown: false,
      lastPracticedAt: Date.now(),
      gridX: mission.treeX,
      gridY: mission.treeY,
    };
  });
  return plots;
};

let toastCounter = 0;
const makeToast = (
  type: ToastMessage["type"],
  message: string
): ToastMessage => ({
  id: `toast-${Date.now()}-${toastCounter++}`,
  type,
  message,
});

let eventCounter = 0;
const makeEvent = (event: Omit<GameEvent, "id">): GameEvent => ({
  id: `event-${Date.now()}-${eventCounter++}`,
  ...event,
});

let logCounter = 0;
const makeLogEntry = (
  cwdAtPrompt: string,
  command: string,
  output: string[]
): TerminalLogEntry => ({
  id: `log-${Date.now()}-${logCounter++}`,
  cwdAtPrompt,
  command,
  output,
});

// ----------------------------------------------------------------------------
// Store shape
// ----------------------------------------------------------------------------

interface GameState {
  // file system / terminal engine
  fileSystem: VirtualDirectory;
  currentDirectory: string;
  commandHistory: string[];
  terminalLog: TerminalLogEntry[];

  // mission / progression
  unlockedMissionIds: Set<string>;
  completedMissionIds: Set<string>;
  activeMissionId: string | null;
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;

  // farm growth visualization state
  plots: Record<string, PlotGrowth>;

  // UI state
  toasts: ToastMessage[];
  events: GameEvent[]; // fire-and-consume queue for sound/animation triggers
  isCommandDeckMode: boolean; // true = friendly UI, false = raw terminal
  selectedMissionId: string | null; // for skill tree detail panel

  // mission editor — drafts built in the in-app editor, not yet copied
  // into a permanent chapter file. See types/game.ts DraftMission.
  drafts: DraftMission[];
  draftCommands: DraftCommand[];
  // real missions hidden from the farm/skill tree without editing code —
  // the practical equivalent of "delete" for anything already pasted into
  // a chapter file, since a browser can't actually remove code from disk.
  hiddenMissionIds: Set<string>;

  // actions: navigation & engine
  changeDirectory: (path: string) => string | null;
  executeCommand: (cmd: string) => string[];

  // actions: missions
  setActiveMission: (missionId: string) => void;
  selectMissionForDetail: (missionId: string | null) => void;
  completeMission: (missionId: string) => void;
  hideMission: (missionId: string) => void;
  unhideMission: (missionId: string) => void;

  // actions: mission editor
  upsertDraft: (mission: MissionNode, draftId?: string) => string;
  removeDraft: (draftId: string) => void;
  setDraftLivePreview: (draftId: string, isLive: boolean) => void;
  getEffectiveMissionTree: () => MissionNode[];
  getEffectiveMissionById: (id: string) => MissionNode | undefined;
  upsertDraftCommand: (spec: CommandSpec, draftCommandId?: string) => string;
  removeDraftCommand: (draftCommandId: string) => void;
  setDraftCommandLivePreview: (draftCommandId: string, isLive: boolean) => void;
  getEffectiveCommandSpecs: () => Record<string, CommandSpec>;
  suggestOpenTreeSlot: (tier: number) => { treeX: number; treeY: number };

  // actions: UI
  toggleCommandDeckMode: () => void;
  dismissToast: (id: string) => void;
  pushToast: (type: ToastMessage["type"], message: string) => void;
  pushEvent: (event: Omit<GameEvent, "id">) => void;
  consumeEvents: () => GameEvent[];
  clearTerminalLog: () => void;
  resetGame: () => void;

  // derived getters (computed on demand, not reactive selectors)
  isMissionUnlocked: (missionId: string) => boolean;
}

// ----------------------------------------------------------------------------
// Store
// ----------------------------------------------------------------------------

const todayIso = () => new Date().toISOString().slice(0, 10);

const yesterdayIso = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Called when the player completes a real objective (not just on page load).
 * Increments the streak only once per calendar day, continues it if
 * yesterday was the last practice day, or resets to 1 after a missed day.
 */
const registerPracticeToday = (
  lastActiveDate: string | null,
  currentStreak: number
): { streakDays: number; lastActiveDate: string; streakIncreased: boolean } => {
  const today = todayIso();

  if (lastActiveDate === today) {
    // already practiced today — streak unchanged
    return { streakDays: currentStreak, lastActiveDate: today, streakIncreased: false };
  }

  if (lastActiveDate === yesterdayIso()) {
    return {
      streakDays: currentStreak + 1,
      lastActiveDate: today,
      streakIncreased: true,
    };
  }

  // missed a day, or this is the very first practice ever
  return { streakDays: 1, lastActiveDate: today, streakIncreased: currentStreak !== 1 };
};

interface PersistedState {
  unlockedMissionIds: Set<string>;
  completedMissionIds: Set<string>;
  activeMissionId: string | null;
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  plots: Record<string, PlotGrowth>;
  isCommandDeckMode: boolean;
  drafts: DraftMission[];
  draftCommands: DraftCommand[];
  hiddenMissionIds: Set<string>;
}

const serializeSets = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_k, val) =>
      val instanceof Set ? { __type: "Set", values: Array.from(val) } : val
    )
  );

const deserializeSets = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(deserializeSets);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (obj.__type === "Set" && Array.isArray(obj.values)) {
      return new Set(obj.values as string[]);
    }
    const result: Record<string, unknown> = {};
    for (const key in obj) {
      result[key] = deserializeSets(obj[key]);
    }
    return result;
  }
  return value;
};

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
  fileSystem: INITIAL_FILE_SYSTEM,
  currentDirectory: "/home/user",
  commandHistory: [],
  terminalLog: [],

  unlockedMissionIds: new Set(["recon-101"]),
  completedMissionIds: new Set(),
  activeMissionId: "recon-101",
  xp: 0,
  streakDays: 1,
  lastActiveDate: null,

  plots: buildInitialPlots(),

  toasts: [],
  events: [],
  isCommandDeckMode: true,
  selectedMissionId: null,
  drafts: [],
  draftCommands: [],
  hiddenMissionIds: new Set(),

  changeDirectory: (path: string) => {
    const { fileSystem, currentDirectory } = get();
    const resolved = resolvePath(currentDirectory, path);
    const node = resolveNode(fileSystem, resolved);

    if (!node) return `cd: no such file or directory: ${path}`;
    if (node.type !== "directory") return `cd: not a directory: ${path}`;

    set({ currentDirectory: resolved });
    return null;
  },

  executeCommand: (rawCmd: string) => {
    const cmd = rawCmd.trim();
    const {
      fileSystem,
      currentDirectory,
      commandHistory,
      activeMissionId,
      plots,
      pushToast,
      draftCommands,
    } = get();

    set({ commandHistory: [...commandHistory, cmd] });
    if (cmd === "") return [];

    const [command, ...args] = cmd.split(/\s+/);
    let output: string[] = [];

    switch (command) {
      case "clear":
        output = ["__CLEAR__"];
        break;

      case "pwd":
        output = [currentDirectory];
        break;

      case "whoami":
        output = ["svc-backup"];
        break;

      case "history":
        output =
          commandHistory.length === 0
            ? ["history: no commands run yet"]
            : commandHistory.map((c, i) => `${i + 1}  ${c}`);
        break;

      case "ls": {
        const target = args[0]
          ? resolvePath(currentDirectory, args[0])
          : currentDirectory;
        const node = resolveNode(fileSystem, target);

        if (!node) {
          output = [`ls: cannot access '${args[0]}': No such file or directory`];
        } else if (node.type === "file") {
          output = [node.name];
        } else {
          const entries = Object.values(node.children);
          output =
            entries.length === 0
              ? []
              : entries.map((entry) =>
                  entry.type === "directory"
                    ? `\x1b[1;34m${entry.name}/\x1b[0m`
                    : entry.name
                );
        }
        break;
      }

      case "cd": {
        const target = args[0] ?? "/home/user";
        const error = get().changeDirectory(target);
        output = error ? [error] : [];
        break;
      }

      case "cat": {
        if (!args[0]) {
          output = ["cat: missing operand"];
        } else {
          const target = resolvePath(currentDirectory, args[0]);
          const node = resolveNode(fileSystem, target);

          if (!node) {
            output = [`cat: ${args[0]}: No such file or directory`];
          } else if (node.type === "directory") {
            output = [`cat: ${args[0]}: Is a directory`];
          } else if (!hasReadPermission(node.permissions)) {
            output = [
              `cat: ${args[0]}: Permission denied`,
              `(hint: this file's permissions are ${node.permissions} — try chmod to add read access)`,
            ];
          } else {
            output = node.content.split("\n");
          }
        }
        break;
      }

      case "grep": {
        if (args.length < 2) {
          output = ["grep: usage: grep <term> <file>"];
        } else {
          const [term, filePath] = args;
          const target = resolvePath(currentDirectory, filePath);
          const node = resolveNode(fileSystem, target);

          if (!node) {
            output = [`grep: ${filePath}: No such file or directory`];
          } else if (node.type === "directory") {
            output = [`grep: ${filePath}: Is a directory`];
          } else {
            const matches = node.content
              .split("\n")
              .filter((line) => line.includes(term));
            output =
              matches.length > 0
                ? matches
                : [`grep: no matches for '${term}'`];
          }
        }
        break;
      }

      case "find": {
        if (!args[0]) {
          output = ["find: missing search term"];
        } else {
          const matches = findInFileSystem(fileSystem, args[0]);
          output =
            matches.length > 0
              ? matches
              : [`find: no files matching '${args[0]}'`];
        }
        break;
      }

      case "wc": {
        if (!args[0]) {
          output = ["wc: missing operand"];
        } else {
          const target = resolvePath(currentDirectory, args[0]);
          const node = resolveNode(fileSystem, target);

          if (!node) {
            output = [`wc: ${args[0]}: No such file or directory`];
          } else if (node.type === "directory") {
            output = [`wc: ${args[0]}: Is a directory`];
          } else if (!hasReadPermission(node.permissions)) {
            output = [`wc: ${args[0]}: Permission denied`];
          } else {
            const lineCount = node.content.split("\n").filter(Boolean).length;
            output = [`${lineCount} ${args[0]}`];
          }
        }
        break;
      }

      case "head":
      case "tail": {
        if (!args[0]) {
          output = [`${command}: missing operand`];
        } else {
          const target = resolvePath(currentDirectory, args[0]);
          const node = resolveNode(fileSystem, target);

          if (!node) {
            output = [`${command}: ${args[0]}: No such file or directory`];
          } else if (node.type === "directory") {
            output = [`${command}: ${args[0]}: Is a directory`];
          } else if (!hasReadPermission(node.permissions)) {
            output = [`${command}: ${args[0]}: Permission denied`];
          } else {
            const lines = node.content.split("\n").filter(Boolean);
            output =
              command === "head" ? lines.slice(0, 3) : lines.slice(-3);
          }
        }
        break;
      }

      case "nmap": {
        if (!args[0]) {
          output = ["nmap: missing target IP"];
        } else {
          const host = findHostByIp(args[0]);
          if (!host) {
            output = [
              `nmap: ${args[0]}: host unreachable or does not exist on this network`,
            ];
          } else {
            output = [
              `Scan report for ${host.hostname} (${host.ip})`,
              ...host.ports.map(
                (p) => `${p.port}/tcp  ${p.state.padEnd(8)} ${p.service}`
              ),
            ];
          }
        }
        break;
      }

      case "chmod": {
        if (args.length < 2) {
          output = ["chmod: usage: chmod <mode> <file>"];
        } else {
          const [mode, filePath] = args;
          const target = resolvePath(currentDirectory, filePath);
          const node = resolveNode(fileSystem, target);

          if (!node) {
            output = [`chmod: ${filePath}: No such file or directory`];
          } else if (node.type === "directory") {
            output = [`chmod: ${filePath}: Is a directory`];
          } else if (!/^[0-7]{3,4}$/.test(mode)) {
            output = [`chmod: invalid mode: '${mode}'`];
          } else {
            const newPermissions = octalToPermissionString(mode);
            const updatedFs = withUpdatedPermissions(
              fileSystem,
              target,
              newPermissions
            );
            if (!updatedFs) {
              output = [`chmod: failed to update ${filePath}`];
            } else {
              set({ fileSystem: updatedFs });
              output = [`Permissions for ${filePath} set to ${mode} (${newPermissions})`];
            }
          }
        }
        break;
      }

      case "help":
        output = [
          "Available commands: ls, cd, cat, grep, find, wc, head, tail, chmod, nmap, whoami, history, pwd, clear, help",
        ];
        break;

      default: {
        const liveDraftCommand = draftCommands.find(
          (d) => d.isLiveForPreview && d.spec.id === command
        );
        if (liveDraftCommand) {
          output = [
            `${command}: this command's data is defined, but it has no behavior coded yet.`,
            `Add a "case '${command}':" to executeCommand in src/store/useGameStore.ts to make it actually do something.`,
          ];
        } else {
          output = [`command not found: ${command}`];
        }
      }
    }

    // ---- terminal log: single source of truth shown in both UI modes ----
    if (output[0] === "__CLEAR__") {
      set({ terminalLog: [] });
    } else {
      set((state) => ({
        terminalLog: [
          ...state.terminalLog,
          makeLogEntry(currentDirectory, cmd, output),
        ],
      }));
    }

    // ---- mission objective progression ----
    // Only progress objectives when the command actually succeeded — a
    // failed command (wrong path, permission denied, etc.) must NOT mark
    // an objective complete just because the right command/args were typed.
    // Built from COMMAND_SPECS automatically (rather than a hardcoded list)
    // so adding a new command's error-output convention here is automatic —
    // every command's errors in this file follow "<command>: message",
    // matching real shell conventions.
    const knownCommandIds = Object.keys(COMMAND_SPECS).join("|");
    const commandFailed = output.some((line) =>
      new RegExp(`^(${knownCommandIds}):`).test(line)
    );

    if (activeMissionId && !commandFailed) {
      const mission = getMissionById(activeMissionId);
      if (mission) {
        const fullArgString = args.join(" ");
        let objectiveJustCompleted = false;

        mission.objectives.forEach((obj) => {
          if (obj.isComplete) return;
          if (obj.command !== command) return;
          if (obj.requiredArg && !fullArgString.includes(obj.requiredArg)) return;
          if (obj.requiredArg2 && !fullArgString.includes(obj.requiredArg2)) return;

          obj.isComplete = true;
          objectiveJustCompleted = true;
        });

        if (objectiveJustCompleted) {
          const completedCount = mission.objectives.filter(
            (o) => o.isComplete
          ).length;
          const totalCount = mission.objectives.length;
          const progressPercent = Math.round(
            (completedCount / totalCount) * 100
          );

          const currentPlot = plots[mission.id];
          const previousStage = currentPlot.stage;
          const newStage = growthStageFromProgress(progressPercent, false, 0);
          const updatedPlot: PlotGrowth = {
            ...currentPlot,
            progress: progressPercent,
            stage: newStage,
            isOvergrown: false,
            lastPracticedAt: Date.now(),
          };

          set({ plots: { ...plots, [mission.id]: updatedPlot } });
          pushToast("success", randomEncouragement());
          get().pushEvent({ kind: "sound", sound: "objective-complete" });

          if (newStage !== previousStage) {
            get().pushEvent({
              kind: "growth",
              missionId: mission.id,
              newStage,
            });
            get().pushEvent({ kind: "sound", sound: "plot-grow" });
          }

          // real daily-practice streak — only fires on actual progress,
          // never just from opening the app
          const { lastActiveDate, streakDays } = get();
          const result = registerPracticeToday(lastActiveDate, streakDays);
          set({
            streakDays: result.streakDays,
            lastActiveDate: result.lastActiveDate,
          });
          if (result.streakIncreased) {
            get().pushEvent({ kind: "sound", sound: "streak-up" });
            pushToast(
              "encouragement",
              `🔥 ${result.streakDays}-day streak! Keep it growing.`
            );
          }

          const allObjectivesDone = completedCount === totalCount;
          if (allObjectivesDone) {
            get().completeMission(mission.id);
          }
        }
      }
    }

    return output;
  },

  setActiveMission: (missionId: string) => {
    const state = get();
    const isRealUnlocked = state.unlockedMissionIds.has(missionId);
    const isLiveDraft = state.drafts.some(
      (d) => d.mission.id === missionId && d.isLiveForPreview
    );
    // drafts can be activated for playtesting even though they're not
    // part of the real unlock graph — that's the whole point of preview
    if (!isRealUnlocked && !isLiveDraft) return;
    set({ activeMissionId: missionId, selectedMissionId: missionId });
  },

  selectMissionForDetail: (missionId: string | null) =>
    set({ selectedMissionId: missionId }),

  upsertDraft: (mission: MissionNode, draftId?: string) => {
    const { drafts } = get();
    const id = draftId ?? `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const existingIndex = drafts.findIndex((d) => d.draftId === id);

    const otherMissions = [
      ...MISSION_TREE,
      ...drafts.filter((d) => d.draftId !== id).map((d) => d.mission),
    ];
    const validationIssues = collectValidationIssues(
      mission,
      otherMissions,
      get().getEffectiveCommandSpecs()
    );

    const newDraft: DraftMission = {
      draftId: id,
      mission,
      isLiveForPreview:
        existingIndex >= 0 ? drafts[existingIndex].isLiveForPreview : false,
      validationIssues,
    };

    if (existingIndex >= 0) {
      const updated = [...drafts];
      updated[existingIndex] = newDraft;
      set({ drafts: updated });
    } else {
      set({ drafts: [...drafts, newDraft] });
    }

    return id;
  },

  removeDraft: (draftId: string) => {
    const { drafts, activeMissionId, plots } = get();
    const draft = drafts.find((d) => d.draftId === draftId);
    set({ drafts: drafts.filter((d) => d.draftId !== draftId) });

    // clean up: if this draft was the active mission or had a plot entry,
    // don't leave dangling references to a mission that no longer exists
    if (draft && activeMissionId === draft.mission.id) {
      set({ activeMissionId: null, selectedMissionId: null });
    }
    if (draft && plots[draft.mission.id]) {
      const { [draft.mission.id]: _removed, ...rest } = plots;
      set({ plots: rest });
    }
  },

  setDraftLivePreview: (draftId: string, isLive: boolean) => {
    const { drafts, plots } = get();
    const draft = drafts.find((d) => d.draftId === draftId);
    if (!draft) return;

    // can't go live with unresolved validation issues — playtesting a
    // broken mission would just produce confusing behavior, same as the
    // real registry refusing to boot with bad data
    if (isLive && draft.validationIssues.length > 0) return;

    const updated = drafts.map((d) =>
      d.draftId === draftId ? { ...d, isLiveForPreview: isLive } : d
    );
    set({ drafts: updated });

    // ensure a plot exists for this mission so the farm canvas can render
    // it the moment it goes live, same shape buildInitialPlots uses
    if (isLive && !plots[draft.mission.id]) {
      set({
        plots: {
          ...get().plots,
          [draft.mission.id]: {
            nodeId: draft.mission.id,
            stage: "seed",
            progress: 0,
            isOvergrown: false,
            lastPracticedAt: Date.now(),
            gridX: draft.mission.treeX,
            gridY: draft.mission.treeY,
          },
        },
      });
    }
  },

  getEffectiveMissionTree: () => {
    const { drafts, hiddenMissionIds } = get();
    const liveDrafts = drafts
      .filter((d) => d.isLiveForPreview)
      .map((d) => d.mission);
    return [...MISSION_TREE, ...liveDrafts].filter(
      (m) => !hiddenMissionIds.has(m.id)
    );
  },

  getEffectiveMissionById: (id: string) => {
    return get().getEffectiveMissionTree().find((m) => m.id === id);
  },

  hideMission: (missionId: string) => {
    // A real mission (one already pasted into a chapter file) can't be
    // deleted from disk by the running app — only the chapter file itself
    // can do that. This is the practical equivalent: hide it from the farm
    // and skill tree so it behaves as if deleted everywhere in the UI,
    // without losing your place if you ever want to bring it back.
    set((state) => ({
      hiddenMissionIds: new Set(state.hiddenMissionIds).add(missionId),
      selectedMissionId:
        state.selectedMissionId === missionId ? null : state.selectedMissionId,
      activeMissionId:
        state.activeMissionId === missionId ? null : state.activeMissionId,
    }));
  },

  unhideMission: (missionId: string) => {
    set((state) => {
      const next = new Set(state.hiddenMissionIds);
      next.delete(missionId);
      return { hiddenMissionIds: next };
    });
  },

  upsertDraftCommand: (spec: CommandSpec, draftCommandId?: string) => {
    const { draftCommands } = get();
    const id =
      draftCommandId ??
      `draftcmd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const existingIndex = draftCommands.findIndex(
      (d) => d.draftCommandId === id
    );

    const newDraftCommand: DraftCommand = {
      draftCommandId: id,
      spec,
      isLiveForPreview:
        existingIndex >= 0 ? draftCommands[existingIndex].isLiveForPreview : false,
    };

    if (existingIndex >= 0) {
      const updated = [...draftCommands];
      updated[existingIndex] = newDraftCommand;
      set({ draftCommands: updated });
    } else {
      set({ draftCommands: [...draftCommands, newDraftCommand] });
    }

    return id;
  },

  removeDraftCommand: (draftCommandId: string) => {
    set((state) => ({
      draftCommands: state.draftCommands.filter(
        (d) => d.draftCommandId !== draftCommandId
      ),
    }));
  },

  setDraftCommandLivePreview: (draftCommandId: string, isLive: boolean) => {
    set((state) => ({
      draftCommands: state.draftCommands.map((d) =>
        d.draftCommandId === draftCommandId
          ? { ...d, isLiveForPreview: isLive }
          : d
      ),
    }));
  },

  getEffectiveCommandSpecs: () => {
    const { draftCommands } = get();
    const liveCommandSpecs = draftCommands
      .filter((d) => d.isLiveForPreview)
      .reduce<Record<string, CommandSpec>>((acc, d) => {
        acc[d.spec.id] = d.spec;
        return acc;
      }, {});
    return { ...COMMAND_SPECS, ...liveCommandSpecs };
  },

  suggestOpenTreeSlot: (tier: number) => {
    const effectiveMissions = get().getEffectiveMissionTree();
    const draftMissions = get().drafts.map((d) => d.mission);
    const allMissions = [
      ...effectiveMissions,
      ...draftMissions.filter(
        (dm) => !effectiveMissions.some((m) => m.id === dm.id)
      ),
    ];

    // Lay tiers out evenly across the vertical range, newest tiers at the
    // top, matching the spacing convention used across the existing
    // chapters (see README "Adding a mission yourself").
    const maxTier = Math.max(tier, ...allMissions.map((m) => m.tier), 0);
    const topMargin = 6;
    const bottomMargin = 94;
    const span = maxTier > 0 ? bottomMargin - topMargin : 0;
    const treeY =
      maxTier > 0 ? bottomMargin - (tier / maxTier) * span : bottomMargin;

    // For X: find missions already at this tier and place the new one
    // beside them rather than directly on top.
    const sameTierMissions = allMissions.filter((m) => m.tier === tier);
    let treeX = 50;
    if (sameTierMissions.length > 0) {
      const occupiedX = sameTierMissions.map((m) => m.treeX).sort((a, b) => a - b);
      // try a few candidate slots and pick the one furthest from any
      // existing node at this tier, so new nodes don't visually collide
      const candidates = [50, 30, 70, 15, 85, 40, 60];
      let bestCandidate = candidates[0];
      let bestMinDistance = -1;
      candidates.forEach((candidate) => {
        const minDistance = Math.min(
          ...occupiedX.map((x) => Math.abs(x - candidate))
        );
        if (minDistance > bestMinDistance) {
          bestMinDistance = minDistance;
          bestCandidate = candidate;
        }
      });
      treeX = bestCandidate;
    }

    return {
      treeX: Math.round(treeX * 10) / 10,
      treeY: Math.round(treeY * 10) / 10,
    };
  },

  completeMission: (missionId: string) => {
    const state = get();
    const mission = getMissionById(missionId);
    if (!mission) return;
    if (state.completedMissionIds.has(missionId)) return;

    const newCompleted = new Set(state.completedMissionIds);
    newCompleted.add(missionId);

    const previousLevel = levelFromXp(state.xp);
    const newXp = state.xp + mission.xpReward;
    const newLevel = levelFromXp(newXp);

    // unlock any missions whose prerequisites are now satisfied
    const newUnlocked = new Set(state.unlockedMissionIds);
    MISSION_TREE.forEach((m) => {
      if (newUnlocked.has(m.id)) return;
      if (m.prerequisites.every((p) => newCompleted.has(p))) {
        newUnlocked.add(m.id);
      }
    });

    const currentPlot = state.plots[missionId];
    const newStage = growthStageFromProgress(100, true, 0);
    const updatedPlot: PlotGrowth = {
      ...currentPlot,
      progress: 100,
      stage: newStage,
      isOvergrown: false,
      lastPracticedAt: Date.now(),
    };

    set({
      completedMissionIds: newCompleted,
      unlockedMissionIds: newUnlocked,
      xp: newXp,
      plots: { ...state.plots, [missionId]: updatedPlot },
      toasts: [
        ...state.toasts,
        makeToast(
          "success",
          `${mission.codename} complete! +${mission.xpReward} XP — your plot just grew.`
        ),
      ],
    });

    get().pushEvent({ kind: "sound", sound: "mission-complete" });
    get().pushEvent({ kind: "growth", missionId, newStage });

    if (newLevel > previousLevel) {
      get().pushEvent({ kind: "level-up", newLevel });
      get().pushEvent({ kind: "sound", sound: "level-up" });
      get().pushToast(
        "success",
        `🎉 Level ${newLevel}! Your skills are taking root.`
      );
    }
  },

  toggleCommandDeckMode: () =>
    set((state) => ({ isCommandDeckMode: !state.isCommandDeckMode })),

  dismissToast: (id: string) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  pushToast: (type, message) =>
    set((state) => ({ toasts: [...state.toasts, makeToast(type, message)] })),

  pushEvent: (event) =>
    set((state) => ({ events: [...state.events, makeEvent(event)] })),

  consumeEvents: () => {
    const pending = get().events;
    if (pending.length > 0) set({ events: [] });
    return pending;
  },

  clearTerminalLog: () => set({ terminalLog: [] }),

  resetGame: () => {
    // wipe the persisted save outright so there's nothing left for the
    // next load to rehydrate from, then reset every piece of in-memory
    // state back to the same values used when the store is first created.
    if (typeof window !== "undefined") {
      localStorage.removeItem("firefly-game-state");
    }

    // IMPORTANT: objective completion is tracked by mutating `isComplete`
    // directly on the shared MISSION_TREE objects (see the objective-
    // progression logic above), not inside Zustand state. That mutation
    // survives independently of everything in `set()` below, so it has to
    // be reset explicitly here too — otherwise every objective would stay
    // checked off after a "reset" despite XP/unlocks/plots all going back
    // to zero, which would leave the game in a worse inconsistent state
    // than before resetting at all.
    MISSION_TREE.forEach((mission) => {
      mission.objectives.forEach((obj) => {
        obj.isComplete = false;
      });
    });

    set({
      fileSystem: INITIAL_FILE_SYSTEM,
      currentDirectory: "/home/user",
      commandHistory: [],
      terminalLog: [],
      unlockedMissionIds: new Set(["recon-101"]),
      completedMissionIds: new Set(),
      activeMissionId: "recon-101",
      xp: 0,
      streakDays: 1,
      lastActiveDate: null,
      plots: buildInitialPlots(),
      toasts: [],
      events: [],
      selectedMissionId: null,
      // isCommandDeckMode intentionally left as-is — that's a UI
      // preference, not progress, so resetting progress shouldn't
      // silently flip the player back to a mode they didn't choose.
    });

    get().pushToast("info", "Progress reset. Starting fresh from Operation: Seedling.");
  },

  isMissionUnlocked: (missionId: string) =>
    get().unlockedMissionIds.has(missionId),
    }),
    {
      name: "firefly-game-state",
      storage: {
        getItem: (key: string): StorageValue<PersistedState> | null => {
          if (typeof window === "undefined") return null;
          const raw = localStorage.getItem(key);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          return deserializeSets(parsed) as StorageValue<PersistedState>;
        },
        setItem: (key: string, value: StorageValue<PersistedState>): void => {
          if (typeof window === "undefined") return;
          localStorage.setItem(key, JSON.stringify(serializeSets(value)));
        },
        removeItem: (key: string): void => {
          if (typeof window === "undefined") return;
          localStorage.removeItem(key);
        },
      },
      // only persist long-lived progression data; skip ephemeral UI state
      // (toasts, selected panel, current directory) so reloads start clean.
      partialize: (state) => ({
        unlockedMissionIds: state.unlockedMissionIds,
        completedMissionIds: state.completedMissionIds,
        activeMissionId: state.activeMissionId,
        xp: state.xp,
        streakDays: state.streakDays,
        lastActiveDate: state.lastActiveDate,
        plots: state.plots,
        isCommandDeckMode: state.isCommandDeckMode,
        drafts: state.drafts,
        draftCommands: state.draftCommands,
        hiddenMissionIds: state.hiddenMissionIds,
      }),
      // Bump this whenever the mission registry's shape changes in a way
      // that could leave an old save inconsistent (new missions added,
      // mission ids renamed/removed, etc). `migrate` then reconciles the
      // restored state against the CURRENT mission list so things like
      // "a mission added after this save was created shows up unlocked
      // and fully grown despite never being played" can't happen.
      version: 3,
      migrate: (persistedState: unknown, _fromVersion: number): PersistedState => {
        const old = (persistedState ?? {}) as Partial<PersistedState>;

        const completedMissionIds = old.completedMissionIds instanceof Set
          ? old.completedMissionIds
          : new Set<string>();

        // Recompute unlocks from scratch using the CURRENT mission graph,
        // rather than trusting whatever was previously saved. A mission
        // that didn't exist when the save was created can never have been
        // legitimately unlocked, so this naturally excludes it unless its
        // prerequisites are genuinely satisfied.
        const unlockedMissionIds = new Set<string>(["recon-101"]);
        let changed = true;
        while (changed) {
          changed = false;
          MISSION_TREE.forEach((m) => {
            if (unlockedMissionIds.has(m.id)) return;
            if (m.prerequisites.every((p) => completedMissionIds.has(p))) {
              unlockedMissionIds.add(m.id);
              changed = true;
            }
          });
        }

        // Rebuild plots: keep growth data for missions that still exist,
        // and create fresh seed-stage plots for any mission the old save
        // never knew about (this is the fix for new missions appearing
        // already-grown or active when they were never actually played).
        const oldPlots = old.plots ?? {};
        const plots: Record<string, PlotGrowth> = {};
        MISSION_TREE.forEach((mission) => {
          const existing = oldPlots[mission.id];
          if (existing && completedMissionIds.has(mission.id)) {
            plots[mission.id] = existing;
          } else if (existing && unlockedMissionIds.has(mission.id)) {
            plots[mission.id] = existing;
          } else {
            plots[mission.id] = {
              nodeId: mission.id,
              stage: "seed",
              progress: 0,
              isOvergrown: false,
              lastPracticedAt: Date.now(),
              gridX: mission.treeX,
              gridY: mission.treeY,
            };
          }
        });

        // An active mission that's locked, completed, or no longer exists
        // is invalid — fall back to the first available unlocked-but-not-
        // completed mission, or null if everything is done.
        const activeMissionId =
          old.activeMissionId &&
          unlockedMissionIds.has(old.activeMissionId) &&
          !completedMissionIds.has(old.activeMissionId)
            ? old.activeMissionId
            : MISSION_TREE.find(
                (m) =>
                  unlockedMissionIds.has(m.id) && !completedMissionIds.has(m.id)
              )?.id ?? null;

        // Re-validate restored drafts against the CURRENT mission registry —
        // a draft that referenced a prerequisite which has since been
        // removed (or that now collides with a newly-added real mission id)
        // should surface that as a fresh validation issue, not silently
        // keep stale issues from whenever it was last saved.
        const oldDrafts = Array.isArray(old.drafts) ? old.drafts : [];
        const drafts: DraftMission[] = oldDrafts.map((draft) => {
          const otherMissions = [
            ...MISSION_TREE,
            ...oldDrafts
              .filter((d) => d.draftId !== draft.draftId)
              .map((d) => d.mission),
          ];
          return {
            ...draft,
            validationIssues: collectValidationIssues(
              draft.mission,
              otherMissions
            ),
          };
        });

        const draftCommands: DraftCommand[] = Array.isArray(old.draftCommands)
          ? old.draftCommands
          : [];

        const hiddenMissionIds =
          old.hiddenMissionIds instanceof Set
            ? old.hiddenMissionIds
            : new Set<string>();

        return {
          unlockedMissionIds,
          completedMissionIds,
          activeMissionId,
          xp: old.xp ?? 0,
          streakDays: old.streakDays ?? 1,
          lastActiveDate: old.lastActiveDate ?? null,
          plots,
          isCommandDeckMode: old.isCommandDeckMode ?? true,
          drafts,
          draftCommands,
          hiddenMissionIds,
        };
      },
    }
  )
);

// ----------------------------------------------------------------------------
// Decay check — call this periodically (e.g. from a top-level effect) to mark
// inactive plots as overgrown, encouraging the player to come back and
// practice. Exported standalone so it can be wired to an interval safely.
// ----------------------------------------------------------------------------

export const checkPlotDecay = () => {
  const state = useGameStore.getState();
  const now = Date.now();
  let changed = false;
  let anyNewlyOvergrown = false;

  const updatedPlots = { ...state.plots };
  Object.values(updatedPlots).forEach((plot) => {
    if (plot.stage === "seed") return; // nothing to decay yet
    const inactiveFor = now - plot.lastPracticedAt;
    const shouldBeOvergrown = inactiveFor > WEED_DECAY_MS;
    if (shouldBeOvergrown !== plot.isOvergrown) {
      updatedPlots[plot.nodeId] = { ...plot, isOvergrown: shouldBeOvergrown };
      changed = true;
      if (shouldBeOvergrown) anyNewlyOvergrown = true;
    }
  });

  if (changed) {
    useGameStore.setState({ plots: updatedPlots });
    if (anyNewlyOvergrown) {
      useGameStore.getState().pushEvent({ kind: "sound", sound: "weed-warning" });
      useGameStore
        .getState()
        .pushToast("warning", randomWeedWarning());
    }
  }
};
