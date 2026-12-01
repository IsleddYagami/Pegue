// A CONVERSA DE EXEMPLO DA HOME E DA /SIMULAR — com o preco do motor.
//
// DEFEITO MEDIDO EM 01/Dez/2026, conferindo todo preco escrito no site contra
// o motor: a home e a /simular mostravam "Conversa real" com
//   "✅ R$ 248 — 17km · HR · sem ajudante"
// e o motor cobra R$ 408 pelo MESMO frete (17 km, HR, sem ajudante). Ou seja:
// a pessoa chegava no cotador esperando 248 e via 408 — 160 reais a mais que
// a propaganda, nas duas paginas mais vistas do site. Numero digitado a mao,
// que ninguem nunca cobrou.
//
// Agora o numero mora aqui e o teste (exemplo-conversa.test.ts) mede ele
// contra calcularPrecos. Se a tabela de preco mudar, o teste quebra e o
// exemplo e' corrigido junto — nao ha como a propaganda e a cotacao se
// separarem de novo em silencio.

import type { VeiculoChave } from "./veiculos";

export const EXEMPLO_CONVERSA: {
  km: number;
  veiculo: VeiculoChave;
  veiculoNome: string;
  ajudantes: number;
  /** MEDIDO: calcularPrecos(km, veiculo, false, 0, false, "").padrao.total */
  total: number;
} = {
  km: 17,
  veiculo: "hr",
  veiculoNome: "HR",
  ajudantes: 0,
  total: 408,
};

/** "17km · HR · sem ajudante" — um texto so' pras duas paginas. */
export const EXEMPLO_DETALHE = `${EXEMPLO_CONVERSA.km}km · ${EXEMPLO_CONVERSA.veiculoNome} · sem ajudante`;
