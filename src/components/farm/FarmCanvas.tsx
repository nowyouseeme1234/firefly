"use client";

import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { FarmScene } from "@/components/farm/FarmScene";
import { useGameStore, checkPlotDecay } from "@/store/useGameStore";

const PIXELS_PER_TIER = 140; // vertical space given to each tier of missions
const MIN_CANVAS_HEIGHT = 600;

export default function FarmCanvas() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  const plots = useGameStore((s) => s.plots);
  const unlockedMissionIds = useGameStore((s) => s.unlockedMissionIds);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const activeMissionId = useGameStore((s) => s.activeMissionId);
  const setActiveMission = useGameStore((s) => s.setActiveMission);
  // re-render whenever drafts change so a newly-live preview mission shows
  // up on the farm canvas immediately, without needing a page reload
  const drafts = useGameStore((s) => s.drafts);
  const hiddenMissionIds = useGameStore((s) => s.hiddenMissionIds);

  // periodic weed-decay check
  useEffect(() => {
    const interval = setInterval(checkPlotDecay, 1000 * 60 * 5);
    return () => clearInterval(interval);
  }, []);

  const computeCanvasHeight = () => {
    const effectiveMissions = useGameStore.getState().getEffectiveMissionTree();
    const tierCount = new Set(effectiveMissions.map((m) => m.tier)).size;
    return Math.max(MIN_CANVAS_HEIGHT, tierCount * PIXELS_PER_TIER);
  };

  // mount Phaser once
  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const canvasHeight = computeCanvasHeight();

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth,
      height: canvasHeight,
      transparent: true,
      scene: [FarmScene],
      scale: {
        // Width still adapts to the container on resize, but height is
        // driven by content (see computeCanvasHeight) so the canvas can be
        // taller than the visible viewport — the wrapper div scrolls to
        // reveal the rest, rather than Phaser cramming every tier into a
        // fixed height as more missions get added.
        mode: Phaser.Scale.NONE,
        autoCenter: Phaser.Scale.NO_CENTER,
      },
      // We never use Phaser's own sound system (all sound effects in this
      // app go through our own lightweight Web Audio code in lib/sound.ts).
      // Without this, Phaser boots its own internal WebAudioSoundManager —
      // and therefore its own AudioContext — purely as a side effect of
      // existing. That context gets auto-suspended/resumed by Phaser on
      // tab visibility changes, and during Turbopack's dev-mode hot reload
      // (which destroys and recreates the Phaser game instance), that
      // internal resume/suspend call can fire against a context the
      // browser already closed — producing "Cannot resume/suspend a closed
      // AudioContext" even though none of our own code touches it.
      // Disabling Phaser's audio subsystem entirely removes that context.
      audio: {
        noAudio: true,
      },
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    const effectiveMissions = useGameStore.getState().getEffectiveMissionTree();

    game.scene.start("FarmScene", {
      missions: effectiveMissions,
      plots: useGameStore.getState().plots,
      unlockedMissionIds: useGameStore.getState().unlockedMissionIds,
      completedMissionIds: useGameStore.getState().completedMissionIds,
      activeMissionId: useGameStore.getState().activeMissionId,
      onPlotSelected: (missionId: string) => setActiveMission(missionId),
    });

    // keep canvas width in sync with the wrapper's width on window resize,
    // while leaving height alone (height only changes when content changes)
    const handleResize = () => {
      if (!containerRef.current || !gameRef.current) return;
      gameRef.current.scale.resize(
        containerRef.current.clientWidth,
        gameRef.current.scale.height
      );
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      game.destroy(true);
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // re-sync scene data whenever relevant store slices change
  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    const scene = game.scene.getScene("FarmScene") as FarmScene | null;
    if (!scene || !scene.scene.isActive()) return;

    const effectiveMissions = useGameStore.getState().getEffectiveMissionTree();

    // content may have grown (new mission added) — resize the canvas
    // height to fit before redrawing, so new nodes aren't cut off
    const newHeight = computeCanvasHeight();
    if (game.scale.height !== newHeight && containerRef.current) {
      game.scale.resize(containerRef.current.clientWidth, newHeight);
    }

    // restart with fresh data to redraw — simple + reliable for this scope
    scene.scene.restart({
      missions: effectiveMissions,
      plots,
      unlockedMissionIds,
      completedMissionIds,
      activeMissionId,
      onPlotSelected: (missionId: string) => setActiveMission(missionId),
    });
  }, [
    plots,
    unlockedMissionIds,
    completedMissionIds,
    activeMissionId,
    drafts,
    hiddenMissionIds,
    setActiveMission,
  ]);

  return (
    <div
      ref={wrapperRef}
      className="h-full w-full overflow-y-auto overflow-x-hidden rounded-lg border border-emerald-900/40 bg-[#0d1b1e]"
    >
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
