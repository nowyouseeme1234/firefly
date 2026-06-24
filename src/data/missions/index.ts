import type { MissionNode } from "@/types/game";
import { CHAPTER_1_MISSIONS } from "@/data/missions/chapter1-recon";
import { CHAPTER_2_MISSIONS } from "@/data/missions/chapter2-deeper-access";
import { CHAPTER_3_MISSIONS } from "@/data/missions/chapter3-traces";
import { COMMAND_SPECS } from "@/data/commands";

// ============================================================================
// MISSION REGISTRY
//
// TO ADD A NEW MISSION:
//   1. Either add it to an existing chapter file in src/data/missions/, or
//      create a new chapter file (e.g. chapter3-whatever.ts) exporting an
//      array of MissionNode, following the same shape as the existing ones.
//   2. Import and spread it into ALL_CHAPTERS below.
//   3. Run validateMissionRegistry() (called automatically below in dev) —
//      it will throw a clear error if something's wrong before the app
//      even renders, rather than failing silently or behaving strangely.
//
// Rules the validator enforces:
//   - every mission id is unique
//   - every prerequisite id refers to a mission that actually exists
//   - no mission lists itself as its own prerequisite (directly or in a
//     longer cycle)
//   - every objective's `command` exists in COMMAND_SPECS
//   - treeX/treeY are within the 0-100 canvas range
// ============================================================================

const ALL_CHAPTERS: MissionNode[][] = [
  CHAPTER_1_MISSIONS,
  CHAPTER_2_MISSIONS,
  CHAPTER_3_MISSIONS,
];

export const MISSION_TREE: MissionNode[] = ALL_CHAPTERS.flat();

export class MissionValidationError extends Error {}

export function validateMissionRegistry(missions: MissionNode[]): void {
  const idsSeen = new Set<string>();

  for (const mission of missions) {
    if (idsSeen.has(mission.id)) {
      throw new MissionValidationError(
        `Duplicate mission id "${mission.id}" — every mission needs a unique id.`
      );
    }
    idsSeen.add(mission.id);

    if (mission.treeX < 0 || mission.treeX > 100 || mission.treeY < 0 || mission.treeY > 100) {
      throw new MissionValidationError(
        `Mission "${mission.id}" has treeX/treeY outside the 0-100 range (got ${mission.treeX}, ${mission.treeY}).`
      );
    }

    if (mission.objectives.length === 0) {
      throw new MissionValidationError(
        `Mission "${mission.id}" has no objectives — every mission needs at least one.`
      );
    }

    for (const obj of mission.objectives) {
      if (!COMMAND_SPECS[obj.command]) {
        throw new MissionValidationError(
          `Mission "${mission.id}" objective "${obj.id}" references unknown command "${obj.command}". Add it to COMMAND_SPECS in src/data/commands.ts first.`
        );
      }
      if (!obj.exampleCommand || obj.exampleCommand.trim() === "") {
        throw new MissionValidationError(
          `Mission "${mission.id}" objective "${obj.id}" is missing exampleCommand — every objective must show players the literal command to run.`
        );
      }
    }
  }

  // prerequisite existence + cycle detection (DFS with recursion stack)
  const byId = new Map(missions.map((m) => [m.id, m]));

  for (const mission of missions) {
    for (const prereqId of mission.prerequisites) {
      if (!byId.has(prereqId)) {
        throw new MissionValidationError(
          `Mission "${mission.id}" lists prerequisite "${prereqId}", which doesn't exist.`
        );
      }
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  const detectCycle = (id: string, path: string[]): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      throw new MissionValidationError(
        `Circular prerequisite chain detected: ${[...path, id].join(" → ")}`
      );
    }
    visiting.add(id);
    const mission = byId.get(id);
    mission?.prerequisites.forEach((p) => detectCycle(p, [...path, id]));
    visiting.delete(id);
    visited.add(id);
  };

  missions.forEach((m) => detectCycle(m.id, []));
}

// Run validation eagerly in development so mistakes surface immediately at
// build/dev-server time rather than as confusing runtime behavior later.
// Wrapped in a check so it's a no-op in production bundles.
if (process.env.NODE_ENV !== "production") {
  validateMissionRegistry(MISSION_TREE);
}

/**
 * Same validation rules as validateMissionRegistry, but collects every
 * issue found instead of throwing on the first one. Used by the in-app
 * Mission Editor so a person filling out a form sees every problem at
 * once rather than fixing one error only to immediately hit the next.
 *
 * `candidate` is checked against `existingMissions` (e.g. the real
 * MISSION_TREE plus any other drafts) so prerequisite/uniqueness checks
 * are meaningful even though the candidate doesn't live in the registry.
 */
export function collectValidationIssues(
  candidate: MissionNode,
  existingMissions: MissionNode[],
  availableCommandSpecs: Record<string, unknown> = COMMAND_SPECS
): { field: string; message: string }[] {
  const issues: { field: string; message: string }[] = [];

  if (!candidate.id || candidate.id.trim() === "") {
    issues.push({ field: "id", message: "Mission id is required." });
  } else if (!/^[a-z0-9-]+$/.test(candidate.id)) {
    issues.push({
      field: "id",
      message: "Mission id should only use lowercase letters, numbers, and hyphens (e.g. 'recon-101').",
    });
  } else if (existingMissions.some((m) => m.id === candidate.id)) {
    issues.push({
      field: "id",
      message: `Mission id "${candidate.id}" is already used by another mission.`,
    });
  }

  if (!candidate.title.trim()) {
    issues.push({ field: "title", message: "Title is required." });
  }
  if (!candidate.codename.trim()) {
    issues.push({ field: "codename", message: "Codename is required." });
  }
  if (!candidate.briefing.trim()) {
    issues.push({ field: "briefing", message: "Briefing text is required." });
  }

  if (
    candidate.treeX < 0 ||
    candidate.treeX > 100 ||
    candidate.treeY < 0 ||
    candidate.treeY > 100
  ) {
    issues.push({
      field: "position",
      message: `treeX/treeY must both be between 0 and 100 (got ${candidate.treeX}, ${candidate.treeY}).`,
    });
  }

  if (candidate.xpReward <= 0) {
    issues.push({
      field: "xpReward",
      message: "XP reward should be a positive number.",
    });
  }

  for (const prereqId of candidate.prerequisites) {
    if (prereqId === candidate.id) {
      issues.push({
        field: "prerequisites",
        message: "A mission cannot list itself as its own prerequisite.",
      });
      continue;
    }
    if (!existingMissions.some((m) => m.id === prereqId)) {
      issues.push({
        field: "prerequisites",
        message: `Prerequisite "${prereqId}" doesn't match any existing mission id.`,
      });
    }
  }

  if (candidate.objectives.length === 0) {
    issues.push({
      field: "objectives",
      message: "At least one objective is required.",
    });
  }

  candidate.objectives.forEach((obj, idx) => {
    const label = `Objective ${idx + 1}`;
    if (!obj.description.trim()) {
      issues.push({ field: "objectives", message: `${label}: description is required.` });
    }
    if (!obj.command.trim()) {
      issues.push({ field: "objectives", message: `${label}: command is required.` });
    } else if (!availableCommandSpecs[obj.command]) {
      issues.push({
        field: "objectives",
        message: `${label}: "${obj.command}" isn't a recognized command. Valid commands: ${Object.keys(availableCommandSpecs).join(", ")}.`,
      });
    }
    if (!obj.exampleCommand.trim()) {
      issues.push({
        field: "objectives",
        message: `${label}: example command is required so players have something concrete to type.`,
      });
    }
  });

  return issues;
}

export const getMissionById = (id: string): MissionNode | undefined =>
  MISSION_TREE.find((m) => m.id === id);

export const getNextMissions = (completedIds: Set<string>): MissionNode[] =>
  MISSION_TREE.filter(
    (m) =>
      !completedIds.has(m.id) &&
      m.prerequisites.every((p) => completedIds.has(p))
  );

// re-export so existing imports of COMMAND_SPECS from "@/data/missions"
// keep working without every consumer needing to update its import path
export { COMMAND_SPECS, getCommandSpec } from "@/data/commands";
