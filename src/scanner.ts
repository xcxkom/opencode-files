import { readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { isIgnored } from "./gitignore.js"

export interface TreeNode {
  name: string
  path: string
  isDir: boolean
  ignored: boolean
  children?: TreeNode[]
  hasMore?: boolean
}

export function scanDir(
  rootPath: string,
  maxDepth: number,
  depth: number = 0,
  gitignorePatterns: string[] = [],
): TreeNode[] {
  const entries = readdirSync(rootPath, { withFileTypes: true })
  const nodes: TreeNode[] = []

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue

    const fullPath = join(rootPath, entry.name)
    const relPath = relative(rootPath, fullPath)
    const isDir = entry.isDirectory()
    const ignored = isIgnored(relPath, gitignorePatterns)

    const node: TreeNode = {
      name: entry.name,
      path: fullPath,
      isDir,
      ignored,
    }

    if (isDir && depth < maxDepth) {
      node.children = scanDir(fullPath, maxDepth, depth + 1, gitignorePatterns)
    } else if (isDir && depth >= maxDepth) {
      node.hasMore = true
    }

    nodes.push(node)
  }

  nodes.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  return nodes
}

export function loadChildren(
  dirPath: string,
  gitignorePatterns: string[],
): TreeNode[] {
  return scanDir(dirPath, 1, 0, gitignorePatterns)
}
