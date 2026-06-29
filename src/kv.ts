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
