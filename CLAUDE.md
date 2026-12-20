# Habit Tracker App

## Como trabalhamos: Superpowers em tudo

Este projeto segue o fluxo do Superpowers do começo ao fim (o plugin está ativado em `.claude/settings.json`). Sempre use a skill correspondente:

| Situação | Skill |
|---|---|
| Ideia ou funcionalidade nova, mudança de comportamento, design system | `superpowers:brainstorming`: perguntas uma por vez; nada de código antes de o documento de design ser aprovado |
| Design aprovado, hora de planejar | `superpowers:writing-plans`: planos em `docs/superpowers/plans/` |
| Executar um plano | `superpowers:subagent-driven-development` (método escolhido pelo criador); antes, confirmar que ele leu o plano |
| Escrever qualquer código | `superpowers:test-driven-development`: o teste vem antes do código |
| Bug ou teste falhando | `superpowers:systematic-debugging`, antes de propor qualquer correção |
| Antes de dizer que algo está pronto | `superpowers:verification-before-completion` |
| Etapa importante concluída / revisão recebida | `superpowers:requesting-code-review` / `superpowers:receiving-code-review` |
| Trabalho isolado e fim de um plano | `superpowers:using-git-worktrees` / `superpowers:finishing-a-development-branch` |

## Documentos do projeto

- `README.md`: visão geral do app.
- `docs/superpowers/specs/2026-12-20-habit-tracker-mvp-design.md`: documento de design aprovado, a fonte da verdade sobre como o app funciona.
- `docs/superpowers/plans/2026-12-20-roteiro-do-mvp.md`: os 5 planos de construção e a situação de cada um.

## Combinados

- Conversar em português do Brasil, em linguagem simples. O criador está aprendendo e quer entender cada etapa.
- Cada etapa termina testada e compreendida.
- Se uma regra do app mudar, atualizar o documento de design (e o README, se afetar a visão geral) antes ou junto com o código.
