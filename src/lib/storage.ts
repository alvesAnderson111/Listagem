import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  ModoLancamento,
  OrigemRegistro,
  RegistroProducao,
  ResumoProducao,
} from "@/types/producao";

const LOCAL_DATA_DIR = path.join(process.cwd(), "data");
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, "producao.json");

let localWriteQueue: Promise<unknown> = Promise.resolve();

function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

export function getStorageMode(): "supabase" | "local" {
  return getSupabaseConfig() ? "supabase" : "local";
}

function normalizeRecord(raw: Partial<RegistroProducao>): RegistroProducao {
  return {
    data: String(raw.data ?? ""),
    pares: Math.max(0, Math.round(Number(raw.pares ?? 0))),
    observacao: typeof raw.observacao === "string" ? raw.observacao : "",
    origem: raw.origem === "muse" ? "muse" : "manual",
    updated_at:
      typeof raw.updated_at === "string" && raw.updated_at
        ? raw.updated_at
        : new Date().toISOString(),
  };
}

function sortDesc(items: RegistroProducao[]): RegistroProducao[] {
  return [...items].sort((a, b) => b.data.localeCompare(a.data));
}

async function readLocalAll(): Promise<RegistroProducao[]> {
  try {
    const content = await fs.readFile(LOCAL_DATA_FILE, "utf8");
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) return [];
    return sortDesc(parsed.map((item) => normalizeRecord(item)));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
      await fs.writeFile(LOCAL_DATA_FILE, "[]\n", "utf8");
      return [];
    }
    throw err;
  }
}

async function writeLocalAll(items: RegistroProducao[]): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  const sorted = sortDesc(items);
  await fs.writeFile(
    LOCAL_DATA_FILE,
    `${JSON.stringify(sorted, null, 2)}\n`,
    "utf8"
  );
}

function withLocalLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = localWriteQueue.then(fn, fn);
  localWriteQueue = next.catch(() => undefined);
  return next;
}

async function supabaseFetch<T>(
  endpoint: string,
  init: RequestInit = {}
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Configuração do Supabase ausente.");
  }

  const authHeaders: Record<string, string> = {
    apikey: cfg.serviceKey,
    "Content-Type": "application/json",
  };
  // Chaves legadas (JWT) usam Authorization: Bearer; novas chaves sb_secret_* usam apenas apikey
  if (!cfg.serviceKey.startsWith("sb_")) {
    authHeaders.Authorization = `Bearer ${cfg.serviceKey}`;
  }

  const res = await fetch(`${cfg.url}/rest/v1/${endpoint}`, {
    ...init,
    cache: "no-store",
    headers: {
      ...authHeaders,
      ...(init.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase REST erro ${res.status}: ${text || res.statusText}`);
  }

  if (res.status === 204) return [] as unknown as T;
  return (await res.json()) as T;
}

export interface FiltroProducao {
  data?: string;
  mes?: string;
  ano?: string;
}

export async function listarTodosRegistros(): Promise<RegistroProducao[]> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<RegistroProducao[]>(
      "producao?select=data,pares,observacao,origem,updated_at&order=data.desc"
    );
    return sortDesc(rows.map(normalizeRecord));
  }
  return readLocalAll();
}

export function filtrarRegistros(
  todos: RegistroProducao[],
  filtro?: FiltroProducao
): RegistroProducao[] {
  if (!filtro) return todos;
  if (filtro.data) {
    return todos.filter((r) => r.data === filtro.data);
  }
  if (filtro.mes) {
    return todos.filter((r) => r.data.startsWith(`${filtro.mes}-`));
  }
  if (filtro.ano) {
    return todos.filter((r) => r.data.startsWith(`${filtro.ano}-`));
  }
  return todos;
}

export async function obterPorData(
  data: string
): Promise<RegistroProducao | null> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<RegistroProducao[]>(
      `producao?select=data,pares,observacao,origem,updated_at&data=eq.${encodeURIComponent(data)}&limit=1`
    );
    return rows.length > 0 ? normalizeRecord(rows[0]) : null;
  }
  const todos = await readLocalAll();
  return todos.find((r) => r.data === data) ?? null;
}

export interface SalvarRegistroInput {
  data: string;
  pares: number;
  modo: ModoLancamento;
  observacao?: string;
  origem: OrigemRegistro;
}

function mergeObservacao(
  existingObs: string,
  incomingObs: string | undefined,
  modo: ModoLancamento
): string {
  const cleanIncoming = incomingObs?.trim();
  if (modo === "definir") {
    return incomingObs !== undefined ? cleanIncoming ?? "" : existingObs;
  }
  // modo === "somar"
  if (!cleanIncoming) return existingObs;
  if (!existingObs) return cleanIncoming;
  if (existingObs === cleanIncoming) return existingObs;
  return `${existingObs} · ${cleanIncoming}`;
}

export async function salvarRegistro(
  input: SalvarRegistroInput
): Promise<RegistroProducao> {
  const now = new Date().toISOString();

  if (getSupabaseConfig()) {
    const existing = await obterPorData(input.data);
    const totalPares =
      input.modo === "somar" && existing
        ? existing.pares + input.pares
        : input.pares;

    const record: RegistroProducao = {
      data: input.data,
      pares: Math.max(0, Math.round(totalPares)),
      observacao: mergeObservacao(
        existing?.observacao ?? "",
        input.observacao,
        input.modo
      ),
      origem: input.origem,
      updated_at: now,
    };

    const saved = await supabaseFetch<RegistroProducao[]>(
      "producao?on_conflict=data",
      {
        method: "POST",
        headers: {
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(record),
      }
    );

    return saved.length > 0 ? normalizeRecord(saved[0]) : record;
  }

  return withLocalLock(async () => {
    const todos = await readLocalAll();
    const index = todos.findIndex((r) => r.data === input.data);
    const existing = index >= 0 ? todos[index] : null;

    const totalPares =
      input.modo === "somar" && existing
        ? existing.pares + input.pares
        : input.pares;

    const record: RegistroProducao = {
      data: input.data,
      pares: Math.max(0, Math.round(totalPares)),
      observacao: mergeObservacao(
        existing?.observacao ?? "",
        input.observacao,
        input.modo
      ),
      origem: input.origem,
      updated_at: now,
    };

    if (index >= 0) {
      todos[index] = record;
    } else {
      todos.push(record);
    }

    await writeLocalAll(todos);
    return record;
  });
}

export async function excluirRegistro(data: string): Promise<boolean> {
  if (getSupabaseConfig()) {
    const deleted = await supabaseFetch<RegistroProducao[]>(
      `producao?data=eq.${encodeURIComponent(data)}`,
      {
        method: "DELETE",
        headers: {
          Prefer: "return=representation",
        },
      }
    );
    return deleted.length > 0;
  }

  return withLocalLock(async () => {
    const todos = await readLocalAll();
    const next = todos.filter((r) => r.data !== data);
    if (next.length === todos.length) return false;
    await writeLocalAll(next);
    return true;
  });
}

export function calcularResumo(
  todos: RegistroProducao[],
  anoRef: string,
  mesRef: string
): ResumoProducao {
  let totalGeral = 0;
  let totalAno = 0;
  let totalMes = 0;
  let diasProduzidosGeral = 0;
  let diasProduzidosAno = 0;
  let diasProduzidosMes = 0;

  for (const r of todos) {
    totalGeral += r.pares;
    if (r.pares > 0) diasProduzidosGeral += 1;

    if (r.data.startsWith(`${anoRef}-`)) {
      totalAno += r.pares;
      if (r.pares > 0) diasProduzidosAno += 1;
    }
    if (r.data.startsWith(`${mesRef}-`)) {
      totalMes += r.pares;
      if (r.pares > 0) diasProduzidosMes += 1;
    }
  }

  const ordered = sortDesc(todos);

  return {
    totalGeral,
    totalAno,
    totalMes,
    diasProduzidosGeral,
    diasProduzidosAno,
    diasProduzidosMes,
    mediaPorDiaAno:
      diasProduzidosAno > 0 ? Math.round(totalAno / diasProduzidosAno) : 0,
    mediaPorDiaMes:
      diasProduzidosMes > 0 ? Math.round(totalMes / diasProduzidosMes) : 0,
    ultimoRegistro: ordered[0] ?? null,
  };
}
