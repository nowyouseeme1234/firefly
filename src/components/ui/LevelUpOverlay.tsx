"use client";

import { useEffect, useState } from "react";
import type { LevelUpAnnouncement } from "@/lib/useGameEvents";

interface LevelUpOverlayProps {
  announcement: LevelUpAnnouncement | null;
  onDismiss: () => void;
}

const PARTICLE_COUNT = 14;

export default function LevelUpOverlay({
  announcement,
  onDismiss,
}: LevelUpOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!announcement) return;
    setIsVisible(true);

    const autoDismiss = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onDismiss, 300); // wait for fade-out transition
    }, 2600);

    return () => clearTimeout(autoDismiss);
  }, [announcement, onDismiss]);

  if (!announcement) return null;

  const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const angle = (i / PARTICLE_COUNT) * 360;
    const distance = 90 + Math.random() * 60;
    return { angle, distance, delay: Math.random() * 0.15 };
  });

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
      onClick={() => {
        setIsVisible(false);
        setTimeout(onDismiss, 300);
      }}
    >
      <div className="relative flex flex-col items-center">
        {/* radiating low-poly particles */}
        <div className="absolute left-1/2 top-1/2 h-0 w-0">
          {particles.map((p, i) => (
            <span
              key={i}
              className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-cyan-400"
              style={{
                transform: isVisible
                  ? `rotate(${p.angle}deg) translateY(-${p.distance}px) rotate(-${p.angle}deg)`
                  : "translate(0, 0)",
                opacity: isVisible ? 0 : 1,
                transition: `transform 1.1s cubic-bezier(0.16, 1, 0.3, 1) ${p.delay}s, opacity 1.1s ease-out ${p.delay}s`,
              }}
            />
          ))}
        </div>

        {/* central badge */}
        <div
          className={`relative flex h-36 w-36 items-center justify-center rounded-full border-4 border-cyan-400/60 bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 shadow-[0_0_60px_rgba(79,227,255,0.5)] transition-transform duration-500 ${
            isVisible ? "scale-100" : "scale-50"
          }`}
        >
          <div className="flex flex-col items-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
              Level
            </span>
            <span className="text-5xl font-black text-white">
              {announcement.newLevel}
            </span>
          </div>
        </div>

        <p className="mt-6 text-center text-lg font-bold text-zinc-100">
          Your skills just leveled up
        </p>
        <p className="mt-1 text-center text-sm text-cyan-300/80">
          Tap anywhere to continue
        </p>
      </div>
    </div>
  );
}
