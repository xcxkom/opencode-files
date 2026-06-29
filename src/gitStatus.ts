import { execSync } from "node:child_process"

export type FileStatus = "added" | "modified" | "deleted"

const STATUS_MAP: Record<string, FileStatus> = {
  "??": "added",
  " M": "modified",
  "M ": "modified",
  "MM": "modified",
  " D": "deleted",
  "D ": "deleted",
  "DD": "deleted",
}

export function startPolling(
  rootPath: string,
  intervalMs: number,
  callback: (status: Map<string, FileStatus>) => void,
): () => void {
  function poll() {
    try {
      const output = execSync("git status --porcelain", {
        cwd: rootPath,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      })
      const status = new Map<string, FileStatus>()
      for (const line of output.split("\n")) {
        if (!line.trim()) continue
        const xy = line.substring(0, 2)
        const filePath = line.substring(3).trim()
        const mapped = STATUS_MAP[xy]
        if (mapped) status.set(filePath, mapped)
      }
      callback(status)
    } catch {
      // not a git repo or git not available — skip
    }
  }

  poll()
  const interval = setInterval(poll, intervalMs)
  return () => clearInterval(interval)
}
