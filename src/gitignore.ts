import { readFileSync, existsSync } from "node:fs"
import { join } from "node:path"

function isNegation(pattern: string): boolean {
  return pattern.startsWith("!")
}

function normalizePattern(pattern: string): string {
  let p = pattern
  if (p.endsWith("/")) p = p.slice(0, -1)
  return p
}

export function parseGitignore(rootPath: string): string[] {
  const gitignorePath = join(rootPath, ".gitignore")
  if (!existsSync(gitignorePath)) return []

  const content = readFileSync(gitignorePath, "utf-8")
  const patterns: string[] = []

  for (const line of content.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    patterns.push(trimmed)
  }

  return patterns
}

export function isIgnored(relativePath: string, patterns: string[]): boolean {
  let ignored = false
  for (const pattern of patterns) {
    if (isNegation(pattern)) {
      const base = normalizePattern(pattern.slice(1))
      if (matchGlob(relativePath, base)) ignored = false
    } else {
      const base = normalizePattern(pattern)
      if (matchGlob(relativePath, base)) ignored = true
    }
  }
  return ignored
}

function matchGlob(path: string, pattern: string): boolean {
  const anchored = pattern.startsWith("/")
  if (anchored) pattern = pattern.slice(1)

  if (!pattern.includes("*") && !pattern.includes("?")) {
    if (anchored) return path === pattern || path.startsWith(pattern + "/")
    return path === pattern || path.startsWith(pattern + "/") || (path.split("/").pop() ?? "") === pattern
  }

  let regexStr = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, ".*")
    .replace(/\?/g, "[^/]")

  if (anchored) {
    const regex = new RegExp(`^${regexStr}$`)
    return regex.test(path) || new RegExp(`^${regexStr}/`).test(path)
  }

  const regex = new RegExp(`^${regexStr}$`)
  if (regex.test(path)) return true
  if (new RegExp(`^${regexStr}/`).test(path)) return true
  const basename = path.split("/").pop() ?? ""
  return regex.test(basename)
}
