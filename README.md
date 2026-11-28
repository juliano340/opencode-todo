# opencode-todo

[Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md) · [हिन्दी](README.hi.md) · [中文](README.zh.md) · [日本語](README.ja.md)

Plugin do [OpenCode](https://opencode.ai) com lista de tarefas por sessão. O agente cria e atualiza os itens pelas ferramentas `todo_write` e `todo_list`; a TUI mostra o progresso na sidebar e num painel aberto por `/todos`.

![Prévia da lista de todos na sidebar](docs/todo-preview.svg)

## Recursos

- Lista por sessão, persistida no storage do OpenCode.
- Subagentes atualizam a lista da sessão raiz.
- Atualização em tempo real por RPC.
- Cronômetro por tarefa: conta em tempo real enquanto está `in_progress` e congela a duração ao concluir.
- Ícones e cores por status, com alinhamento nas quebras de linha.
- Painel `/todos` para consultar e limpar a lista.
- Painel lateral também no OpenCode Desktop (mesma lista, sincronizada por RPC).

## Instalação

Clone o repositório para a pasta de plugins do OpenCode e instale as dependências:

```bash
git clone https://github.com/juliano340/opencode-todo.git ~/.config/opencode/plugins/opencode-todo
cd ~/.config/opencode/plugins/opencode-todo
npm install
```

No Windows, use uma pasta equivalente, por exemplo:

```powershell
git clone https://github.com/juliano340/opencode-todo.git "$env:USERPROFILE\.config\opencode\plugins\opencode-todo"
cd "$env:USERPROFILE\.config\opencode\plugins\opencode-todo"
npm install
```

Adicione o caminho absoluto da pasta ao `plugins` do seu `opencode.json` global:

```jsonc
{
  "plugins": [
    "C:/Users/<usuario>/.config/opencode/plugins/opencode-todo"
  ]
}
```

Recarregue o OpenCode ou use `/reload`. Se a sidebar não atualizar sozinha, execute `/reload` novamente.

## Uso

O agente mantém a lista automaticamente durante o trabalho. Você também pode:

- Abrir o painel com `/todos`.
- Pressionar `c` para limpar a lista, com confirmação.
- Pressionar `Esc` para fechar o painel.

### Status

| Status | Ícone | Aparência |
| --- | --- | --- |
| `pending` | `•` | Marcador neutro, texto normal |
| `in_progress` | `▸` | Marcador e texto na cor de aviso do tema |
| `completed` | `✓` | Marcador na cor de sucesso, texto atenuado e riscado |

Textos longos quebram abaixo do título, sem voltar para a coluna do ícone.

### Tempo

Cada item mostra o tempo medido à direita:

- `in_progress` soma em tempo real, segundo a segundo (`12m 05s`).
- `completed` congela a duração final; a hora de término fica gravada em `completedAt`.
- Tarefas concluídas sem passar por `in_progress` (ou várias de uma vez) não têm como ser medidas e aparecem como `—`.
- Reabrir uma tarefa retoma a contagem de onde parou.

O total no cabeçalho é o relógio da lista: começa quando o primeiro item entra na lista e congela quando o último é concluído. É o tempo decorrido (inclui intervalos entre tarefas), não a soma das durações individuais. Se um novo item for adicionado depois, o mesmo relógio volta a correr.

Para o tempo por tarefa sair certo, o agente precisa marcar cada tarefa como `in_progress` ao começar e `completed` ao terminar, uma de cada vez.

## Comportamento

- Os dados ficam em `todos/<sessionID>` e sobrevivem a reinícios.
- Quando um subagente escreve, a lista é gravada na sessão raiz para aparecer na sidebar principal.
- Itens com o mesmo título mantêm o `id` entre atualizações.
- O tempo de cada item (`createdAt`, `startedAt`, `completedAt`, `durationMs`) e a janela total da lista (os `startedAt`/`completedAt` do topo) são gravados junto com a lista e sobrevivem a reinícios.
- Quando todos os itens estão concluídos, o próximo prompt limpa a lista para refletir apenas a tarefa atual.
- A TUI lê por RPC (`todo.list`) e escuta o evento `todo.changed`.

## Ferramentas para o modelo

### `todo_write`

Substitui a lista inteira. Envie sempre todos os itens, não apenas as mudanças.

```json
{
  "todos": [
    { "title": "Implementar endpoint", "status": "completed" },
    { "title": "Validar integração", "status": "in_progress" },
    { "title": "Publicar release", "status": "pending" }
  ]
}
```

### `todo_list`

Lê a lista atual da sessão.

## Estrutura

| Arquivo | Responsabilidade |
| --- | --- |
| `src/rpc.ts` | Contrato RPC: `todo.list`, `todo.clear` e evento `todo.changed` |
| `src/todos.ts` | Normalização da lista e registro de início, fim e duração |
| `src/time.ts` | Cálculo do tempo decorrido e formatação da duração |
| `src/clock.ts` | Relógio de um segundo usado pela TUI e pelo Desktop |
| `src/index.ts` | Ferramentas, storage, RPC e limpeza automática |
| `src/tui.tsx` | Bloco na sidebar e painel `/todos` da TUI |
| `src/gui.tsx` | Painel lateral e comando `/todos` no Desktop |
| `dist/gui-experimental.cjs` | Bundle CJS gerado para o Desktop |

## Desktop (OpenCode Desktop)

O comando `/todos` (ou **Show todo list** na paleta) abre o painel lateral com a mesma lista da sessão.
A GUI lê e assina o RPC `todo` — nenhuma lógica é duplicada em relação à TUI. O entrypoint
`gui-experimental.cjs` no diretório de plugins do perfil apenas repassa o bundle compilado.

Após alterar `src/gui.tsx`, recompile e recarregue o plugin:

```bash
npm run build:gui
# depois: /reload no OpenCode (ou reinicie o app se a GUI não atualizar)
```

## Desenvolvimento

```bash
npm install
npx tsc --noEmit
npm run build:gui
```

Requisitos: API de plugins da TUI/GUI do OpenCode e runtime compatível com Bun, conforme `package.json`.

## Licença

[MIT](LICENSE) © 2026 Juliano Pereira.
