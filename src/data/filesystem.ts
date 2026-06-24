import type { VirtualDirectory, VirtualFile, VirtualNode } from "@/types/game";

export const createFile = (
  name: string,
  content: string,
  permissions = "-rw-r--r--"
): VirtualFile => ({
  type: "file",
  name,
  content,
  permissions,
  size: content.length,
});

export const createDirectory = (
  name: string,
  children: Record<string, VirtualNode> = {}
): VirtualDirectory => ({
  type: "directory",
  name,
  children,
});

export const INITIAL_FILE_SYSTEM: VirtualDirectory = createDirectory("/", {
  logs: createDirectory("logs", {
    "system.log": createFile(
      "system.log",
      "[02:14:09] AUTH_FAIL user=root src=10.0.4.12\n[02:14:55] AUTH_FAIL user=root src=10.0.4.12\n[02:15:32] AUTH_OK user=svc-backup src=10.0.4.12\n[02:16:01] SESSION_OPEN host=DC-01\n[02:41:17] FIREWALL_RULE_MODIFIED by=svc-backup\n"
    ),
    "access.log": createFile(
      "access.log",
      "192.168.1.4 - - [GET /admin HTTP/1.1] 401\n192.168.1.4 - - [GET /admin HTTP/1.1] 401\n192.168.1.4 - - [GET /admin HTTP/1.1] 200\n192.168.1.4 - - [GET /dashboard HTTP/1.1] 200\n192.168.1.7 - - [GET /admin HTTP/1.1] 401\n192.168.1.7 - - [GET /login HTTP/1.1] 200\n192.168.1.9 - - [POST /api/users HTTP/1.1] 500\n192.168.1.9 - - [POST /api/users HTTP/1.1] 201\n192.168.1.4 - - [GET /admin/export HTTP/1.1] 200\n192.168.1.12 - - [GET /health HTTP/1.1] 200\n"
    ),
  }),
  admin: createDirectory("admin", {
    "credentials.txt": createFile(
      "credentials.txt",
      "user: svc-backup\npass: Tr0ub4dor&3_legacy\nnote: rotate after migration - NEVER ROTATED\n",
      "-rw-------"
    ),
    "notes.md": createFile(
      "notes.md",
      "# Migration Notes\nBackup service account still has domain admin rights.\nTODO: revoke before audit.\n"
    ),
  }),
  home: createDirectory("home", {
    user: createDirectory("user", {
      "readme.txt": createFile(
        "readme.txt",
        "Welcome operative. Use 'ls' and 'cd' to navigate. Find what you need.\n"
      ),
    }),
  }),
  etc: createDirectory("etc", {
    passwd: createFile(
      "passwd",
      "root:x:0:0:root:/root:/bin/bash\nsvc-backup:x:1001:1001::/home/svc-backup:/bin/sh\n"
    ),
    config: createDirectory("config", {
      backup: createDirectory("backup", {
        "vault.key": createFile(
          "vault.key",
          "-----BEGIN VAULT KEY-----\nM2FmOWQ4ZTctYzQyMS00ZjJhLWE4ZDEtZjk3YzNlOGI1ZDQy\n-----END VAULT KEY-----\n",
          "----------" // no permissions at all — chmod required before cat works
        ),
      }),
    }),
  }),
});
