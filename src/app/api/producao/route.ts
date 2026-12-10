import { NextRequest, NextResponse } from "next/server";
import {
  authorizeWriteRequest,
  hasValidSession,
  isAuthConfigured,
} from "@/lib/auth";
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

const MAX_PARES_PER_DAY = 1_000_000;
const MAX_OBSERVACAO_LENGTH = 280;

function sanitizeObservacao(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .trim()
    .slice(0, MAX_OBSERVACAO_LENGTH);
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
      authRequired: isAuthConfigured(),
      authenticated: hasValidSession(request),
    });
  } catch (err) {
    console.error("[api/producao]", err);
    return NextResponse.json(
      { error: "Erro interno ao processar dados de produção." },
      { status: 500 }
    );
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
      !Number.isInteger(paresNum) ||
      paresNum < 0 ||
      paresNum > MAX_PARES_PER_DAY
    ) {
      return NextResponse.json(
        {
          error: `Campo 'pares' (ou 'quantidade') deve ser um número inteiro entre 0 e ${MAX_PARES_PER_DAY.toLocaleString("pt-BR")}.`,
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

    const observacao = sanitizeObservacao(body.observacao);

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
    console.error("[api/producao]", err);
    return NextResponse.json(
      { error: "Erro interno ao processar dados de produção." },
      { status: 500 }
    );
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
    console.error("[api/producao]", err);
    return NextResponse.json(
      { error: "Erro interno ao processar dados de produção." },
      { status: 500 }
    );
  }
}
