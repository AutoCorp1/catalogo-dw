# Decisões do projeto — Catálogo DW Autopeças

Arquivo para qualquer sessão (Claude ou pessoa) continuar o trabalho sem perder o contexto.
Regra: toda decisão importante entra aqui, com data, o que foi decidido e o porquê.

## Visão geral

| Item | Valor |
|---|---|
| Site no ar | https://catalogo-dw-kappa.vercel.app |
| Repositório | GitHub `AutoCorp1/catalogo-dw` (branch `main`, publica sozinho na Vercel a cada push) |
| Front-end | Next.js 16 (App Router, Turbopack), React 19, Tailwind 4, TypeScript |
| Banco e fotos | Supabase, projeto `tqlkrlokfhusbyncoysp` |
| Chave no navegador | Só a chave pública (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). **Nunca** a service_role. |
| PDF | `@react-pdf/renderer` na rota `/catalogo/pdf` (só para logados) |

## Como continuar em outro computador ou outro Claude

1. Clonar: `git clone https://github.com/AutoCorp1/catalogo-dw.git` (repositório privado; a conta `fereira711-lab` foi convidada com permissão de escrita em 11/12/2026).
2. `npm install`
3. Criar `.env.local` (não vai para o Git) com:
   - `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API; chave pública, **não** a service_role)
   - `NEXT_PUBLIC_WHATSAPP`, `NEXT_PUBLIC_WHATSAPP_NOME` (contato do topo), se quiser igual ao site
   - Ou rodar `vercel env pull .env.local` logado na conta da Vercel.
4. `npm run dev` → http://localhost:3000
5. **Atenção ao publicar (Vercel plano Hobby):** a Vercel só publica commits cujo autor é o dono da conta. Commits feitos com o e-mail de outra conta do GitHub ficam **bloqueados** e o site não atualiza. Antes de commitar, no clone: `git config user.name "autocorp1"` e `git config user.email "autodwrede@gmail.com"`. (Alternativas: plano Pro, ou adicionar a outra conta como membro do time da Vercel.)

## Estrutura do código

```
src/
  app/
    page.tsx                  catálogo público (busca + filtros + etiquetas)
    peca/[codigo]/page.tsx    página da peça (WhatsApp, descrição, aplicações)
    catalogo/pdf/route.tsx    PDF (admin e funcionário "só PDF")
    admin/login/              tela Entrar
    admin/(painel)/           área do admin (lista, nova peça, editar, funcionários)
    admin/actions.ts          salvar/excluir peça, estoque, entrar/sair
  components/
    PecaForm.tsx              formulário da peça — AQUI fica o upload de fotos
    AplicacoesEditor.tsx      veículos em que a peça serve
  lib/pecas.ts                tipos, busca, textos, fotoUrl
  lib/supabase/               clientes do Supabase (navegador e servidor)
  proxy.ts                    barra /admin e /catalogo/pdf para quem não está logado
public/exemplos/              imagens ilustrativas das peças de exemplo EX-01..EX-10
```

## Banco (resumo)

- `pecas`: nome, codigo (único), categoria, fabricante, descricao, preco, estoque, `fotos text[]`, ativo, `busca` (mantida por gatilho).
- `aplicacoes`: peca_id, montadora, modelo, motor, ano_de, ano_ate, ordem.
- `admins` e `funcionarios_pdf`: quem é admin e quem só gera PDF. Funções `is_admin()` e `papel()`.
- Busca: função `buscar_pecas` ("filtro corta, busca ordena") e `pecas_parecidas` (tolerante a erro de digitação).

## Fotos (como funciona hoje)

- Bucket **`pecas-fotos`**, público para leitura, até 5 MB, só JPG/PNG/WEBP.
- Escrita (enviar, trocar, apagar) **só admin** (`is_admin()`), não basta estar logado.
- Cada foto vira 2 arquivos: `fotos/<uuid>.jpg` (grande) e `thumbs/<uuid>.jpg` (miniatura).
- A tabela guarda o **caminho** (`fotos/<uuid>.jpg`), não a URL. A URL é montada por `fotoUrl()`.
- Caminho começando com `/` aponta para arquivo do próprio site (usado nas peças de exemplo).
- Foto removida só é apagada do Storage quando a peça é salva.

## Decisões

| Data | Decisão | Por quê |
|---|---|---|
| 11/12/2026 | Busca e filtros juntos: palavras conhecidas viram filtro (etiquetas); o resto só ordena. | Evitar "0 resultados" por causa de uma palavra a mais. |
| 11/12/2026 | PDF só para logados; papel "só PDF" para funcionários. | Catálogo com preço não deve circular solto. |
| 11/12/2026 | Peças de exemplo com código `EX-` e imagens em `public/exemplos`. | Fácil de achar e apagar depois. |
| 12/12/2026 | Telefone do site é fixo (`NEXT_PUBLIC_WHATSAPP*`); o PDF usa nome e WhatsApp da conta logada (`user_metadata`, tela `/conta`). Sem cadastro, usa o do site. | Cada funcionário envia o PDF com o próprio contato. |
| 11/12/2026 | Remover fundo da foto no navegador — **proposta, ainda não aplicada**. Ver seção abaixo. | Fotos com fundo branco e padrão, sem custo de API. |

## Proposta em análise: remover fundo no upload

Decidido até agora:

- **Manter o bucket `pecas-fotos`** (não criar `product-images`): já tem fotos e regras; trocar quebraria as peças cadastradas.
- **Manter escrita só para admin** (mais rígido que "qualquer logado"): o funcionário "só PDF" também é logado e não deve enviar fotos.
- **Guardar caminho, não URL**, como hoje.
- **Formato final JPEG com fundo branco**, quadrado 1000×1000 (e miniatura 400×400). WebP/PNG transparente ficaram de fora porque o gerador de PDF não lê WebP e o fundo transparente fica estranho no cartão cinza.
- O passo de remover fundo é **opcional por foto** (botão "Usar original"), porque peça usada com fundo de bancada às vezes fica melhor sem recorte.

Licença (2026-12-14): `@imgly/background-removal` é AGPL-3.0 e saiu. Entram o modelo `ormbg` (Apache-2.0), baixado do Hugging Face numa revisão fixa (85 MB, guardado no navegador), e o `onnxruntime-web` (MIT). Código em `src/lib/recorte/`. O `docs/propostas/remover-fundo.diff` é a proposta antiga, com a biblioteca anterior.
