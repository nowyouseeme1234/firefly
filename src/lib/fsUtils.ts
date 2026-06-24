import type { VirtualDirectory, VirtualNode } from "@/types/game";

export const normalizePath = (path: string): string => {
  const parts = path.split("/").filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return "/" + stack.join("/");
};

export const resolveNode = (
  fs: VirtualDirectory,
  path: string
): VirtualNode | null => {
  const normalized = normalizePath(path);
  if (normalized === "/") return fs;

  const segments = normalized.split("/").filter(Boolean);
  let current: VirtualNode = fs;

  for (const segment of segments) {
    if (current.type !== "directory") return null;
    const next: VirtualNode | undefined = current.children[segment];
    if (!next) return null;
    current = next;
  }
  return current;
};

export const resolvePath = (currentDir: string, target: string): string => {
  if (target.startsWith("/")) return normalizePath(target);
  return normalizePath(`${currentDir}/${target}`);
};

/**
 * Returns a new file system tree with the file at `path` given new
 * permissions, leaving everything else structurally shared (shallow-copied
 * only along the path to the target, per standard immutable-update pattern).
 * Returns null if the path doesn't resolve to a file.
 */
export const withUpdatedPermissions = (
  fs: VirtualDirectory,
  path: string,
  newPermissions: string
): VirtualDirectory | null => {
  const normalized = normalizePath(path);
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) return null; // can't chmod the root

  const fileName = segments[segments.length - 1];
  const dirSegments = segments.slice(0, -1);

  const cloneAlongPath = (
    dir: VirtualDirectory,
    remaining: string[]
  ): VirtualDirectory | null => {
    if (remaining.length === 0) {
      const target = dir.children[fileName];
      if (!target || target.type !== "file") return null;
      return {
        ...dir,
        children: {
          ...dir.children,
          [fileName]: { ...target, permissions: newPermissions },
        },
      };
    }

    const [next, ...rest] = remaining;
    const child = dir.children[next];
    if (!child || child.type !== "directory") return null;

    const updatedChild = cloneAlongPath(child, rest);
    if (!updatedChild) return null;

    return {
      ...dir,
      children: { ...dir.children, [next]: updatedChild },
    };
  };

  return cloneAlongPath(fs, dirSegments);
};

/** Does this permission string grant read access (owner-read bit set)? */
export const hasReadPermission = (permissions: string): boolean =>
  permissions.length > 1 && permissions[1] === "r";

const OCTAL_TO_RWX: Record<string, string> = {
  "0": "---",
  "1": "--x",
  "2": "-w-",
  "3": "-wx",
  "4": "r--",
  "5": "r-x",
  "6": "rw-",
  "7": "rwx",
};

/** Converts a 3-digit octal mode (e.g. "644") into a unix-style permission
 * string (e.g. "-rw-r--r--"). A leading 4th digit (e.g. "0644"), if present,
 * is ignored — this sim doesn't model setuid/setgid/sticky bits. */
export const octalToPermissionString = (mode: string): string => {
  const digits = mode.slice(-3).split("");
  return "-" + digits.map((d) => OCTAL_TO_RWX[d] ?? "---").join("");
};

/**
 * Recursively searches the file system for any file or directory whose name
 * contains `query` (case-insensitive). Returns full absolute paths.
 */
export const findInFileSystem = (
  fs: VirtualDirectory,
  query: string,
  basePath = "/"
): string[] => {
  const results: string[] = [];
  const lowerQuery = query.toLowerCase();

  const walk = (node: VirtualNode, path: string) => {
    const name = node.name.toLowerCase();
    if (name.includes(lowerQuery)) {
      results.push(path);
    }
    if (node.type === "directory") {
      Object.entries(node.children).forEach(([childName, child]) => {
        const childPath =
          path === "/" ? `/${childName}` : `${path}/${childName}`;
        walk(child, childPath);
      });
    }
  };

  walk(fs, basePath);
  return results;
};
