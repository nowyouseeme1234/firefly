"use client";

import { useEffect } from "react";
import { useGameStore } from "@/store/useGameStore";

const TOAST_STYLES: Record<string, string> = {
  success: "border-green-500/40 bg-green-500/10 text-green-300",
  encouragement: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",
  warning: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300",
  info: "border-zinc-700 bg-zinc-800/60 text-zinc-300",
};

export default function ToastStack() {
  const toasts = useGameStore((s) => s.toasts);
  const dismissToast = useGameStore((s) => s.dismissToast);

  useEffect(() => {
    if (toasts.length === 0) return;
    const oldest = toasts[0];
    const timer = setTimeout(() => dismissToast(oldest.id), 4000);
    return () => clearTimeout(timer);
  }, [toasts, dismissToast]);

  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto rounded-md border px-4 py-2.5 text-sm font-medium shadow-lg backdrop-blur-sm ${TOAST_STYLES[toast.type]}`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}
