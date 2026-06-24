// ============================================================================
// CORE GAME TYPES
// ============================================================================

export type GrowthStage =
  | "seed"
  | "sprout"
  | "sapling"
  | "tree"
  | "grove" // tree has produced 2-3 offshoot trees
  | "forest"; // full mission-line completed, dense canopy

export interface PlotGrowth {
  /** unique id, matches the SkillNode id this plot represents */
  nodeId: string;
  stage: GrowthStage;
  /** 0-100, progress toward the NEXT stage */
  progress: number;
  /** if true, weeds are creeping in because the player hasn't practiced */
  isOvergrown: boolean;
  /** timestamp (ms) of last practice activity on this node, used for decay */
  lastPracticedAt: number;
  /** grid position in the farm scene */
  gridX: number;
  gridY: number;
}

// ----------------------------------------------------------------------------
// VIRTUAL FILE SYSTEM (unchanged contract from before, kept for the engine)
// ----------------------------------------------------------------------------

export interface VirtualFile {
  type: "file";
  name: string;
  content: string;
  permissions: string;
  size: number;
}

export interface VirtualDirectory {
  type: "directory";
  name: string;
  children: Record<string, VirtualFile | VirtualDirectory>;
}

export type VirtualNode = VirtualFile | VirtualDirectory;

// ----------------------------------------------------------------------------
// COMMAND DECK (beginner-friendly command builder)
// ----------------------------------------------------------------------------

export interface CommandArgSpec {
  id: string;
  label: string;
  placeholder: string;
  /** if provided, render as a dropdown of these instead of free text */
  options?: string[];
  required: boolean;
}

export interface CommandSpec {
  id: string; // e.g. "ls", "cd", "cat"
  verb: string; // display label, e.g. "List Files"
  description: string;
  icon: "scan" | "move" | "read" | "clear" | "help" | "search" | "lock" | "find" | "count";
  syntax: string; // e.g. "ls [path]"
  args: CommandArgSpec[];
  /** flavor text shown in command deck card */
  flavor: string;
}

// ----------------------------------------------------------------------------
// MISSIONS (skill tree nodes)
// ----------------------------------------------------------------------------

export type MissionStatus = "locked" | "available" | "in-progress" | "complete";

export interface MissionObjectiveCheck {
  id: string;
  description: string;
  /** command id that must run, e.g. "ls" */
  command: string;
  /** optional: required argument substring, e.g. target path */
  requiredArg?: string;
  /** a second required argument substring, for two-arg commands like grep */
  requiredArg2?: string;
  /** the exact command a player could type to satisfy this objective,
   * shown verbatim in the UI so beginners always have a concrete example */
  exampleCommand: string;
  isComplete: boolean;
}

export interface MissionNode {
  id: string;
  title: string;
  codename: string; // e.g. "Operation: Firefly"
  tier: number; // depth in the skill tree, 0 = root
  /** ids of missions that must be complete before this unlocks */
  prerequisites: string[];
  briefing: string;
  commandsTaught: string[]; // command ids introduced/required in this mission
  objectives: MissionObjectiveCheck[];
  xpReward: number;
  /** position in the skill tree UI (percentage-based, 0-100) */
  treeX: number;
  treeY: number;
}

// ----------------------------------------------------------------------------
// DRAFT MISSIONS — built in the in-app Mission Editor, not yet copied into a
// permanent chapter file. A draft is the same shape as a MissionNode (so it
// can be merged straight into the live game for playtesting) plus editor-only
// metadata for tracking validation state and whether it's currently "live".
// ----------------------------------------------------------------------------

export interface DraftValidationIssue {
  field: string;
  message: string;
}

export interface DraftMission {
  /** a local-only id distinct from mission.id, stable across edits so the
   * editor can track "this is draft #3" even if the player changes its
   * mission id mid-edit */
  draftId: string;
  mission: MissionNode;
  /** when true, this draft is merged into the live MISSION_TREE so it can
   * be played/tested immediately in the farm and command deck */
  isLiveForPreview: boolean;
  validationIssues: DraftValidationIssue[];
}

// ----------------------------------------------------------------------------
// DRAFT COMMANDS — a brand new command defined in the Mission Editor, not
// yet wired into commands.ts or given real behavior in executeCommand.
// Unlike DraftMission, a draft command's BEHAVIOR can't be live-previewed,
// since behavior is logic (a switch case), not data — only its presence in
// the Command Deck and validator's accepted-command list can be previewed.
// ----------------------------------------------------------------------------

export interface DraftCommand {
  draftCommandId: string;
  spec: CommandSpec;
  /** when true, this command is added to the validator's accepted list and
   * appears as a button in the Command Deck — but running it will show a
   * "not implemented yet" message, since real behavior requires editing
   * executeCommand in the store by hand. */
  isLiveForPreview: boolean;
}

// ----------------------------------------------------------------------------
// PLAYER PROGRESSION
// ----------------------------------------------------------------------------

export interface PlayerProgress {
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string | null; // ISO date string, for streak tracking
  unlockedMissions: Set<string>;
  completedMissions: Set<string>;
  currentMissionId: string | null;
}

export interface ToastMessage {
  id: string;
  type: "success" | "encouragement" | "warning" | "info";
  message: string;
}

// ----------------------------------------------------------------------------
// TERMINAL LOG — single source of truth for "what was typed and what came
// back", shared between the Command Deck and the raw Advanced Mode terminal
// so switching between the two never loses history.
// ----------------------------------------------------------------------------

export interface TerminalLogEntry {
  id: string;
  /** working directory the command ran from, used to render the prompt */
  cwdAtPrompt: string;
  /** the raw command string, e.g. "cat credentials.txt" */
  command: string;
  /** output lines, ANSI color codes included (terminal strips/keeps as needed) */
  output: string[];
}

// ----------------------------------------------------------------------------
// GAME EVENTS — fire-and-consume signals for side-effecting UI (sound, anim)
// The store appends events; the UI layer (a hook) consumes and clears them.
// This keeps audio/animation concerns out of the store itself.
// ----------------------------------------------------------------------------

export type SoundCue =
  | "objective-complete"
  | "mission-complete"
  | "level-up"
  | "streak-up"
  | "plot-grow"
  | "weed-warning"
  | "click";

export interface GameEvent {
  id: string;
  kind: "sound" | "level-up" | "growth";
  /** for kind === "sound" */
  sound?: SoundCue;
  /** for kind === "level-up" */
  newLevel?: number;
  /** for kind === "growth", which plot just advanced a stage */
  missionId?: string;
  newStage?: GrowthStage;
}
