"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useGameStore } from "@/store/useGameStore";
import XpBar from "@/components/ui/XpBar";
import ToastStack from "@/components/ui/ToastStack";
import LevelUpOverlay from "@/components/ui/LevelUpOverlay";
import ResetConfirmDialog from "@/components/ui/ResetConfirmDialog";
import MissionDetailPanel from "@/components/skilltree/MissionDetailPanel";
import CommandDeck from "@/components/commanddeck/CommandDeck";
import TerminalWindow from "@/components/TerminalWindow";
import { useGameEvents } from "@/lib/useGameEvents";
import { setSoundMuted } from "@/lib/sound";

// Phaser touches window/canvas on import — load client-only, no SSR.
const FarmCanvas = dynamic(() => import("@/components/farm/FarmCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-lg border border-emerald-900/40 bg-[#0d1b1e] text-sm text-emerald-400/60">
      Growing your farm...
    </div>
  ),
});

export default function DashboardPage() {
  const isCommandDeckMode = useGameStore((s) => s.isCommandDeckMode);
  const toggleCommandDeckMode = useGameStore((s) => s.toggleCommandDeckMode);
  const resetGame = useGameStore((s) => s.resetGame);
  const { pendingLevelUp, dismissLevelUp } = useGameEvents();
  const [soundOn, setSoundOn] = useState(true);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundMuted(!next);
  };

  const handleConfirmReset = () => {
    resetGame();
    setIsResetDialogOpen(false);
  };

  return (
    <main className="flex h-screen w-full flex-col gap-3 bg-[#050505] p-4 text-zinc-200 md:p-6">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <XpBar />
        </div>
        <button
          onClick={handleToggleSound}
          aria-label={soundOn ? "Mute sound effects" : "Unmute sound effects"}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-800 bg-[#0a0e0e] text-lg text-zinc-400 transition-colors hover:border-cyan-500/40 hover:text-cyan-400"
        >
          {soundOn ? "🔊" : "🔇"}
        </button>
        <button
          onClick={() => setIsResetDialogOpen(true)}
          aria-label="Reset all progress"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-800 bg-[#0a0e0e] text-lg text-zinc-400 transition-colors hover:border-red-500/40 hover:text-red-400"
        >
          ⟲
        </button>
        <Link
          href="/editor"
          aria-label="Open mission editor"
          className="flex h-11 items-center justify-center rounded-lg border border-zinc-800 bg-[#0a0e0e] px-3 text-sm text-zinc-400 transition-colors hover:border-purple-500/40 hover:text-purple-300"
        >
          + Mission Editor
        </Link>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-[1fr_360px]">
        {/* Farm / skill tree visualization */}
        <div className="grid min-h-0 grid-rows-[1fr] gap-3 md:grid-cols-[1fr_280px] md:grid-rows-1">
          <div className="min-h-[300px]">
            <FarmCanvas />
          </div>
          <div className="min-h-[200px]">
            <MissionDetailPanel />
          </div>
        </div>

        {/* Command interface */}
        <div className="flex min-h-0 flex-col gap-2">
          <button
            onClick={toggleCommandDeckMode}
            className="self-end rounded-md border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-cyan-500/50 hover:text-cyan-400"
          >
            {isCommandDeckMode ? "Switch to Advanced Terminal" : "Switch to Command Deck"}
          </button>
          <div className="min-h-0 flex-1">
            {isCommandDeckMode ? <CommandDeck /> : <TerminalWindow />}
          </div>
        </div>
      </div>

      <ToastStack />
      <LevelUpOverlay announcement={pendingLevelUp} onDismiss={dismissLevelUp} />
      <ResetConfirmDialog
        isOpen={isResetDialogOpen}
        onConfirm={handleConfirmReset}
        onCancel={() => setIsResetDialogOpen(false)}
      />
    </main>
  );
}
