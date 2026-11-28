import { createEffect, createSignal, onCleanup } from "solid-js"

const TICK_MS = 1000

/** Current time, refreshed once a second while `running()` is true and frozen otherwise. */
export function createNow(running: () => boolean) {
  const [now, setNow] = createSignal(Date.now())

  createEffect(() => {
    if (!running()) {
      setNow(Date.now())
      return
    }
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    onCleanup(() => clearInterval(timer))
  })

  return now
}
