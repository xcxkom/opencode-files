/** @jsxImportSource @opentui/solid */
import { createMemo, createSignal, onMount, onCleanup, For, type JSX } from "solid-js"
import type { TuiPluginApi } from "@opencode-ai/plugin/tui"
import type { BoxRenderable } from "@opentui/core"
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

function rgbaToHex(c: { r: number; g: number; b: number; a: number }): string {
  const toHex = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0")
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`
}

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

export function FileTree(props: FileTreeProps): JSX.Element {
  const pal = createMemo(() => createPalette(props.theme))
  const kv = createMemo(() => createKV(props.api))

  const [tree, setTree] = createSignal<TreeNodeData[]>([])
  const [collapsed, setCollapsed] = createSignal<Set<string>>(new Set())
  const [gitStatus, setGitStatus] = createSignal<Map<string, FileStatus>>(new Map())
  const [loading, setLoading] = createSignal(true)

  let boxEl: BoxRenderable | undefined
  const [panelWidth, setPanelWidth] = createSignal(40)

  const rootPath = createMemo(() => process.cwd())

  onMount(() => {
    const path = rootPath()
    if (!path || !existsSync(path)) {
      setLoading(false)
      return
    }

    const saved = kv().loadCollapsed()
    setCollapsed(new Set(saved))

    const gitignorePatterns = parseGitignore(path)
    const initialTree = scanDir(path, props.maxDepth, 0, gitignorePatterns)
    setTree(initialTree)
    setLoading(false)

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
        const path = rootPath()
        const patterns = parseGitignore(path)
        const loaded = loadChildren(dirPath, patterns)
        setTree((t) => updateTree(t, dirPath, loaded))
      }
      kv().saveCollapsed([...next])
      return next
    })
  }

  function handleSelect(filePath: string) {
    ;(props.api as any).openFile?.(filePath)
  }

  return (
    <box
      border={true}
      borderColor={rgbaToHex(pal().border)}
      paddingLeft={2}
      paddingRight={2}
      paddingTop={0}
      paddingBottom={0}
      flexDirection="column"
      gap={0}
      ref={boxEl}
      onSizeChange={() => {
        const w = boxEl ? boxEl.width : 40
        setPanelWidth(w)
      }}
    >
      {loading() && <text fg={rgbaToHex(pal().muted)}>Loading…</text>}
      {!loading() && tree().length === 0 && <text fg={rgbaToHex(pal().muted)}>Empty directory</text>}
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
