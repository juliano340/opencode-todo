import type { TodoItem, TodoList } from "./types.js"

/** Milliseconds measured while the item was in progress; live while it is running. */
export function elapsed(todo: TodoItem, now = Date.now()): number | undefined {
  if (todo.status === "in_progress" && todo.startedAt !== undefined) {
    return (todo.durationMs ?? 0) + Math.max(0, now - todo.startedAt)
  }
  return todo.durationMs
}

/** Wall-clock window of the list: from the first item until the last one is completed. */
export function listElapsed(list: TodoList, now = Date.now()): number | undefined {
  if (list.startedAt === undefined) return undefined
  return Math.max(0, (list.completedAt ?? now) - list.startedAt)
}

const pad = (value: number) => String(value).padStart(2, "0")

/** Compact duration: `42s`, `12m 05s`, `1h 03m`. */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  if (hours > 0) return `${hours}h ${pad(minutes)}m`
  if (minutes > 0) return `${minutes}m ${pad(rest)}s`
  return `${rest}s`
}
