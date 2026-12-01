// PISO E TETO POR VEICULO — a camada 1 da sanidade, sem banco nenhum.
//
// Estava dentro de sanidade-preco.ts, que importa o supabase no topo: quem so'
// queria o teto (a tela, o teste) arrastava o banco junto e quebrava sem env.
// Fato puro mora em arquivo puro. sanidade-preco.ts reexporta daqui, entao o
// bot continua chamando o mesmo nome.

// Esses sao os tetos. Acima disso = quase certo que tem erro em algum lugar.
export const LIMITES_PRECO: Record<string, { min: number; max: number }> = {
  carro_comum: { min: 120, max: 500 },
  utilitario: { min: 150, max: 800 },
  hr: { min: 220, max: 1800 },
  caminhao_bau: { min: 500, max: 4000 },
  guincho: { min: 150, max: 800 },
  moto_guincho: { min: 130, max: 600 },
};

export type ResultadoSanidade =
  | { ok: true; preco: number; motivo?: string }
  | { ok: false; precoOriginal: number; motivo: string; tipo: "acima_max" | "anomalia_historica" };

export function validarLimiteAbsoluto(
  preco: number,
  veiculo: string
): ResultadoSanidade {
  const limite = LIMITES_PRECO[veiculo];
  if (!limite) {
    // Veiculo desconhecido: nao trava mas registra
    return { ok: true, preco };
  }

  // ABAIXO DO MINIMO: cobra o minimo automaticamente (nao trava)
  if (preco < limite.min) {
    return {
      ok: true,
      preco: limite.min,
      motivo: `Preco calculado R$ ${preco} abaixo do minimo R$ ${limite.min}, cobrado minimo automaticamente`,
    };
  }

  // ACIMA DO MAXIMO: bloqueia, precisa revisao manual
  if (preco > limite.max) {
    return {
      ok: false,
      precoOriginal: preco,
      motivo: `Preco calculado R$ ${preco} acima do limite R$ ${limite.max} pra ${veiculo}`,
      tipo: "acima_max",
    };
  }

  return { ok: true, preco };
}
