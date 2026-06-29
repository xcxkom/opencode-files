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

function rgbaToHex(c: { r: number; g: number; b: number; a: number }): string {
  const toHex = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0")
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`
}

export function TreeNode(props: TreeNodeProps): JSX.Element {
  const isCollapsed = () => props.collapsed.has(props.node.path)
  const status = () => props.gitStatus.get(props.node.path.slice(props.rootPath.length + 1))
  const maxLen = () => props.maxWidth - 1 // leave 1 char buffer

  const color = createMemo(() => {
    const p = props.pal
    if (props.node.ignored) return rgbaToHex(p.muted)
    const s = status()
    if (s === "added") return rgbaToHex(p.success)
    if (s === "modified") return rgbaToHex(p.warning)
    if (s === "deleted") return rgbaToHex(p.error)
    return rgbaToHex(p.text)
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
        fg={color()}
        onMouseDown={() => {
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
              maxWidth={props.maxWidth}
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
  return <text fg={rgbaToHex(props.pal.muted)}>{indent}  …\n</text>
}
