# opencode-files Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an opencode sidebar file tree plugin (opencode-files) with git status coloring, gitignore greying, lazy depth loading, and Morandi-style desaturated colors.

**Architecture:** TuiPluginModule registering into `sidebar_content` slot. File system scanning with configurable max depth (default 3), deeper levels lazily loaded on expand. Git status via `git status --porcelain` polling (5s interval). Collapse state persisted via `api.kv`.

**Tech Stack:** Solid.js + @opentui/solid, TypeScript, @opencode-ai/plugin/tui

## Global Constraints

- Plugin name: `opencode-files`
- peerDependencies: `@opencode-ai/plugin` >=1.14.0, `@opencode-ai/sdk` >=1.14.0, `@opentui/core` >=0.2.0, `@opentui/solid` >=0.2.0, `solid-js` >=1.9.0
- `type: "module"` in package.json
- JSX import source: `@opentui/solid`
- Colors: Morandi desaturated (saturation ceiling 0.28), auto light/dark adapt
- Git status: color-only (green=added, yellow=modified, red=deleted), no marker characters
- .gitignore: matches render as grey (not hidden)
- Indent: 1 space per depth, no file/folder icons
- Truncation: ellipsis + tooltip for long filenames

---

### Task 1: Project Scaffold

**Files:**
- Create: `opencode-files/package.json`
- Create: `opencode-files/tsconfig.json`
- Create: `opencode-files/src/index.ts` — minimal TuiPluginModule stub
- Test: manual `npm run typecheck`

**Interfaces:**
- Consumes: nothing
- Produces: package.json, tsconfig, and a stub entry point

- [ ] **Step 1.1: Create package.json**

```json
{
  "name": "opencode-files",
  "version": "0.1.0",
  "description": "OpenCode TUI plugin displaying a file tree in the sidebar",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./tui": {
      "import": "./src/index.ts",
      "config": {
        "enabled": true
      }
    }
  },
  "files": [
    "dist",
    "src"
  ],
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit"
  },
  "keywords": ["opencode", "opencode-plugin", "tui", "file-tree"],
  "license": "MIT",
  "peerDependencies": {
    "@opencode-ai/plugin": ">=1.14.0",
    "@opencode-ai/sdk": ">=1.14.0",
    "@opentui/core": ">=0.2.0",
    "@opentui/solid": ">=0.2.0",
    "solid-js": ">=1.9.0"
  },
  "devDependencies": {
    "@opencode-ai/plugin": "^1.14.50",
    "@opencode-ai/sdk": "^1.14.50",
    "typescript": "^5.8.0"
  }
}
```

- [ ] **Step 1.2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "jsxImportSource": "@opentui/solid",
    "strict": true,
    "esModuleInterop": true,
    "declaration": true,
    "declarationMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

- [ ] **Step 1.3: Create minimal stub entry point**

```typescript
/** @jsxImportSource @opentui/solid */
import type { TuiPluginModule } from "@opencode-ai/plugin/tui"

const tui: TuiPluginModule["tui"] = async () => {
  // will be implemented in later tasks
}

export default {
  id: "opencode-files",
  tui,
} satisfies TuiPluginModule
```

- [ ] **Step 1.4: Install dependencies and verify**

Run: `cd /Users/xoxkom/Projects/opencode-files && npm install`
Expected: Dependencies installed, node_modules created.

Run: `npm run typecheck`
Expected: Compiles with no errors.

- [ ] **Step 1.5: Commit**

```bash
git add -A
git commit -m "chore: scaffold opencode-files project"
```

---

### Task 2: Morandi Color Palette (colors.ts)

**Files:**
- Create: `opencode-files/src/colors.ts`
- Test: none (pure utility consumed by UI components)

**Interfaces:**
- Consumes: `TuiThemeCurrent` (theme object with RGBA color fields)
- Produces: `createPalette(theme: TuiThemeCurrent): Palette` function where `Palette = { primary: RGBA, text: RGBA, muted: RGBA, success: RGBA, warning: RGBA, error: RGBA, border: RGBA }`

- [ ] **Step 2.1: Implement colors.ts**

```typescript
import type { RGBA } from "@opencode-ai/plugin/tui"

const MAX_SAT = 0.28

const FALLBACK: Palette = {
  primary:   { r: 0.545, g: 0.616, b: 0.686, a: 1 },
  text:      { r: 0.773, g: 0.773, b: 0.733, a: 1 },
  muted:     { r: 0.478, g: 0.478, b: 0.447, a: 1 },
  success:   { r: 0.612, g: 0.686, b: 0.545, a: 1 },
  warning:   { r: 0.773, g: 0.722, b: 0.553, a: 1 },
  error:     { r: 0.690, g: 0.541, b: 0.541, a: 1 },
  border:    { r: 0.420, g: 0.420, b: 0.388, a: 1 },
}

export interface Palette {
  primary: RGBA
  text: RGBA
  muted: RGBA
  success: RGBA
  warning: RGBA
  error: RGBA
  border: RGBA
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
  let h = 0, s = 0, l = (mx + mn) / 2
  if (mx !== mn) {
    const d = mx - mn
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
    else if (mx === g) h = ((b - r) / d + 2) / 6
    else h = ((r - g) / d + 4) / 6
  }
  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  let r: number, g: number, b: number
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1/6) return p + (q - p) * 6 * t
      if (t < 1/2) return q
      if (t < 2/3) return p + (q - p) * (2/3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1/3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1/3)
  }
  return [r, g, b]
}

function desaturateColor(color: unknown, fallback: string): RGBA {
  if (!color || typeof color !== "object") return parseFallback(fallback)
  const c = color as Record<string, unknown>
  const r = Number(c.r ?? 0), g = Number(c.g ?? 0), b = Number(c.b ?? 0), a = Number(c.a ?? 1)
  const [h, s, l] = rgbToHsl(r, g, b)
  const newS = s > MAX_SAT ? MAX_SAT : s
  const [nr, ng, nb] = hslToRgb(h, newS, l)
  return { r: nr, g: ng, b: nb, a }
}

function parseFallback(hex: string): RGBA {
  const h = hex.replace("#", "")
  return {
    r: parseInt(h.substring(0, 2), 16) / 255,
    g: parseInt(h.substring(2, 4), 16) / 255,
    b: parseInt(h.substring(4, 6), 16) / 255,
    a: 1,
  }
}

export function createPalette(theme: Record<string, unknown>): Palette {
  const sat = (key: string, fb: string) => desaturateColor(theme[key], fb)
  return {
    primary: sat("primary",   FALLBACK.primary),
    text:    sat("text",      FALLBACK.text),
    muted:   sat("textMuted", FALLBACK.muted),
    success: sat("success",   FALLBACK.success),
    warning: sat("warning",   FALLBACK.warning),
    error:   sat("error",     FALLBACK.error),
    border:  sat("border",    FALLBACK.border),
  }
}
```

- [ ] **Step 2.2: Verify**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 2.3: Commit**

```bash
git add src/colors.ts
git commit -m "feat: add Morandi color palette with desaturation"
```

---

### Task 3: .gitignore Parser (gitignore.ts)

**Files:**
- Create: `opencode-files/src/gitignore.ts`
- Test: manual verification

**Interfaces:**
- Consumes: rootPath string
- Produces: `parseGitignore(rootPath: string): string[]` — returns list of gitignore glob patterns

- [ ] **Step 3.1: Implement gitignore.ts**

```typescript
import { readFileSync, existsSync } from "node:fs"
import { join } from "node:path"

function isNegation(pattern: string): boolean {
  return pattern.startsWith("!")
}

function normalizePattern(pattern: string): string {
  let p = pattern
  if (p.startsWith("/")) p = p.slice(1)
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
  if (!pattern.includes("*") && !pattern.includes("?")) {
    return path === pattern || path.startsWith(pattern + "/")
  }
  const regexStr = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".")
  const regex = new RegExp(`^${regexStr}$`)
  if (regex.test(path)) return true
  const dirRegex = new RegExp(`^${regexStr}/`)
  if (dirRegex.test(path)) return true
  const basename = path.split("/").pop() ?? ""
  return regex.test(basename)
}
```

- [ ] **Step 3.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 3.3: Commit**

```bash
git add src/gitignore.ts
git commit -m "feat: add .gitignore parser with glob matching"
```

---

### Task 4: File System Scanner (scanner.ts)

**Files:**
- Create: `opencode-files/src/scanner.ts`
- Test: manual

**Interfaces:**
- Consumes: rootPath, maxDepth, gitignorePatterns
- Produces: `scanDir(rootPath, maxDepth, depth, gitignorePatterns): TreeNode[]`
  - `TreeNode = { name: string, path: string, isDir: boolean, ignored: boolean, children?: TreeNode[], hasMore?: boolean }`

- [ ] **Step 4.1: Implement scanner.ts**

```typescript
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
```

- [ ] **Step 4.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 4.3: Commit**

```bash
git add src/scanner.ts
git commit -m "feat: add file system scanner with depth control"
```

---

### Task 5: Git Status Polling (gitStatus.ts)

**Files:**
- Create: `opencode-files/src/gitStatus.ts`
- Test: manual

**Interfaces:**
- Consumes: rootPath string, callback
- Produces: `startPolling(rootPath, intervalMs, callback): () => void` — returns stop function
  - `FileStatus = 'added' | 'modified' | 'deleted'`
  - `callback: (status: Map<string, FileStatus>) => void`

- [ ] **Step 5.1: Implement gitStatus.ts**

```typescript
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
```

- [ ] **Step 5.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 5.3: Commit**

```bash
git add src/gitStatus.ts
git commit -m "feat: add git status polling via git status --porcelain"
```

---

### Task 6: KV Persistence (kv.ts)

**Files:**
- Create: `opencode-files/src/kv.ts`
- Test: manual

**Interfaces:**
- Consumes: `api: TuiPluginApi`
- Produces: `createKV(api: TuiPluginApi): { saveCollapsed, loadCollapsed }`
  - `saveCollapsed(paths: string[]): void`
  - `loadCollapsed(): string[]`

- [ ] **Step 6.1: Implement kv.ts**

```typescript
import type { TuiPluginApi } from "@opencode-ai/plugin/tui"

const KV_PREFIX = "opencode-files"

export interface FileTreeKV {
  saveCollapsed(paths: string[]): void
  loadCollapsed(): string[]
}

export function createKV(api: TuiPluginApi): FileTreeKV {
  function saveCollapsed(paths: string[]): void {
    api.kv.set(`${KV_PREFIX}.collapsed`, paths)
  }

  function loadCollapsed(): string[] {
    const val = api.kv.get<string[]>(`${KV_PREFIX}.collapsed`, [])
    return Array.isArray(val) ? val : []
  }

  return { saveCollapsed, loadCollapsed }
}
```

- [ ] **Step 6.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 6.3: Commit**

```bash
git add src/kv.ts
git commit -m "feat: add KV persistence for collapsed state"
```

---

### Task 7: TreeNode Component (TreeNode.tsx)

**Files:**
- Create: `opencode-files/src/TreeNode.tsx`
- Test: visual (renders inside FileTree)

**Interfaces:**
- Consumes: `TreeNode` data from scanner.ts, `FileStatus` from gitStatus.ts, `Palette` from colors.ts
- Produces: `<TreeNode>` component

- [ ] **Step 7.1: Implement TreeNode.tsx**

```typescript
/** @jsxImportSource @opentui/solid */
import { For, type JSX } from "solid-js"
import { createMemo } from "solid-js"
import { loadChildren } from "./scanner.js"
import type { TreeNode as TreeNodeData } from "./scanner.js"
import type { FileStatus } from "./gitStatus.js"
import type { Palette } from "./colors.js"
import { parseGitignore } from "./gitignore.js"

interface TreeNodeProps {
  node: TreeNodeData
  depth: number
  gitStatus: Map<string, FileStatus>
  pal: Palette
  rootPath: string
  maxWidth: number
  collapsed: Set<string>
  onToggle: (path: string) => void
  onSelect: (path: string) => void
}

export function TreeNode(props: TreeNodeProps): JSX.Element {
  const isCollapsed = () => props.collapsed.has(props.node.path)
  const status = () => props.gitStatus.get(props.node.path.slice(props.rootPath.length + 1))
  const maxLen = () => props.maxWidth - 1 // leave 1 char buffer

  const color = createMemo(() => {
    const p = props.pal
    if (props.node.ignored) return p.muted
    const s = status()
    if (s === "added") return p.success
    if (s === "modified") return p.warning
    if (s === "deleted") return p.error
    return p.text
  })

  const displayName = createMemo(() => {
    const name = props.node.name
    const indent = " ".repeat(props.depth)
    let prefix: string
    if (props.node.isDir) {
      prefix = isCollapsed() ? "▸ " : "▾ "
    } else {
      prefix = "  "
    }
    const full = indent + prefix + name
    if (full.length > maxLen()) {
      return full.slice(0, maxLen() - 1) + "…"
    }
    return full
  })

  return (
    <text>
      <text
        color={color()}
        title={props.node.path}
        onClick={() => {
          if (props.node.isDir) {
            props.onToggle(props.node.path)
          } else {
            props.onSelect(props.node.path)
          }
        }}
      >
        {displayName()}
      </text>
      {"\n"}
      {props.node.isDir && !isCollapsed() && props.node.children && (
        <For each={props.node.children}>
          {(child) => (
            <TreeNode
              node={child}
              depth={props.depth + 1}
              gitStatus={props.gitStatus}
              pal={props.pal}
              rootPath={props.rootPath}
              collapsed={props.collapsed}
              onToggle={props.onToggle}
              onSelect={props.onSelect}
            />
          )}
        </For>
      )}
      {props.node.isDir && isCollapsed() && props.node.hasMore && (
        <TreeNodePlaceholder depth={props.depth + 1} pal={props.pal} />
      )}
    </text>
  )
}

function TreeNodePlaceholder(props: { depth: number; pal: Palette }): JSX.Element {
  const indent = " ".repeat(props.depth)
  return <text color={props.pal.muted}>{indent}  …\n</text>
}
```

- [ ] **Step 7.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 7.3: Commit**

```bash
git add src/TreeNode.tsx
git commit -m "feat: add TreeNode recursive component"
```

---

### Task 8: FileTree Root Component (FileTree.tsx)

**Files:**
- Create: `opencode-files/src/FileTree.tsx`
- Test: visual

**Interfaces:**
- Consumes: `TuiPluginApi`, `TuiThemeCurrent`, `sessionId`
- Produces: `<FileTree>` component that renders the full tree with border

- [ ] **Step 8.1: Implement FileTree.tsx**

```typescript
/** @jsxImportSource @opentui/solid */
import { createMemo, createSignal, onMount, onCleanup, For, type JSX } from "solid-js"
import type { TuiPluginApi } from "@opencode-ai/plugin/tui"
import { createPalette, type Palette } from "./colors.js"
import { scanDir, loadChildren, type TreeNode as TreeNodeData } from "./scanner.js"
import { parseGitignore } from "./gitignore.js"
import { startPolling, type FileStatus } from "./gitStatus.js"
import { createKV } from "./kv.js"
import { TreeNode } from "./TreeNode.jsx"
import { existsSync } from "node:fs"
import { resolve } from "node:path"

interface FileTreeProps {
  api: TuiPluginApi
  theme: Record<string, unknown>
  sessionId: string
  maxDepth: number
  pollIntervalMs: number
}

export function FileTree(props: FileTreeProps): JSX.Element {
  const pal = createMemo(() => createPalette(props.theme))
  const kv = createMemo(() => createKV(props.api))

  const [tree, setTree] = createSignal<TreeNodeData[]>([])
  const [collapsed, setCollapsed] = createSignal<Set<string>>(new Set())
  const [gitStatus, setGitStatus] = createSignal<Map<string, FileStatus>>(new Map())
  const [loading, setLoading] = createSignal(true)

  let boxEl: { width?: number } | undefined
  const [panelWidth, setPanelWidth] = createSignal(40)

  const rootPath = createMemo(() => process.cwd())

  onMount(() => {
    const path = rootPath()
    if (!path || !existsSync(path)) {
      setLoading(false)
      return
    }

    // Restore collapsed state
    const saved = kv().loadCollapsed()
    setCollapsed(new Set(saved))

    // Initial scan
    const gitignorePatterns = parseGitignore(path)
    const initialTree = scanDir(path, props.maxDepth, 0, gitignorePatterns)
    setTree(initialTree)
    setLoading(false)

    // Git status polling
    const stopPoll = startPolling(path, props.pollIntervalMs, (status) => {
      setGitStatus(status)
    })

    onCleanup(() => {
      stopPoll()
    })
  })

  function handleToggle(dirPath: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(dirPath)) {
        next.delete(dirPath)
      } else {
        next.add(dirPath)
        // Lazy-load children if needed
        const path = rootPath()
        const patterns = parseGitignore(path)
        const loaded = loadChildren(dirPath, patterns)
        // Merge into tree (simplified: re-scan path subtree)
        setTree((t) => updateTree(t, dirPath, loaded))
      }
      kv().saveCollapsed([...next])
      return next
    })
  }

  function handleSelect(filePath: string) {
    props.api.openFile?.(filePath)
  }

  return (
    <box
      border={true}
      borderColor={pal().border}
      paddingLeft={2}
      paddingRight={2}
      paddingTop={0}
      paddingBottom={0}
      flexDirection="column"
      gap={0}
      ref={boxEl}
      onSizeChange={() => {
        const w = boxEl ? boxEl.width ?? 40 : 40
        setPanelWidth(w)
      }}
    >
      {loading() && <text color={pal().muted}>Loading…</text>}
      {!loading() && tree().length === 0 && <text color={pal().muted}>Empty directory</text>}
      {!loading() && tree().length > 0 && (
        <For each={tree()}>
          {(node) => (
            <TreeNode
              node={node}
              depth={0}
              gitStatus={gitStatus()}
              pal={pal()}
              rootPath={rootPath()}
              maxWidth={panelWidth() - 6}
              collapsed={collapsed()}
              onToggle={handleToggle}
              onSelect={handleSelect}
            />
          )}
        </For>
      )}
    </box>
  )
}

// Note: loadChildren is imported at top of file via:
// import { loadChildren, type TreeNode as TreeNodeData, type TreeNode } from "./scanner.js"
// No separate function needed in FileTree.tsx

function updateTree(
  nodes: TreeNodeData[],
  targetPath: string,
  children: TreeNodeData[],
): TreeNodeData[] {
  return nodes.map((node) => {
    if (node.path === targetPath) {
      return { ...node, children, hasMore: false }
    }
    if (node.children) {
      return { ...node, children: updateTree(node.children, targetPath, children) }
    }
    return node
  })
}
```

- [ ] **Step 8.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 8.3: Commit**

```bash
git add src/FileTree.tsx
git commit -m "feat: add FileTree root component with border wrapper"
```

---

### Task 9: Plugin Entry Point (index.ts)

**Files:**
- Modify: `opencode-files/src/index.ts` — replace stub with full implementation
- Test: manual

**Interfaces:**
- Consumes: all modules from previous tasks
- Produces: final `TuiPluginModule` with `tui` function

- [ ] **Step 9.1: Implement full index.ts**

```typescript
/** @jsxImportSource @opentui/solid */
import type { TuiPluginModule, TuiSlotPlugin, TuiSlotContext, TuiPluginApi } from "@opencode-ai/plugin/tui"
import type { JSX } from "solid-js"
import { FileTree } from "./FileTree.jsx"

interface PluginOptions {
  maxDepth?: number
  pollIntervalMs?: number
}

const DEFAULT_MAX_DEPTH = 3
const DEFAULT_POLL_INTERVAL = 5000

function createSidebarSlot(api: TuiPluginApi, options: PluginOptions): TuiSlotPlugin {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL

  return {
    order: 60,
    slots: {
      sidebar_content(ctx: TuiSlotContext, input: { session_id: string }): JSX.Element {
        return (
          <FileTree
            api={api}
            theme={ctx.theme.current as Record<string, unknown>}
            sessionId={input.session_id}
            maxDepth={maxDepth}
            pollIntervalMs={pollIntervalMs}
          />
        )
      },
    },
  }
}

const tui: TuiPluginModule["tui"] = async (api, options) => {
  const opts = (options ?? {}) as PluginOptions
  api.slots.register(createSidebarSlot(api, opts))
}

export default {
  id: "opencode-files",
  tui,
} satisfies TuiPluginModule
```

- [ ] **Step 9.2: Verify compilation**

Run: `npm run typecheck`
Expected: No errors.

- [ ] **Step 9.3: Commit**

```bash
git add src/index.ts
git commit -m "feat: complete plugin entry point with sidebar slot registration"
```

---

### Task 10: Install & Integration Test

**Files:** none

- [ ] **Step 10.1: Install the plugin in opencode**

```bash
cd /Users/xoxkom/Projects/opencode-files
npm link
opencode plugin install $(pwd)
```

Or add to opencode config if needed.

- [ ] **Step 10.2: Run opencode and verify**

Open opencode and check that:
- The sidebar shows a file tree with a border
- Directories are expandable/collapsible
- .gitignore'd files appear in grey
- Modified files in a git repo show yellow
- Collapse state persists across restart
- Deep directories load lazily when expanded
- Long file names are truncated with "…"
- No file/folder icons (pure text)

- [ ] **Step 10.3: Fix any issues found during testing**
