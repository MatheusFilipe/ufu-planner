# UFU Planner

App web instalável (PWA) para acompanhar o semestre na UFU: notas por soma de pontos, quanto falta para 60, faltas em horas (mínimo de 75% de frequência), grade horária com bloco e sala, e agenda de provas e eventos com envio para o Google Agenda ou o calendário do celular.

Cada pessoa entra com **e-mail e senha** e vê o próprio planner em qualquer aparelho. Os dados ficam no Firebase (plano grátis Spark), com uma cópia no aparelho para funcionar offline; o que você muda sem internet é enviado quando a conexão volta. **Ajustes → Exportar backup** continua disponível como cópia extra.

Enquanto o Firebase não estiver configurado (`src/lib/firebase-config.ts` com `null`), o app funciona como antes: sem login e com os dados só no aparelho.

## Contas de usuário (Firebase, grátis)

Configuração feita uma única vez:

1. Entre em <https://console.firebase.google.com> com sua conta Google e clique em **Criar projeto** (nome: `ufu-planner`; pode desativar o Google Analytics). Não precisa de cartão: o plano Spark é grátis.
2. **Authentication → Começar → Método de login → E-mail/senha → Ativar → Salvar.**
3. **Authentication → Configurações → Domínios autorizados → Adicionar domínio:** `matheusfilipe.github.io`.
4. **Firestore Database → Criar banco de dados** (local `southamerica-east1`, São Paulo; modo produção). Depois, em **Regras**, cole o conteúdo de [`firestore.rules`](firestore.rules) e clique em **Publicar**. Essas regras garantem que cada conta só lê e grava os próprios dados.
5. **Configurações do projeto (engrenagem) → Seus apps → Web (`</>`)**, registre o app e copie o objeto `firebaseConfig`. Cole os valores em `src/lib/firebase-config.ts`. Esses valores não são segredo (eles vão para o navegador de qualquer jeito); quem protege os dados são as regras do passo 4.

**Dados que já estavam no aparelho:** na primeira vez que alguém entra num aparelho que tem dados de antes das contas, o app pergunta se quer levá-los para essa conta. Ele baixa um backup antes e não apaga nada do aparelho. Entre primeiro com a sua conta no aparelho (ou navegador) onde você já cadastrou tudo.

**Sair da conta** (Ajustes) espera tudo ser enviado para a nuvem e apaga a cópia local daquela conta, para outra pessoa não ver seus dados no mesmo aparelho.

### Testar contas no computador sem o projeto real

Com o [Firebase CLI](https://firebase.google.com/docs/cli) instalado (`npm i -g firebase-tools`, precisa de Java):

```bash
firebase emulators:start --only auth,firestore --project demo-ufu-planner   # num terminal
VITE_FIREBASE_EMULATOR=1 npm run dev                                         # em outro
```

## Rodar no seu computador

Você precisa do [Node.js](https://nodejs.org/) 20 ou mais novo (recomendado: 22 LTS) e do Git.

```bash
git clone https://github.com/MatheusFilipe/ufu-planner.git
cd ufu-planner
npm install       # instala as dependências (só na primeira vez)
npm run dev       # abre o app em http://localhost:5173
```

Na primeira vez o app pergunta se você quer **criar seu semestre** ou **ver com dados de exemplo**. Os dados de exemplo são fictícios e servem para explorar as telas; dá para apagar o semestre depois em Ajustes → Gerenciar semestres.

Para testar no celular na mesma rede Wi‑Fi, rode `npm run dev -- --host` e abra no celular o endereço "Network" que aparece no terminal.

### Outros comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda os testes das regras de nota, faltas, recuperação, .ics, backup, sincronização e migração |
| `npm run test:watch` | Testes em modo observação (rodam de novo a cada alteração) |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run build` | Gera a versão final em `dist/` |
| `npm run preview` | Serve a versão de `dist/` para testar o modo offline e a instalação |

## Publicar de graça no GitHub Pages

O workflow `.github/workflows/deploy.yml` roda os testes em todo pull request e, a cada push na `main`, publica o app em `https://matheusfilipe.github.io/ufu-planner/`.

Só é preciso ativar uma vez: no GitHub, abra **Settings → Pages** e em **Build and deployment → Source** escolha **GitHub Actions**.

Depois de publicado, abra o endereço no celular e use **Adicionar à tela inicial** (Android: menu do Chrome; iPhone: botão Compartilhar do Safari) para instalar.

## Regras usadas

- **Aprovação:** 60 pontos ou mais (de 100) e pelo menos 75% de frequência.
- **Nota atual** = soma do que tirou nas avaliações corrigidas. **Em jogo** = soma do que vale nas avaliações sem nota.
- **Quanto preciso** = 60 − nota atual, também mostrado como % do que está em jogo. Acima de 80% é **risco alto**; se nem tudo o que resta basta, **sem chance por nota**.
- Aviso quando a soma do "vale" das avaliações de uma disciplina não dá 100.
- **Faltas:** limite = 25% da carga horária; cada aula conta 2 h (ajustável por aula). Ex.: 60 h → 15 h → 7 aulas. Aviso quando resta 25% do limite.
- **Recuperação** (por disciplina): substitui uma avaliação escolhida, a menor nota (menor tirei ÷ vale) ou tudo (vira a nota final de 100). Só vale abaixo de 60, e o app fica com a maior nota.

## Tecnologia

React 19 + TypeScript, Vite, `vite-plugin-pwa` (instalação e offline), Dexie (IndexedDB), Firebase Auth + Firestore (plano grátis), Tailwind CSS 4, Vitest e lucide-react (ícones). Tudo gratuito e de código aberto.

## Organização do código

```
src/
  lib/          regras e dados (sem interface)
    grades.ts     nota atual, quanto preciso, situação, recuperação
    absences.ts   limite e contagem de faltas
    ics.ts        arquivo .ics e link do Google Agenda
    backup.ts     exportar e importar
    db.ts         banco local (Dexie), um por conta
    sync.ts       envia o banco local para a nuvem e recebe o que vem de outros aparelhos
    firebase.ts   login, Firestore e mensagens de erro
    migrate.ts    leva os dados de antes das contas para a conta
    data.ts       consultas usadas pelas telas (agenda, alertas, próxima aula)
    sample.ts     dados de exemplo
  components/   peças de interface reutilizadas e formulários
  screens/      Início, Disciplinas, Detalhe, Grade, Agenda, Ajustes
```

Os testes ficam ao lado dos arquivos (`*.test.ts`). O design de referência está no Figma ("UFU Planner — Telas"); o tema escuro existe só no código.
