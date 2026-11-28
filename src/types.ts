export type TodoStatus = "pending" | "in_progress" | "completed"

export type TodoItem = {
  id: string
  title: string
  status: TodoStatus
  /** Epoch ms when the item first appeared in the list. */
  createdAt?: number
  /** Epoch ms when the item last entered `in_progress`. Absent while not running. */
  startedAt?: number
  /** Epoch ms when the item last entered `completed`. */
  completedAt?: number
  /** Work time already accumulated in ms, frozen whenever the item stops running. */
  durationMs?: number
}

/** A list cycle: the todos plus the wall-clock window of the current batch of work. */
export type TodoList = {
  todos: TodoItem[]
  /** Epoch ms when the list became non-empty, starting the total counter. */
  startedAt?: number
  /** Epoch ms when every item was completed; freezes the total until a new item shows up. */
  completedAt?: number
}
