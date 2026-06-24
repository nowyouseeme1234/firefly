import type { MissionNode } from "@/types/game";

// ============================================================================
// CHAPTER 1 — RECON BASICS
// The original five-mission arc: look around, move, read, search, breach.
// ============================================================================

export const CHAPTER_1_MISSIONS: MissionNode[] = [
  {
    id: "recon-101",
    title: "First Steps",
    codename: "Operation: Seedling",
    tier: 0,
    prerequisites: [],
    briefing:
      "Welcome, operative. Before you breach anything, you need to know how to look around and move through a system without getting lost. This is reconnaissance basics.",
    commandsTaught: ["pwd", "ls"],
    objectives: [
      {
        id: "recon-101-pwd",
        description: "Check your current location.",
        command: "pwd",
        exampleCommand: "pwd",
        isComplete: false,
      },
      {
        id: "recon-101-ls",
        description: "Scan the current directory.",
        command: "ls",
        exampleCommand: "ls",
        isComplete: false,
      },
    ],
    xpReward: 50,
    treeX: 50,
    treeY: 94.0,
  },
  {
    id: "recon-102",
    title: "Finding Your Way",
    codename: "Operation: Sprout",
    tier: 1,
    prerequisites: ["recon-101"],
    briefing:
      "Good. Now you need to actually move. The target's file system has folders within folders — logs, admin records, configs. Learn to navigate between them with confidence.",
    commandsTaught: ["cd"],
    objectives: [
      {
        id: "recon-102-cd-logs",
        description: "Move into the /logs directory.",
        command: "cd",
        requiredArg: "logs",
        exampleCommand: "cd /logs",
        isComplete: false,
      },
      {
        id: "recon-102-cd-root",
        description: "Return to the root directory.",
        command: "cd",
        requiredArg: "/",
        exampleCommand: "cd /",
        isComplete: false,
      },
    ],
    xpReward: 75,
    treeX: 28,
    treeY: 84.2,
  },
  {
    id: "file-access-101",
    title: "Reading the Files",
    codename: "Operation: Sapling",
    tier: 1,
    prerequisites: ["recon-101"],
    briefing:
      "Knowing where files are isn't enough — you need to read what's inside them. This is where real intel starts showing up: logs, notes, leftover credentials.",
    commandsTaught: ["cat"],
    objectives: [
      {
        id: "file-access-101-readme",
        description: "Read the welcome file.",
        command: "cat",
        requiredArg: "readme.txt",
        exampleCommand: "cat /home/user/readme.txt",
        isComplete: false,
      },
      {
        id: "file-access-101-syslog",
        description: "Read the system log.",
        command: "cat",
        requiredArg: "system.log",
        exampleCommand: "cat /logs/system.log",
        isComplete: false,
      },
    ],
    xpReward: 75,
    treeX: 72,
    treeY: 84.2,
  },
  {
    id: "search-101",
    title: "Needle in a Haystack",
    codename: "Operation: Young Tree",
    tier: 2,
    prerequisites: ["recon-102", "file-access-101"],
    briefing:
      "Logs can be huge. Real operatives don't read every line — they search for what matters. Use grep to pull exactly the evidence you need.",
    commandsTaught: ["grep"],
    objectives: [
      {
        id: "search-101-grep-fail",
        description: "Search system.log for failed login attempts (AUTH_FAIL).",
        command: "grep",
        requiredArg: "AUTH_FAIL",
        exampleCommand: "grep AUTH_FAIL system.log",
        isComplete: false,
      },
    ],
    xpReward: 100,
    treeX: 50,
    treeY: 74.4,
  },
  {
    id: "breach-101",
    title: "The Admin Folder",
    codename: "Operation: Firefly",
    tier: 3,
    prerequisites: ["search-101"],
    briefing:
      "This is the mission you were sent here for. The /admin directory holds credentials left behind during a system migration. Navigate there, scan it, and extract what you find.",
    commandsTaught: ["cd", "ls", "cat"],
    objectives: [
      {
        id: "breach-101-cd-admin",
        description: "Move into the /admin directory.",
        command: "cd",
        requiredArg: "admin",
        exampleCommand: "cd /admin",
        isComplete: false,
      },
      {
        id: "breach-101-ls-admin",
        description: "Scan the /admin directory contents.",
        command: "ls",
        exampleCommand: "ls",
        isComplete: false,
      },
      {
        id: "breach-101-cat-creds",
        description: "Read credentials.txt to extract the access details.",
        command: "cat",
        requiredArg: "credentials.txt",
        exampleCommand: "cat credentials.txt",
        isComplete: false,
      },
    ],
    xpReward: 200,
    treeX: 50,
    treeY: 64.7,
  },
  {
    id: "cleanup-101",
    title: "Covering Ground",
    codename: "Operation: Grove",
    tier: 4,
    prerequisites: ["breach-101"],
    briefing:
      "One mission complete is good. A real practice is consistent. Keep returning, keep running commands, and your skills — like a well-tended farm — will keep growing instead of being overrun by weeds.",
    commandsTaught: ["help"],
    objectives: [
      {
        id: "cleanup-101-help",
        description: "Review everything you've learned so far.",
        command: "help",
        exampleCommand: "help",
        isComplete: false,
      },
    ],
    xpReward: 150,
    treeX: 50,
    treeY: 54.9,
  },
];
