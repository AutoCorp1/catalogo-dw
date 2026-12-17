# Catálogo de peças · DW Autopeças

Next.js 16 + Supabase. Deploy na Vercel (time `dw-auto-pecas`).

## Páginas

| Rota | O que é |
|---|---|
| `/` | Lista com busca (nome, código, marca, aplicação; sem diferenciar acento), filtro de marca e "só com estoque" |
| `/peca/[codigo]` | Fotos, dados e botão "Chamar no WhatsApp" com mensagem pronta |
| `/catalogo/pdf` | Catálogo em PDF. Aceita os mesmos filtros: `?q=`, `?marca=`, `?disponivel=1` |
| `/admin` | Login, lista, cadastro e edição de peças, envio de fotos, ajuste rápido de estoque |

## Supabase (projeto `tqlkrlokfhusbyncoysp`)

- Tabela `pecas`: nome, codigo (único), marca, aplicacao, preco (vazio = "Consulte"), estoque, fotos (caminhos no Storage), ativo, busca (gerada).
- Tabela `admins`: quem pode cadastrar. RLS: o público só lê peças ativas; só admin grava.
- Bucket público `pecas-fotos`: `fotos/<id>.jpg` (até 1600px) e `thumbs/<id>.jpg` (400px, usada na lista e no PDF). As fotos são reduzidas no navegador antes do envio.

### Criar um admin

1. Supabase → Authentication → Users → **Add user** (e-mail e senha).
2. SQL Editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'EMAIL-DO-ADMIN';
   ```
3. Em Authentication → Sign In / Providers, deixe **Allow new users to sign up** desligado.

## Variáveis de ambiente

Veja `.env.example`. Todas são públicas (não há chave secreta no projeto).

## Deploy

O projeto `catalogo-dw` da Vercel está ligado a este repositório no GitHub:

- push na `main` publica em produção (https://catalogo-dw-kappa.vercel.app);
- push em outra branch gera um endereço de prévia.

Ao mudar uma variável `NEXT_PUBLIC_*` na Vercel, publique de novo para ela valer.

## Rodar local

```
npm install
npm run dev
```

## Licença

Código sob AGPL-3.0 (ver `LICENSE.md`). O nome, a logo e as fotos da DW Autopeças não fazem parte da licença e não podem ser usados sem autorização.
