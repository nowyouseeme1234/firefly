"use client";

import { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import { playSound } from "@/lib/sound";

export interface LevelUpAnnouncement {
  id: string;
  newLevel: number;
}

/**
 * Polls the store's event queue and converts each event into a side effect:
 * sound playback happens immediately, level-up events are surfaced as state
 * so a UI component can render a full-screen celebration animation.
 *
 * Polling (rather than subscribing to `events` directly via selector) avoids
 * re-rendering every consumer of useGameStore on every event push — only
 * this single hook instance re-runs the check.
 */
export function useGameEvents() {
  const [pendingLevelUp, setPendingLevelUp] = useState<LevelUpAnnouncement | null>(
    null
  );
  const checkedRef = useRef(false);

  useEffect(() => {
    // avoid double-consuming events on React strict-mode double-invoke
    if (checkedRef.current) return;
    checkedRef.current = true;

    const interval = setInterval(() => {
      const events = useGameStore.getState().consumeEvents();
      if (events.length === 0) return;

      events.forEach((event) => {
        try {
          if (event.kind === "sound" && event.sound) {
            playSound(event.sound);
          }
          if (event.kind === "level-up" && event.newLevel) {
            setPendingLevelUp({ id: event.id, newLevel: event.newLevel });
          }
          // "growth" events are consumed by FarmCanvas's own redraw effect
          // via the plots selector, so no action needed here — but the
          // event still gets cleared from the queue above.
        } catch {
          // a single bad event (e.g. a sound glitch) should never stop the
          // rest of the queue — or this interval — from continuing to work.
        }
      });
    }, 150);

    return () => clearInterval(interval);
  }, []);

  const dismissLevelUp = () => setPendingLevelUp(null);

  return { pendingLevelUp, dismissLevelUp };
}
