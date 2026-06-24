import type { CommandSpec } from "@/types/game";

// ============================================================================
// COMMAND SPECS — used by the Command Deck UI to render friendly buttons/forms
// instead of forcing beginners to type raw syntax from day one. Also used to
// validate that every mission objective references a real command.
//
// TO ADD A NEW COMMAND:
//   1. Add an entry here describing it (this powers the Command Deck UI).
//   2. Add a matching `case` in `executeCommand` inside
//      src/store/useGameStore.ts that implements its actual behavior.
//   3. Reference its `id` in any mission objective's `command` field.
// ============================================================================

export const COMMAND_SPECS: Record<string, CommandSpec> = {
  pwd: {
    id: "pwd",
    verb: "Where Am I",
    description: "Print your current location in the file system.",
    icon: "scan",
    syntax: "pwd",
    args: [],
    flavor: "Every operative checks their position first.",
  },
  whoami: {
    id: "whoami",
    verb: "Check Identity",
    description: "Print the username you're currently operating as.",
    icon: "scan",
    syntax: "whoami",
    args: [],
    flavor: "Know who you're posing as before you act.",
  },
  history: {
    id: "history",
    verb: "Show History",
    description: "List every command you've run this session.",
    icon: "scan",
    syntax: "history",
    args: [],
    flavor: "A trail of everything you've done — and what someone else could trace.",
  },
  ls: {
    id: "ls",
    verb: "Scan Area",
    description: "List everything in the current (or given) directory.",
    icon: "scan",
    syntax: "ls [path]",
    args: [
      {
        id: "path",
        label: "Directory (optional)",
        placeholder: "e.g. /admin",
        required: false,
      },
    ],
    flavor: "Recon before action. Never walk in blind.",
  },
  cd: {
    id: "cd",
    verb: "Move To",
    description: "Change your current directory.",
    icon: "move",
    syntax: "cd <path>",
    args: [
      {
        id: "path",
        label: "Destination",
        placeholder: "e.g. /logs or ..",
        required: true,
      },
    ],
    flavor: "Navigate the target system like you own it.",
  },
  cat: {
    id: "cat",
    verb: "Read File",
    description: "Print the contents of a file to your terminal.",
    icon: "read",
    syntax: "cat <file>",
    args: [
      {
        id: "file",
        label: "File to read",
        placeholder: "e.g. credentials.txt",
        required: true,
      },
    ],
    flavor: "This is how intel gets extracted.",
  },
  grep: {
    id: "grep",
    verb: "Search Text",
    description: "Search file contents for a keyword or pattern.",
    icon: "search",
    syntax: "grep <term> <file>",
    args: [
      { id: "term", label: "Search term", placeholder: "e.g. FAIL", required: true },
      { id: "file", label: "In file", placeholder: "e.g. system.log", required: true },
    ],
    flavor: "Find the needle without reading the whole haystack.",
  },
  find: {
    id: "find",
    verb: "Find Files",
    description: "Search the whole file system for files matching a name.",
    icon: "find",
    syntax: "find <name>",
    args: [
      {
        id: "name",
        label: "File or folder name",
        placeholder: "e.g. credentials.txt",
        required: true,
      },
    ],
    flavor: "When you don't know where it's hiding, find it for you.",
  },
  wc: {
    id: "wc",
    verb: "Count Lines",
    description: "Count the number of lines in a file.",
    icon: "count",
    syntax: "wc <file>",
    args: [
      {
        id: "file",
        label: "File to count",
        placeholder: "e.g. access.log",
        required: true,
      },
    ],
    flavor: "Sometimes the size of the evidence matters.",
  },
  head: {
    id: "head",
    verb: "Read Start",
    description: "Show only the first lines of a file.",
    icon: "read",
    syntax: "head <file>",
    args: [
      {
        id: "file",
        label: "File to preview",
        placeholder: "e.g. system.log",
        required: true,
      },
    ],
    flavor: "Skim the beginning before committing to the whole file.",
  },
  tail: {
    id: "tail",
    verb: "Read End",
    description: "Show only the last lines of a file — often the most recent activity.",
    icon: "read",
    syntax: "tail <file>",
    args: [
      {
        id: "file",
        label: "File to preview",
        placeholder: "e.g. system.log",
        required: true,
      },
    ],
    flavor: "The most recent entries are usually the most relevant.",
  },
  nmap: {
    id: "nmap",
    verb: "Scan Ports",
    description: "Scan a host's network ports to see what's open.",
    icon: "find",
    syntax: "nmap <ip>",
    args: [
      {
        id: "ip",
        label: "Target IP",
        placeholder: "e.g. 192.168.1.50",
        required: true,
      },
    ],
    flavor: "Know what doors exist before you try any of them.",
  },
  chmod: {
    id: "chmod",
    verb: "Set Permissions",
    description: "Change a file's permissions so you're allowed to read it.",
    icon: "lock",
    syntax: "chmod <mode> <file>",
    args: [
      {
        id: "mode",
        label: "Mode",
        placeholder: "e.g. 644",
        options: ["644", "600", "755", "777"],
        required: true,
      },
      {
        id: "file",
        label: "File",
        placeholder: "e.g. vault.key",
        required: true,
      },
    ],
    flavor: "Locked doors just need the right key — or the right permission.",
  },
  clear: {
    id: "clear",
    verb: "Clear Screen",
    description: "Wipe the visible terminal buffer.",
    icon: "clear",
    syntax: "clear",
    args: [],
    flavor: "Keep your workspace tidy.",
  },
  help: {
    id: "help",
    verb: "Help",
    description: "List everything you currently know how to do.",
    icon: "help",
    syntax: "help",
    args: [],
    flavor: "When in doubt, ask.",
  },
};

export const getCommandSpec = (commandId: string): CommandSpec | undefined =>
  COMMAND_SPECS[commandId];
