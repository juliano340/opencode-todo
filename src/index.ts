import { Plugin } from "@opencode/plugin"
import { Todo } from "./rpc.js"
import { STATUSES, advanceCycle, normalize, render } from "./todos.js"
import type { TodoList, TodoStatus } from "./types.js"

const key = (sessionID: string) => `todos/${sessionID}`

async function read(ctx: Plugin.Context, sessionID: string): Promise<TodoList> {
  const stored = await ctx.storage.get(key(sessionID))
  if (!stored || typeof stored !== "object") return { todos: [] }
  const { todos, startedAt, completedAt } = stored as Partial<TodoList>
  if (!Array.isArray(todos)) return { todos: [] }
  const list: TodoList = { todos }
  if (typeof startedAt === "number") list.startedAt = startedAt
  if (typeof completedAt === "number") list.completedAt = completedAt
  return list
}

async function write(ctx: Plugin.Context, sessionID: string, list: TodoList) {
  await ctx.storage.set(key(sessionID), list)
}

/** Todos live on the session the user is watching, even when a subagent writes them. */
async function rootSession(ctx: Plugin.Context, sessionID: string): Promise<string> {
  let id = sessionID
  for (let depth = 0; depth < 16; depth++) {
    const session = await ctx.session.get({ sessionID: id }).catch(() => undefined)
    if (!session?.parentID) return id
    id = String(session.parentID)
  }
  return id
}

export default Plugin.define({
  id: "todo",
  async setup(ctx) {
    const rpc = await ctx.rpc.register(Todo, {
      list: async (input) => {
        const { sessionID } = input as { sessionID: string }
        return await read(ctx, await rootSession(ctx, sessionID))
      },
      clear: async (input) => {
        const { sessionID } = input as { sessionID: string }
        const root = await rootSession(ctx, sessionID)
        await write(ctx, root, { todos: [] })
        await rpc.events.emit("changed", { sessionID: root })
        return {}
      },
    })

    const changed = (sessionID: string) => rpc.events.emit("changed", { sessionID })

    // Starting the next task clears what is finished: a new prompt on a session whose items are
    // all completed resets the list, so the sidebar follows the current work instead of adding up.
    await ctx.session.hook("prompt", async (event) => {
      const sessionID = String(event.sessionID)
      if ((await rootSession(ctx, sessionID)) !== sessionID) return
      const list = await read(ctx, sessionID)
      if (list.todos.length === 0 || list.todos.some((todo) => todo.status !== "completed")) return
      await write(ctx, sessionID, { todos: [] })
      await changed(sessionID)
    })

    await ctx.tool.transform((editor) => {
      editor.namespace({
        name: "todo",
        description: "Keep the session todo list the user watches in the sidebar.",
      })

      editor.add({
        name: "write",
        description:
          "Replace the todo list for this session. Always send the complete list, not just the changes, and keep completed items with status \"completed\" so the user sees progress. Mark the task you are working on as \"in_progress\" and move it to \"completed\" as soon as it is done — completing several tasks in one update leaves their durations unmeasured.",
        input: {
          type: "object",
          properties: {
            todos: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Short imperative task description" },
                  status: { type: "string", enum: STATUSES, description: "pending, in_progress or completed" },
                },
                required: ["title", "status"],
                additionalProperties: false,
              },
            },
          },
          required: ["todos"],
          additionalProperties: false,
        },
        options: { namespace: "todo", codemode: true },
        execute: async (input, context) => {
          const { todos } = input as { todos: { title: string; status: TodoStatus }[] }
          const sessionID = await rootSession(ctx, String(context.sessionID))
          const now = Date.now()
          const previous = await read(ctx, sessionID)
          const normalized = normalize(todos, previous.todos, now)
          await write(ctx, sessionID, advanceCycle(previous, normalized, now))
          await changed(sessionID)
          return { content: render(normalized) }
        },
      })

      editor.add({
        name: "list",
        description: "Read the todo list for this session.",
        input: { type: "object", properties: {}, additionalProperties: false },
        options: { namespace: "todo", codemode: true },
        execute: async (_input, context) => {
          const list = await read(ctx, await rootSession(ctx, String(context.sessionID)))
          return { content: render(list.todos) }
        },
      })
    })
  },
})
