import type { MissionNode } from "@/types/game";

// ============================================================================
// CHAPTER 2 — DEEPER ACCESS
// Builds on Chapter 1's basics with search-by-name, file previews, line
// counting, and permissions. Culminates in unlocking a permission-locked
// vault key that Chapter 1's commands alone couldn't reach.
// ============================================================================

export const CHAPTER_2_MISSIONS: MissionNode[] = [
  {
    id: "find-101",
    title: "Search the Whole System",
    codename: "Operation: Wildwood",
    tier: 5,
    prerequisites: ["cleanup-101"],
    briefing:
      "Sometimes you don't know which folder holds what you need. find searches every directory at once by name, so you never have to guess your way through a maze of folders again.",
    commandsTaught: ["find"],
    objectives: [
      {
        id: "find-101-vault",
        description: "Locate the vault key hidden somewhere in the system.",
        command: "find",
        requiredArg: "vault",
        exampleCommand: "find vault.key",
        isComplete: false,
      },
    ],
    xpReward: 100,
    treeX: 50,
    treeY: 45.1,
  },
  {
    id: "preview-101",
    title: "Skim Before You Commit",
    codename: "Operation: Canopy",
    tier: 6,
    prerequisites: ["find-101"],
    briefing:
      "Some logs run for thousands of lines. Reading the whole thing wastes time — head shows you the start, tail shows you the most recent entries. Use both to triage fast.",
    commandsTaught: ["head", "tail"],
    objectives: [
      {
        id: "preview-101-head",
        description: "Preview the first lines of access.log.",
        command: "head",
        requiredArg: "access.log",
        exampleCommand: "head /logs/access.log",
        isComplete: false,
      },
      {
        id: "preview-101-tail",
        description: "Preview the most recent lines of access.log.",
        command: "tail",
        requiredArg: "access.log",
        exampleCommand: "tail /logs/access.log",
        isComplete: false,
      },
    ],
    xpReward: 100,
    treeX: 30,
    treeY: 35.3,
  },
  {
    id: "count-101",
    title: "How Big Is the Evidence",
    codename: "Operation: Heartwood",
    tier: 6,
    prerequisites: ["find-101"],
    briefing:
      "Before you report a finding, know its scale. wc counts lines in a file — useful for confirming how many login attempts, errors, or entries you're actually dealing with.",
    commandsTaught: ["wc"],
    objectives: [
      {
        id: "count-101-wc",
        description: "Count how many lines are in access.log.",
        command: "wc",
        requiredArg: "access.log",
        exampleCommand: "wc /logs/access.log",
        isComplete: false,
      },
    ],
    xpReward: 100,
    treeX: 70,
    treeY: 35.3,
  },
  {
    id: "permissions-101",
    title: "Unlocking the Vault",
    codename: "Operation: Old Growth",
    tier: 7,
    prerequisites: ["preview-101", "count-101"],
    briefing:
      "The vault key you found earlier has no read permission at all — not even for its owner. This is common when files are quarantined after a security incident. chmod restores access. Set it to 644 (owner read/write, everyone else read-only) and extract the key.",
    commandsTaught: ["chmod"],
    objectives: [
      {
        id: "permissions-101-chmod",
        description: "Grant read permission on vault.key using mode 644.",
        command: "chmod",
        requiredArg: "644",
        requiredArg2: "vault.key",
        exampleCommand: "chmod 644 /etc/config/backup/vault.key",
        isComplete: false,
      },
      {
        id: "permissions-101-cat",
        description: "Read the now-unlocked vault key.",
        command: "cat",
        requiredArg: "vault.key",
        exampleCommand: "cat /etc/config/backup/vault.key",
        isComplete: false,
      },
    ],
    xpReward: 250,
    treeX: 50,
    treeY: 25.6,
  },
];
