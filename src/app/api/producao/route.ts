import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  formatDateBR,
  getHojeSaoPaulo,
  isValidDateYYYYMMDD,
  isValidMonthYYYYMM,
  isValidYearYYYY,
} from "@/lib/date";
import {
  calcularResumo,
  excluirRegistro,
  filtrarRegistros,
  getStorageMode,
  listarTodosRegistros,
  salvarRegistro,
} from "@/lib/storage";
import type { ModoLancamento, OrigemRegistro } from "@/types/producao";

export const dynamic = "force-dynamic";

function safeCompareTokens(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isSameOriginUiRequest(request: NextRequest): boolean {
  if (request.headers.get("x-listagem-ui") !== "1") return false;
  if (request.headers.get("x-api-client") === "muse") return false;

  const host = request.headers.get("host");
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return false;
}

function authorizeWriteRequest(request: NextRequest): NextResponse | null {
  const token = process.env.MUSE_API_TOKEN?.trim() || "";
  if (!token) return null;

  const authHeader = request.headers.get("authorization");
  if (authHeader !== null) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !safeCompareTokens(match[1].trim(), token)) {
      return NextResponse.json(
        { error: "Token inválido. Verifique o header Authorization: Bearer <MUSE_API_TOKEN>." },
        { status: 401 }
      );
    }
    return null;
  }

  if (isSameOriginUiRequest(request)) {
    return null;
  }

  return NextResponse.json(
    {
      error:
        "Autenticação obrigatória para chamadas externas. Envie Authorization: Bearer <MUSE_API_TOKEN>.",
    },
    { status: 401 }
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const data = searchParams.get("data")?.trim() || undefined;
    const mes = searchParams.get("mes")?.trim() || undefined;
    const ano = searchParams.get("ano")?.trim() || undefined;

    if (data && !isValidDateYYYYMMDD(data)) {
      return NextResponse.json(
        { error: "Parâmetro 'data' inválido. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }
    if (mes && !isValidMonthYYYYMM(mes)) {
      return NextResponse.json(
        { error: "Parâmetro 'mes' inválido. Use YYYY-MM." },
        { status: 400 }
      );
    }
    if (ano && !isValidYearYYYY(ano)) {
      return NextResponse.json(
        { error: "Parâmetro 'ano' inválido. Use YYYY." },
        { status: 400 }
      );
    }

    const hoje = getHojeSaoPaulo();
    const anoRef = ano || (mes ? mes.slice(0, 4) : hoje.slice(0, 4));
    const mesRef = mes || hoje.slice(0, 7);

    const todos = await listarTodosRegistros();
    const registros = filtrarRegistros(todos, { data, mes, ano });
    const resumo = calcularResumo(todos, anoRef, mesRef);

    return NextResponse.json({
      registros,
      ...(data ? { registro: registros[0] ?? null } : {}),
      resumo,
      storageMode: getStorageMode(),
      hoje,
      anoRef,
      mesRef,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao consultar produção.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = authorizeWriteRequest(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as {
      data?: unknown;
      pares?: unknown;
      quantidade?: unknown;
      modo?: unknown;
      observacao?: unknown;
      origem?: unknown;
    };

    const dataStr =
      typeof body.data === "string" && body.data.trim()
        ? body.data.trim()
        : getHojeSaoPaulo();

    if (!isValidDateYYYYMMDD(dataStr)) {
      return NextResponse.json(
        { error: "Campo 'data' inválido. Use o formato YYYY-MM-DD." },
        { status: 400 }
      );
    }

    const rawQuantidade =
      body.pares !== undefined ? body.pares : body.quantidade;
    const paresNum = Number(rawQuantidade);
    if (
      rawQuantidade === undefined ||
      rawQuantidade === null ||
      rawQuantidade === "" ||
      !Number.isFinite(paresNum) ||
      paresNum < 0 ||
      !Number.isInteger(paresNum)
    ) {
      return NextResponse.json(
        {
          error:
            "Campo 'pares' (ou 'quantidade') deve ser um número inteiro maior ou igual a zero.",
        },
        { status: 400 }
      );
    }

    const origem: OrigemRegistro = body.origem === "muse" ? "muse" : "manual";

    let modo: ModoLancamento;
    if (body.modo === "somar" || body.modo === "definir") {
      modo = body.modo;
    } else {
      modo = origem === "muse" ? "somar" : "definir";
    }

    const observacao =
      typeof body.observacao === "string" ? body.observacao : undefined;

    const registro = await salvarRegistro({
      data: dataStr,
      pares: paresNum,
      modo,
      observacao,
      origem,
    });

    const dataBR = formatDateBR(dataStr);
    const mensagem =
      modo === "somar"
        ? `Registrado com sucesso: +${paresNum} pares em ${dataBR} (total do dia: ${registro.pares} pares).`
        : `Registrado com sucesso: ${registro.pares} pares em ${dataBR}.`;

    return NextResponse.json({ registro, mensagem, ok: true });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: "JSON inválido no corpo da requisição." },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : "Erro ao salvar produção.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const authError = authorizeWriteRequest(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const data = searchParams.get("data")?.trim() || "";

    if (!isValidDateYYYYMMDD(data)) {
      return NextResponse.json(
        { error: "Parâmetro 'data' obrigatório no formato YYYY-MM-DD." },
        { status: 400 }
      );
    }

    const removed = await excluirRegistro(data);
    if (!removed) {
      return NextResponse.json(
        { error: `Nenhum registro encontrado para ${data}.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao excluir registro.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
