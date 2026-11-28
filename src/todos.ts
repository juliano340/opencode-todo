import type { TodoItem, TodoList, TodoStatus } from "./types.js"

export const STATUSES: readonly TodoStatus[] = ["pending", "in_progress", "completed"]
export const MAX_ITEMS = 50

type Timing = Pick<TodoItem, "startedAt" | "completedAt" | "durationMs">

/**
 * Carries the clock across rewrites of the list. Starting a task stamps it, finishing or pausing
 * freezes the accumulated time, and reopening keeps what was already worked.
 */
function timing(status: TodoStatus, previous: TodoItem | undefined, now: number): Timing {
  let startedAt = previous?.startedAt
  let completedAt = previous?.completedAt
  let durationMs = previous?.durationMs

  if (status === "completed") {
    if (startedAt !== undefined) {
      durationMs = (durationMs ?? 0) + Math.max(0, now - startedAt)
      startedAt = undefined
    }
    completedAt ??= now
  } else if (status === "in_progress") {
    startedAt ??= now
    completedAt = undefined
  } else {
    if (startedAt !== undefined) {
      durationMs = (durationMs ?? 0) + Math.max(0, now - startedAt)
      startedAt = undefined
    }
    completedAt = undefined
  }

  const result: Timing = {}
  if (startedAt !== undefined) result.startedAt = startedAt
  if (completedAt !== undefined) result.completedAt = completedAt
  if (durationMs !== undefined) result.durationMs = durationMs
  return result
}

/** Merges the incoming list with the stored one, keeping ids and timing for matching titles. */
export function normalize(
  input: readonly { title: string; status: TodoStatus }[],
  previous: TodoItem[],
  now = Date.now(),
): TodoItem[] {
  const before = new Map(previous.map((todo) => [todo.title.toLowerCase(), todo]))
  return input
    .map((todo) => ({ title: todo.title.trim(), status: todo.status }))
    .filter((todo) => todo.title.length > 0 && STATUSES.includes(todo.status))
    .slice(0, MAX_ITEMS)
    .map((todo) => {
      const prev = before.get(todo.title.toLowerCase())
      return {
        id: prev?.id ?? crypto.randomUUID(),
        title: todo.title,
        status: todo.status,
        createdAt: prev?.createdAt ?? now,
        ...timing(todo.status, prev, now),
      }
    })
}

function earliestStamp(todos: readonly TodoItem[]): number | undefined {
  let earliest: number | undefined
  for (const todo of todos) {
    for (const stamp of [todo.createdAt, todo.startedAt, todo.completedAt]) {
      if (stamp !== undefined && (earliest === undefined || stamp < earliest)) earliest = stamp
    }
  }
  return earliest
}

/**
 * Drives the list stopwatch: it starts when the list becomes non-empty and freezes when every
 * item is completed. Adding an item back to a finished list resumes the same window.
 */
export function advanceCycle(previous: TodoList, todos: TodoItem[], now = Date.now()): TodoList {
  if (todos.length === 0) return { todos }

  const startedAt = previous.startedAt ?? earliestStamp(todos) ?? now
  const allCompleted = todos.every((todo) => todo.status === "completed")
  const completedAt = allCompleted ? (previous.completedAt ?? now) : undefined

  const next: TodoList = { todos, startedAt }
  if (completedAt !== undefined) next.completedAt = completedAt
  return next
}

export function render(todos: TodoItem[]): string {
  if (todos.length === 0) return "The todo list is empty."
  const done = todos.filter((todo) => todo.status === "completed").length
  const lines = todos.map((todo) => {
    const mark = todo.status === "completed" ? "[x]" : todo.status === "in_progress" ? "[~]" : "[ ]"
    return `${mark} ${todo.title}`
  })
  return `Todos (${done}/${todos.length}):\n${lines.join("\n")}`
}
