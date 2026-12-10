export type OrigemRegistro = "manual" | "muse";

export type ModoLancamento = "definir" | "somar";

export interface RegistroProducao {
  data: string; // YYYY-MM-DD
  pares: number;
  observacao: string;
  origem: OrigemRegistro;
  updated_at: string; // ISO timestamp
}

export interface ResumoProducao {
  totalGeral: number;
  totalAno: number;
  totalMes: number;
  diasProduzidosGeral: number;
  diasProduzidosAno: number;
  diasProduzidosMes: number;
  mediaPorDiaAno: number;
  mediaPorDiaMes: number;
  ultimoRegistro: RegistroProducao | null;
}

export interface ApiProducaoGetResponse {
  registros: RegistroProducao[];
  registro?: RegistroProducao | null;
  resumo: ResumoProducao;
  storageMode: "supabase" | "local";
  hoje: string;
  anoRef: string;
  mesRef: string;
  authRequired: boolean;
  authenticated: boolean;
}
