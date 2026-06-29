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
        return FileTree({
          api,
          theme: ctx.theme.current as Record<string, unknown>,
          sessionId: input.session_id,
          maxDepth,
          pollIntervalMs,
        })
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
