# Listagem — Controle de Produção de Solas

Sistema pessoal em **Next.js (App Router) + TypeScript + Tailwind CSS + Three.js** para registrar e consultar a quantidade de pares de sola produzidos ao longo do ano, com capa 3D interativa e integração direta com o **Muse (WhatsApp)** via API.

---

## 1. Rodar localmente (zero configuração)

Em desenvolvimento local, se nenhuma variável do Supabase estiver definida, os registros são salvos automaticamente em `data/producao.json`.

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

---

## 2. Colocar online com custo zero (Supabase + Vercel)

### Passo 1 — Criar banco grátis no Supabase
1. Crie uma conta e um projeto gratuito em [supabase.com](https://supabase.com).
2. No menu **SQL Editor**, cole e execute o conteúdo de [`supabase-schema.sql`](./supabase-schema.sql) para criar a tabela `producao` em 1 clique.
3. Em **Project Settings -> API**, copie:
   - `Project URL` (`SUPABASE_URL`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`)

### Passo 2 — Publicar grátis na Vercel
1. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório `alvesAnderson111/Listagem`.
2. Em **Environment Variables**, adicione:
   - `SUPABASE_URL` = URL do seu projeto Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = chave `service_role` do Supabase
   - `MUSE_API_TOKEN` = crie um token secreto forte (ex.: `lst_9f8a7b6c5d4e3f2a1b`)
3. Clique em **Deploy**.

### Passo 3 — Validar o deploy
Acesse `https://<seu-site>.vercel.app/api/health` no navegador. A resposta esperada é:

```json
{
  "ok": true,
  "storage": "supabase",
  "authConfigured": true,
  "timestamp": "2026-12-09T22:00:00.000Z"
}
```

---

## 3. Conectar o Muse (WhatsApp)

Quando o usuário enviar uma mensagem no WhatsApp (ex.: *"Produzi 120 pares hoje"*), configure o **Muse** para fazer uma chamada HTTP:

- **Método:** `POST`
- **URL:** `https://<seu-site>.vercel.app/api/producao`
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: Bearer <MUSE_API_TOKEN>`
- **Body JSON:**
  ```json
  {
    "pares": 120,
    "origem": "muse",
    "observacao": "Lote enviado via WhatsApp"
  }
  ```

> O campo `data` (`YYYY-MM-DD`) é opcional: se omitido, a API usa a data de hoje no fuso `America/Sao_Paulo`.  
> O campo `pares` também aceita o nome `quantidade`.  
> Com `"origem": "muse"`, vários envios no mesmo dia são **somados** automaticamente (`modo: "somar"`).

### Prompt pronto para instruir o Muse
```text
Sempre que eu informar quantos pares de sola foram produzidos, faça uma requisição POST para https://<seu-site>.vercel.app/api/producao com o header "Authorization: Bearer <MUSE_API_TOKEN>" e o JSON:
{
  "pares": <numero_inteiro>,
  "origem": "muse",
  "observacao": "<resumo_opcional>"
}
Se eu informar uma data específica, inclua "data": "YYYY-MM-DD". Depois responda no WhatsApp confirmando com o texto retornado no campo "mensagem" da API.

Se eu perguntar quantos pares foram produzidos em um dia, mês ou ano, faça GET para:
- Dia: https://<seu-site>.vercel.app/api/producao?data=YYYY-MM-DD
- Mês: https://<seu-site>.vercel.app/api/producao?mes=YYYY-MM
- Ano: https://<seu-site>.vercel.app/api/producao?ano=YYYY
```
