/** @jsxImportSource solid-js */
import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import {
  Command,
  Panel,
  Plugin,
  Style,
  usePlugin,
  type Command as CommandItem,
  type MountedSession,
  type PanelTab,
} from "@opencode/plugin/gui"
import { createNow } from "./clock.js"
import { Todo } from "./rpc.js"
import { elapsed, formatDuration, listElapsed } from "./time.js"
import type { TodoItem, TodoList, TodoStatus } from "./types.js"

const MARK: Record<TodoStatus, string> = {
  pending: "•",
  in_progress: "▸",
  completed: "✓",
}

const RETRY_MS = 300
const MAX_RETRIES = 40

/**
 * Inline styles keep the panel self-contained: no app CSS variables are assumed.
 * Only the status marks are colored; text follows the app theme via currentColor.
 */
const css = `
.todo-panel { display: flex; flex-direction: column; gap: 8px; padding: 4px 2px; font-size: 13px; }
.todo-panel__header { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-weight: 600; }
.todo-panel__total { margin-left: auto; opacity: 0.6; font-weight: 500; font-variant-numeric: tabular-nums; }
.todo-panel__clear {
  border: 1px solid currentColor; border-radius: 5px; background: transparent; color: inherit;
  font: inherit; font-size: 12px; padding: 2px 8px; cursor: pointer; opacity: 0.8;
}
.todo-panel__clear:hover:not(:disabled) { opacity: 1; }
.todo-panel__clear:disabled { opacity: 0.35; cursor: default; }
.todo-panel__row { display: flex; align-items: flex-start; gap: 8px; min-width: 0; line-height: 1.4; }
.todo-panel__mark { flex: 0 0 14px; font-weight: 700; }
.todo-panel__row[data-status="completed"] { opacity: 0.55; }
.todo-panel__row[data-status="completed"] .todo-panel__mark { font-weight: 400; }
.todo-panel__row[data-status="completed"] .todo-panel__title { text-decoration: line-through; }
.todo-panel__title { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.todo-panel__time {
  flex: 0 0 auto; opacity: 0.55; font-size: 12px; padding-top: 1px;
  white-space: nowrap; font-variant-numeric: tabular-nums;
}
.todo-panel__empty { opacity: 0.6; }
`

type TodosStore = {
  readonly list: () => TodoList
  readonly todos: () => TodoItem[]
  readonly refresh: () => Promise<boolean>
  readonly clear: () => Promise<void>
}

/** Reads the shared session list over RPC, retries while the server starts, and follows `todo.changed`. */
function createTodos(sessionID: () => string | undefined): TodosStore {
  const ctx = usePlugin()
  const [list, setList] = createSignal<TodoList>({ todos: [] })
  const todos = () => list().todos

  const refresh = async () => {
    const id = sessionID()
    if (!id) {
      setList({ todos: [] })
      return true
    }
    try {
      const result = (await ctx.client.rpc(Todo).list({ sessionID: id })) as TodoList
      setList(result)
      return true
    } catch {
      return false
    }
  }

  createEffect(() => {
    const id = sessionID()
    setList({ todos: [] })
    if (!id) return

    let live = true
    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let unsubscribe: (() => void) | undefined

    const attempt = async () => {
      if (!live) return
      if (await refresh()) return
      if (attempts++ >= MAX_RETRIES) return
      timer = setTimeout(() => void attempt(), RETRY_MS)
    }

    try {
      const rpc = ctx.client.rpc(Todo)
      unsubscribe = rpc.events.on("changed", () => {
        if (live) void refresh()
      })
    } catch {
      unsubscribe = undefined
    }

    void attempt()

    onCleanup(() => {
      live = false
      clearTimeout(timer)
      unsubscribe?.()
    })
  })

  const clear = async () => {
    const id = sessionID()
    if (!id) return
    await ctx.client.rpc(Todo).clear({ sessionID: id })
    await refresh()
  }

  return { list, todos, refresh, clear }
}

/** Side panel opened by `/todos`, equivalent to the TUI panel. */
function TodoPanel(props: { readonly session: MountedSession }) {
  const ctx = usePlugin()
  const store = createTodos(() => props.session.id)
  const done = () => store.todos().filter((todo) => todo.status === "completed").length
  const dark = () => ctx.appearance.mode() === "dark"
  const running = createMemo(() => {
    const current = store.list()
    return current.startedAt !== undefined && current.completedAt === undefined
  })
  const now = createNow(running)
  const totalLabel = () => {
    const ms = listElapsed(store.list(), now())
    return ms === undefined ? undefined : formatDuration(ms)
  }
  const timeLabel = (todo: TodoItem) => {
    const ms = elapsed(todo, now())
    if (ms !== undefined) return formatDuration(ms)
    return todo.status === "completed" ? "—" : undefined
  }

  const markColor = (status: TodoStatus) => {
    if (status === "completed") return dark() ? "#3fb950" : "#1a7f37"
    if (status === "in_progress") return dark() ? "#f0b429" : "#b45309"
    return undefined
  }

  return (
    <div class="todo-panel">
      <div class="todo-panel__header">
        <span>{`${ctx.t("panel.title")} ${done()}/${store.todos().length}`}</span>
        <Show when={totalLabel()}>
          {(label) => <span class="todo-panel__total">{label()}</span>}
        </Show>
        <button
          type="button"
          class="todo-panel__clear"
          disabled={store.todos().length === 0}
          onClick={() => void store.clear()}
        >
          {ctx.t("panel.clear")}
        </button>
      </div>
      <Show
        when={store.todos().length > 0}
        fallback={<div class="todo-panel__empty">{ctx.t("panel.empty")}</div>}
      >
        <For each={store.todos()}>
          {(todo) => (
            <div class="todo-panel__row" data-status={todo.status}>
              <span class="todo-panel__mark" style={markColor(todo.status) ? { color: markColor(todo.status) } : undefined}>
                {MARK[todo.status]}
              </span>
              <span class="todo-panel__title">{todo.title}</span>
              <Show when={timeLabel(todo)}>
                {(label) => <span class="todo-panel__time">{label()}</span>}
              </Show>
            </div>
          )}
        </For>
      </Show>
    </div>
  )
}

export default Plugin.define({
  i18n: {
    en: {
      "command.open": "Show todo list",
      "command.group": "Todo",
      "panel.title": "Todos",
      "panel.clear": "Clear",
      "panel.empty": "No tasks yet. The agent creates them with todo_write.",
    },
    "pt-BR": {
      "command.open": "Ver lista de tarefas",
      "command.group": "Todo",
      "panel.title": "Todos",
      "panel.clear": "Limpar",
      "panel.empty": "Nenhuma tarefa. O agente cria com a ferramenta todo_write.",
    },
  },
  setup(ctx) {
    ctx.add(Style, css)

    ctx.add(Command, (): CommandItem => ({
      id: "open",
      title: ctx.t("command.open"),
      group: ctx.t("command.group"),
      slash: { name: "todos" },
      enabled: !!ctx.sessions.current(),
      run: () => {
        const session = ctx.sessions.current()
        if (session) ctx.layout.open(`${ctx.id}:list`, session)
      },
    }))

    const tab: PanelTab = {
      id: "list",
      get title() {
        return ctx.t("panel.title")
      },
      closable: "compact",
    }

    ctx.add(Panel, {
      id: "list",
      region: "side",
      width: "narrow",
      mobile: {
        get title() {
          return ctx.t("panel.title")
        },
        order: 45,
        kind: "menu",
      },
      list: (input) => (input.open.includes("list") ? [tab] : []),
      render: (props) => <TodoPanel session={props.session} />,
    })
  },
})
