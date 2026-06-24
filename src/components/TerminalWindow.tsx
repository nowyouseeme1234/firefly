"use client";

import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { useGameStore } from "@/store/useGameStore";
import { getMissionById } from "@/data/missions";
import type { TerminalLogEntry } from "@/types/game";
import "@xterm/xterm/css/xterm.css";

const PROMPT_COLOR = "\x1b[1;32m";
const RESET = "\x1b[0m";
const DIR_COLOR = "\x1b[1;36m";

export default function TerminalWindow() {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const lineBufferRef = useRef<string>("");

  // tracks how many entries from terminalLog we've already rendered, so the
  // replay effect only prints *new* ones (e.g. ones added via Command Deck)
  // instead of re-printing the whole history every render.
  const renderedCountRef = useRef(0);

  const executeCommand = useGameStore((state) => state.executeCommand);
  const currentDirectory = useGameStore((state) => state.currentDirectory);
  const terminalLog = useGameStore((state) => state.terminalLog);
  const activeMissionId = useGameStore((state) => state.activeMissionId);
  const currentDirRef = useRef(currentDirectory);

  const mission = activeMissionId ? getMissionById(activeMissionId) : undefined;
  const nextObjective = mission?.objectives.find((o) => !o.isComplete);
  const [isHintRevealed, setIsHintRevealed] = useState(false);

  useEffect(() => {
    setIsHintRevealed(false);
  }, [nextObjective?.id]);

  useEffect(() => {
    currentDirRef.current = currentDirectory;
  }, [currentDirectory]);

  const writePrompt = (term: Terminal, cwd?: string) => {
    term.write(
      `\r\n${PROMPT_COLOR}root@firefly${RESET}:${DIR_COLOR}${cwd ?? currentDirRef.current}${RESET}$ `
    );
  };

  const writeLogEntry = (term: Terminal, entry: TerminalLogEntry) => {
    term.write(
      `\r\n${PROMPT_COLOR}root@firefly${RESET}:${DIR_COLOR}${entry.cwdAtPrompt}${RESET}$ ${entry.command}`
    );
    entry.output.forEach((line) => {
      term.write(`\r\n${line}`);
    });
  };

  // ----------------------------------------------------------------------
  // Mount: create the terminal once
  // ----------------------------------------------------------------------
  useEffect(() => {
    if (!containerRef.current || terminalRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: "block",
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontSize: 14,
      lineHeight: 1.4,
      theme: {
        background: "#0a0a0a",
        foreground: "#39ff88",
        cursor: "#00f0ff",
        cursorAccent: "#0a0a0a",
        selectionBackground: "#1a3a3a",
        black: "#0a0a0a",
        red: "#ff4757",
        green: "#39ff88",
        yellow: "#fbff39",
        blue: "#39c5ff",
        magenta: "#ff39e0",
        cyan: "#00f0ff",
        white: "#e8fff5",
        brightBlack: "#1a1a1a",
        brightRed: "#ff6b81",
        brightGreen: "#5cffa3",
        brightYellow: "#fcff70",
        brightBlue: "#6ed6ff",
        brightMagenta: "#ff6be8",
        brightCyan: "#5cf6ff",
        brightWhite: "#ffffff",
      },
      allowTransparency: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    terminalRef.current = term;
    fitAddonRef.current = fitAddon;

    term.writeln("\x1b[1;36m╔══════════════════════════════════════════╗\x1b[0m");
    term.writeln("\x1b[1;36m║   FIREFLY TERMINAL — ADVANCED MODE       ║\x1b[0m");
    term.writeln("\x1b[1;36m╚══════════════════════════════════════════╝\x1b[0m");
    term.writeln("\x1b[2mType 'help' for available commands.\x1b[0m");

    // replay everything that already happened — including commands run via
    // the Command Deck before switching to this view.
    const existingLog = useGameStore.getState().terminalLog;
    existingLog.forEach((entry) => writeLogEntry(term, entry));
    renderedCountRef.current = existingLog.length;

    writePrompt(term);

    const handleData = (data: string) => {
      const code = data.charCodeAt(0);

      if (code === 13) {
        const cmd = lineBufferRef.current;
        lineBufferRef.current = "";

        const output = executeCommand(cmd);

        if (output.length === 1 && output[0] === "__CLEAR__") {
          term.clear();
          renderedCountRef.current = useGameStore.getState().terminalLog.length;
          writePrompt(term);
          return;
        }

        // the store already appended this command+output to terminalLog;
        // mark it as rendered here directly (rather than waiting for the
        // sync effect below) so we don't double-print it.
        for (const line of output) {
          term.write(`\r\n${line}`);
        }
        renderedCountRef.current = useGameStore.getState().terminalLog.length;

        writePrompt(term);
        return;
      }

      if (code === 127) {
        if (lineBufferRef.current.length > 0) {
          lineBufferRef.current = lineBufferRef.current.slice(0, -1);
          term.write("\b \b");
        }
        return;
      }

      if (code === 3) {
        lineBufferRef.current = "";
        term.write("^C");
        writePrompt(term);
        return;
      }

      if (code >= 32 && code <= 126) {
        lineBufferRef.current += data;
        term.write(data);
      }
    };

    const dataDisposable = term.onData(handleData);

    const handleResize = () => fitAddonRef.current?.fit();
    window.addEventListener("resize", handleResize);

    const resizeObserver = new ResizeObserver(() => {
      fitAddonRef.current?.fit();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      dataDisposable.dispose();
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
      term.dispose();
      terminalRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----------------------------------------------------------------------
  // Sync: print any log entries added since we last rendered — this is what
  // makes commands run via the Command Deck show up here too, live, without
  // needing to remount the terminal.
  // ----------------------------------------------------------------------
  useEffect(() => {
    const term = terminalRef.current;
    if (!term) return;

    // a shrink means the log was cleared (the `clear` command) — wipe and
    // reset our counter rather than trying to diff against a smaller array.
    if (terminalLog.length < renderedCountRef.current) {
      renderedCountRef.current = terminalLog.length;
      return;
    }

    const newEntries = terminalLog.slice(renderedCountRef.current);
    if (newEntries.length === 0) return;

    // erase the dangling prompt line before printing new entries, then
    // redraw it after, so output doesn't appear mid-prompt.
    term.write("\r\x1b[K");
    newEntries.forEach((entry) => writeLogEntry(term, entry));
    renderedCountRef.current = terminalLog.length;
    writePrompt(term);
    // re-draw whatever the user had half-typed, if anything
    if (lineBufferRef.current) term.write(lineBufferRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminalLog]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-cyan-900/40 bg-[#0a0a0a] shadow-[0_0_30px_-5px_rgba(0,240,255,0.15)]">
      <div className="flex items-center gap-2 border-b border-cyan-900/40 bg-[#0f0f0f] px-4 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-500/80" />
        <span className="ml-2 text-xs font-medium tracking-wide text-cyan-400/70">
          secure-shell — advanced mode
        </span>
      </div>

      {nextObjective && (
        <div className="border-b border-yellow-500/20 bg-yellow-500/5 px-4 py-2">
          <span className="text-xs text-yellow-400/90">
            Next: {nextObjective.description}{" "}
          </span>
          <button
            onClick={() => setIsHintRevealed((prev) => !prev)}
            className="rounded border border-yellow-500/30 bg-yellow-500/10 px-1.5 py-0.5 font-mono text-xs text-yellow-300 transition-colors hover:bg-yellow-500/20"
          >
            {isHintRevealed
              ? nextObjective.exampleCommand
              : nextObjective.exampleCommand.split(" ")[0]}
            {!isHintRevealed && (
              <span className="ml-1.5 text-yellow-400/60">(tap to reveal)</span>
            )}
          </button>
        </div>
      )}

      <div ref={containerRef} className="min-h-0 flex-1 px-3 py-2" />
    </div>
  );
}
