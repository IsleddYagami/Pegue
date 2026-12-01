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

/**
 * O TETO ANDA JUNTO COM O SERVICO — 01/Dez/2026.
 *
 * Os limites acima foram medidos em cima de FRETE. Quando o Fabio mandou
 * cobrar entulho 1,8x e descarte 1,3x (15/Nov), um entulho CERTO passou a
 * estourar o teto: utilitario de 19,8 km com 3 ajudantes da' R$ 1.046 contra
 * teto de 800 — ou seja, a trava de "preco absurdo" passaria a disparar em
 * todo entulho, e nenhum cliente de entulho veria preco. Entao o teto (e o
 * piso) sobem no mesmo multiplicador do servico: a trava continua pegando
 * absurdo, mas nao chama de absurdo o preco que a propria regra dele mandou
 * cobrar. Quem passa o fator e' quem conhece o servico (lib/preco-final e o
 * webhook); sem fator, nada muda.
 */
export function validarLimiteAbsoluto(
  preco: number,
  veiculo: string,
  fatorDoServico: number = 1
): ResultadoSanidade {
  const bruto = LIMITES_PRECO[veiculo];
  const fator = Number.isFinite(fatorDoServico) && fatorDoServico > 0 ? fatorDoServico : 1;
  const limite = bruto
    ? { min: Math.round(bruto.min * fator), max: Math.round(bruto.max * fator) }
    : undefined;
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
