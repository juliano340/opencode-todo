# opencode-todo

[Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md)

An [OpenCode](https://opencode.ai) plugin with a per-session todo list. The agent creates and updates items using the `todo_write` and `todo_list` tools; the TUI shows progress in the sidebar and in a panel opened with `/todos`.

![Preview of the todo list in the sidebar](docs/todo-preview.svg)

## Features

- Per-session list, persisted in OpenCode storage.
- Subagents update the root session's list.
- Real-time updates over RPC.
- Per-task timer: counts live while `in_progress` and freezes the duration when completed.
- Status-specific icons and colors, with aligned line wrapping.
- `/todos` panel to view and clear the list.
- Side panel in OpenCode Desktop too, backed by the same RPC list.

## Installation

Clone the repository into the OpenCode plugins folder and install the dependencies:

```bash
git clone https://github.com/juliano340/opencode-todo.git ~/.config/opencode/plugins/opencode-todo
cd ~/.config/opencode/plugins/opencode-todo
npm install
```

On Windows, use an equivalent folder, for example:

```powershell
git clone https://github.com/juliano340/opencode-todo.git "$env:USERPROFILE\.config\opencode\plugins\opencode-todo"
cd "$env:USERPROFILE\.config\opencode\plugins\opencode-todo"
npm install
```

Add the folder's absolute path to `plugins` in your global `opencode.json`:

```jsonc
{
  "plugins": [
    "C:/Users/<usuario>/.config/opencode/plugins/opencode-todo"
  ]
}
```

Reload OpenCode or use `/reload`. If the sidebar does not update automatically, run `/reload` again.

## Usage

The agent maintains the list automatically while working. You can also:

- Open the panel with `/todos`.
- Press `c` to clear the list, with confirmation.
- Press `Esc` to close the panel.

### Statuses

| Status | Icon | Appearance |
| --- | --- | --- |
| `pending` | `•` | Neutral marker, regular text |
| `in_progress` | `▸` | Marker and text in the theme's warning color |
| `completed` | `✓` | Marker in the success color, muted and struck-through text |

Long text wraps below the title without returning to the icon column.

### Timer

Each item shows the measured time on the right:

- `in_progress` adds up live, second by second (`12m 05s`).
- `completed` freezes the final duration; the finish time is kept in `completedAt`.
- Tasks completed without passing through `in_progress` (or several at once) cannot be measured and show `—`.
- Reopening a task resumes from where it stopped.

The header total is the list stopwatch: it starts when the first item enters the list and freezes when the last one is completed. It is wall-clock time (including gaps between tasks), not the sum of the individual durations. If a new item is added later, the same clock resumes.

For per-task times to be accurate, the agent must mark each task as `in_progress` when starting and `completed` when finishing, one at a time.

## Behavior

- Data is stored in `todos/<sessionID>` and survives restarts.
- When a subagent writes, the list is saved to the root session so it appears in the main sidebar.
- Items with the same title keep their `id` across updates.
- Each item's timing (`createdAt`, `startedAt`, `completedAt`, `durationMs`) and the list window (the top-level `startedAt`/`completedAt`) are stored with the list and survive restarts.
- When all items are completed, the next prompt clears the list to reflect only the current task.
- The TUI reads over RPC (`todo.list`) and listens for the `todo.changed` event.

## Model tools

### `todo_write`

Replaces the entire list. Always send all items, not just the changes.

```json
{
  "todos": [
    { "title": "Implement endpoint", "status": "completed" },
    { "title": "Validate integration", "status": "in_progress" },
    { "title": "Publish release", "status": "pending" }
  ]
}
```

### `todo_list`

Reads the current session's list.

## Structure

| File | Responsibility |
| --- | --- |
| `src/rpc.ts` | RPC contract: `todo.list`, `todo.clear`, and the `todo.changed` event |
| `src/todos.ts` | List normalization and start/end/duration tracking |
| `src/time.ts` | Elapsed-time math and duration formatting |
| `src/clock.ts` | One-second ticker shared by TUI and Desktop |
| `src/index.ts` | Tools, storage, RPC, and automatic cleanup |
| `src/tui.tsx` | Sidebar block and `/todos` panel in the TUI |
| `src/gui.tsx` | Side panel and `/todos` command in Desktop |
| `dist/gui-experimental.cjs` | Generated CJS bundle for Desktop |

## Desktop (OpenCode Desktop)

The `/todos` slash command (or **Show todo list** in the command palette) opens a side panel with the
session's list. The GUI reads and subscribes to the `todo` RPC, so no logic is duplicated from the TUI.
The `gui-experimental.cjs` entrypoint in the profile's plugin directory only forwards the compiled bundle.

After changing `src/gui.tsx`, rebuild and reload the plugin:

```bash
npm run build:gui
# then: /reload in OpenCode (or restart the app if the GUI does not refresh)
```

## Development

```bash
npm install
npx tsc --noEmit
npm run build:gui
```

Requirements: OpenCode's TUI/GUI plugin API and a Bun-compatible runtime, as specified in `package.json`.

## License

[MIT](LICENSE) © 2026 Juliano Pereira.
