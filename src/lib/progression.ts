import type { GrowthStage } from "@/types/game";

/** XP required to reach a given level, Duolingo-style increasing curve. */
export const xpForLevel = (level: number): number => {
  return Math.floor(100 * Math.pow(level, 1.5));
};

export const levelFromXp = (xp: number): number => {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) {
    level++;
  }
  return level;
};

export const xpProgressInLevel = (
  xp: number
): { current: number; needed: number; percent: number } => {
  const level = levelFromXp(xp);
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  const current = xp - floor;
  const needed = ceil - floor;
  return {
    current,
    needed,
    percent: Math.min(100, Math.round((current / needed) * 100)),
  };
};

/** Maps mission completion ratio (0-1) for a single node to a growth stage. */
export const growthStageFromProgress = (
  progressPercent: number,
  isComplete: boolean,
  offshootCount: number
): GrowthStage => {
  if (!isComplete) {
    if (progressPercent <= 0) return "seed";
    if (progressPercent < 50) return "sprout";
    return "sapling";
  }
  if (offshootCount >= 4) return "forest";
  if (offshootCount >= 2) return "grove";
  return "tree";
};

const ENCOURAGEMENT_BANK: string[] = [
  "Nice work — your skills are taking root.",
  "Another command mastered. Keep watering this habit.",
  "You're growing faster than you think.",
  "That's progress. The forest starts with one seed.",
  "Solid recon. A real operative checks every corner.",
  "You just leveled up your instincts.",
  "Consistency beats speed. You're doing this right.",
  "Your farm — and your skills — are thriving.",
];

export const randomEncouragement = (): string =>
  ENCOURAGEMENT_BANK[Math.floor(Math.random() * ENCOURAGEMENT_BANK.length)];

const WEED_WARNINGS: string[] = [
  "Weeds are creeping into your unused plots. Practice keeps them clear.",
  "It's been a while — some of your skills are getting overgrown.",
  "Untended plots attract weeds. A quick review will fix that.",
];

export const randomWeedWarning = (): string =>
  WEED_WARNINGS[Math.floor(Math.random() * WEED_WARNINGS.length)];
