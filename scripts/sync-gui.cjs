// Copia o bundle GUI para o diretório de plugins descoberto pelo OpenCode.
// O carregador GUI do Desktop aceita apenas require() de módulos compartilhados,
// então o entrypoint precisa ser o próprio bundle — não um shim com require de caminho absoluto.
const fs = require("node:fs")
const path = require("node:path")

const source = path.resolve(__dirname, "..", "dist", "gui-experimental.cjs")
const home = process.env.USERPROFILE || process.env.HOME || ""
const fallback = path.join(home, ".config", "opencode", "plugins", "todo", "gui-experimental.cjs")
const target = process.env.OPENCODE_TODO_GUI_TARGET || fallback

if (!target) {
  console.error("Não foi possível determinar o destino do bundle GUI.")
  process.exit(1)
}

fs.mkdirSync(path.dirname(target), { recursive: true })
fs.copyFileSync(source, target)
console.log(`GUI sincronizada: ${source} -> ${target}`)
