# Design: opencode-files — File Tree Sidebar Plugin

## Overview

A file tree sidebar plugin for opencode, registered as a `TuiPluginModule` into the `sidebar_content` slot. Uses Solid.js + `@opentui/solid` for rendering, with Morandi-style desaturated colors matching opencode-visual-cache.

## Architecture

```
opencode-files/
├── src/
│   ├── index.ts              # TuiPluginModule entry, registers FileTree into sidebar_content
│   ├── FileTree.tsx           # Root component, manages state (expand/poll/theme)
│   ├── TreeNode.tsx           # Recursive single-line text node
│   ├── scanner.ts             # Filesystem scan + depth control + gitignore matching
│   ├── gitStatus.ts           # git status --porcelain polling
│   ├── gitignore.ts           # .gitignore parser
│   ├── kv.ts                  # api.kv wrapper for collapse state persistence
│   └── colors.ts              # Morandi theme-adaptive desaturated palette
├── package.json
└── tsconfig.json
```

## Component & Data Flow

### index.ts
- Exports `TuiPluginModule` registering `FileTree` into `sidebar_content` slot
- Config keys: `maxDepth: 3` (default), `pollIntervalMs: 5000`

### FileTree.tsx
- Root state:
  - `tree: TreeNode[]` — current loaded tree snapshot
  - `collapsed: Set<string>` — collapsed dir paths, persisted to kv
  - `gitStatus: Map<string, 'added'|'modified'|'deleted'>`
  - `ignored: Set<string>` — gitignore-matched paths (rendered grey, not hidden)
  - `loading: boolean`
- On mount:
  1. Restore collapsed state from `api.kv`
  2. Scan root dir (first `maxDepth` levels)
  3. Start `gitStatus` polling
- On poll update:
  1. Diff old/new tree, incrementally reload expanded children
  2. Update `gitStatus` and `ignored`
  3. Preserve collapsed state
- **Outer border**: wraps entire panel inside `<box border={true} borderColor={pal().border}>` matching visual-cache style
- **Left gutter**: `renderBox` placeholder (empty column) to maintain indent alignment

### TreeNode.tsx
- Props: `node`, `depth`, `onToggle`, `onSelect`
- **No file/folder icons** — pure text to save horizontal space
- **Indent**: 1 space per depth level (compact)
- Expand chevron (▸/▾) on dirs, right-aligned or inline as first char
- Click file name → `onSelect(path)` → trigger opencode `openFile`
- Colors:
  - Normal → theme foreground (desaturated)
  - git added → `pal().success` (green, desaturated)
  - git modified → `pal().warning` (yellow, desaturated)
  - git deleted → `pal().error` (red, desaturated)
  - gitignored → `pal().muted` (grey, desaturated)
- **Truncation**: filename truncated with `…` when exceeding panel width; `maxLen` computed from `<box>` available width
- **Tooltip**: on hover/focus, shows full relative path

### scanner.ts
- `scanDir(rootPath, maxDepth, currentDepth, gitignorePatterns): TreeNode[]`
- Reads dir synchronously, for each entry:
  - Match `.gitignore` patterns → mark `ignored: true` (node still renders)
  - If dir and depth < maxDepth, recurse
  - If dir and depth === maxDepth, add placeholder node indicating expandable
- Lazy: `loadChildren(dirPath)` called on expand, same scanner with depth=1

### gitStatus.ts
- `startPolling(rootPath, intervalMs, cb)`
- Runs `git status --porcelain`, parses output into `Map<string, FileStatus>`
- Calls `cb` with updated map

### gitignore.ts
- `parseGitignore(rootPath): string[]` — returns glob patterns
- Reads `.gitignore`, filters comments/empty lines, returns patterns
- Supports `!` negation patterns

### colors.ts (Morandi palette)
- `createPalette(theme): Palette` — desaturates theme colors to sat ≤ 0.28
- `desaturateTo(rawColor, maxSat, fallback)` — binary-search grey mix to cap saturation
- Returns: `{ primary, text, muted, success, warning, error, border }`
- Fallback values (from visual-cache):
  ```ts
  primary: "#8B9DAF", text: "#C5C5BB", muted: "#7A7A72",
  success: "#9CAF8B", warning: "#C5B88D", error: "#B08A8A",
  border:  "#6B6B63"
  ```

### kv.ts
- Uses `api.kv` (opencode built-in key-value store)
- `saveCollapsed(paths: string[])`, `loadCollapsed(): string[]`

## Data Flow

```
User expands dir → onToggle(path)
  → if unloaded, scanner.loadChildren() reads dir + matches gitignore
  → update tree state → TreeNode re-renders

Git poll (5s) → git status --porcelain → parse → update gitStatus map
  → TreeNode colors auto-update (via Solid reactivity)

Collapse → onToggle updates Set → debounce → kv.saveCollapsed()
  → Mount → kv.loadCollapsed() restores
```

## Narrow Sidebar Strategy

| Measure | Implementation |
|---------|---------------|
| **No icons** | Pure text tree, saves 2 columns/line |
| **Compact indent** | 1 space per depth level |
| **Truncation** | `text-overflow: ellipsis`; `maxLen` from `<box>` width |
| **Tooltip** | Full relative path on hover/select |

## Outer Border

Matches opencode-visual-cache style:
```tsx
<box
  border={true}
  borderColor={pal().border}
  paddingLeft={2}
  paddingRight={2}
  paddingTop={0}
  paddingBottom={0}
  flexDirection="column"
  gap={0}
/>
```

Border color: theme `border` color → `desaturateTo()` at max sat 0.28.
Fallback: `#6B6B63`. Default border style: `"single"`.

## Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| File scan | Sync + lazy | First load = maxDepth levels; deeper scanned on expand |
| .gitignore | Parsed to glob, render grey | User sees what's ignored, not hidden |
| Change detection | Polling (5s) | Simple, reliable; no fsevent complexity needed |
| State persistence | api.kv | Built-in opencode KV, zero setup |
| UI tech | Solid.js + @opentui/solid | Matches visual-cache tech stack |
| Color scheme | Morandi desaturated (sat ≤ 0.28) | Theme-adaptive, visually consistent |
| Icons | None | Maximizes horizontal space in narrow sidebar |
| Indent | 1 space/level | Compact for deep trees |
| Truncation | Ellipsis + tooltip | Standard IDE behavior for overflow |
