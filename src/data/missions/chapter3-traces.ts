import type { MissionNode } from "@/types/game";

// ============================================================================
// CHAPTER 3 — TRACES
// A short two-mission arc introducing whoami and history. Ties back to the
// svc-backup account discovered in Chapter 1's credentials.txt, and ends on
// a deliberate twist: the player's own actions are logged too.
// ============================================================================

export const CHAPTER_3_MISSIONS: MissionNode[] = [
  {
    id: "identity-101",
    title: "Who Are You Really",
    codename: "Operation: Understory",
    tier: 8,
    prerequisites: ["permissions-101"],
    briefing:
      "You've been moving through this system for a while now. But every action you take happens as someone — some account. Before you go further, confirm exactly whose identity you're operating under. It might not be who you think.",
    commandsTaught: ["whoami"],
    objectives: [
      {
        id: "identity-101-whoami",
        description: "Check which account you're currently operating as.",
        command: "whoami",
        exampleCommand: "whoami",
        isComplete: false,
      },
    ],
    xpReward: 100,
    treeX: 35,
    treeY: 15.8,
  },
  {
    id: "audit-101",
    title: "The Audit Trail",
    codename: "Operation: Heartbeat",
    tier: 9,
    prerequisites: ["identity-101"],
    briefing:
      "Every command you've run on this system has been quietly recorded the entire time — yours included. history shows you that trail. It's a reminder: on a real system, nothing you do here is invisible. Review your own trail before you consider this operation clean.",
    commandsTaught: ["history"],
    objectives: [
      {
        id: "audit-101-history",
        description: "Review your own command history.",
        command: "history",
        exampleCommand: "history",
        isComplete: false,
      },
    ],
    xpReward: 125,
    treeX: 65,
    treeY: 6.0,
  },
];
