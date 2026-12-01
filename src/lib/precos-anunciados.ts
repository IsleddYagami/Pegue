// OS "A PARTIR DE" DO SITE — um lugar so', medido contra o motor.
//
// DEFEITO MEDIDO EM 01/Dez/2026: a /carreto anunciava "Mudanca Residencial —
// a partir de R$ 300" enquanto a home anunciava "Mudanca — a partir de
// R$ 500", e o motor nao cobra 300 de piso em veiculo nenhum (utilitario 150,
// HR 225, caminhao bau 500). Numero que ninguem cobra, escrito a mao, e as
// duas paginas se contradizendo na cara do cliente.
//
// Agora todo piso anunciado sai daqui, e daqui sai da tabela da frota
// (lib/veiculos.ts) e da tabela do guincho (lib/guincho.ts). O teste
// (precos-anunciados.test.ts) varre o motor km por km e prova que o piso
// anunciado e' o MENOR numero que o motor chega a cobrar — nunca menos.

import { VEICULOS, type VeiculoChave } from "./veiculos";
import { GUINCHO_VEICULOS } from "./guincho";

function pisoDoVeiculo(chave: VeiculoChave): number {
  const v = VEICULOS.find((x) => x.chave === chave);
  if (!v) throw new Error(`veiculo desconhecido: ${chave}`);
  return v.precoMinimo;
}

/** Carreto / frete pequeno: o menor veiculo da frota. */
export const PISO_FRETE = pisoDoVeiculo("utilitario");

/**
 * Mudanca de casa ou apartamento: o caminhao bau e' o veiculo que faz
 * mudanca completa, e e' o piso dele que vale no anuncio. A /carreto mostra a
 * tabela inteira logo abaixo, com HR e utilitario mais baratos pra carga menor
 * — ninguem fica sem saber que da' pra pagar menos levando menos coisa.
 */
export const PISO_MUDANCA = pisoDoVeiculo("caminhao_bau");

/** Guincho: o veiculo mais barato da tabela do guincho (moto). */
export const PISO_GUINCHO = Math.min(...GUINCHO_VEICULOS.map((v) => v.base));

/** "A partir de R$ 150" — o texto, pra ninguem digitar o numero na mao. */
export function aPartirDe(piso: number): string {
  return `A partir de R$ ${piso}`;
}

/**
 * O PRECO DO AJUDANTE QUE A /CARRETO ANUNCIA.
 *
 * Numero literal de proposito, igual ao `precoMinimo` da frota: este arquivo
 * e' lido por paginas e nao arrasta o motor (bot-utils) pro bundle. A trava em
 * precos-anunciados.test.ts mede os dois contra `precoAjudante`, entao se a
 * tabela do ajudante mudar o teste quebra e o texto muda junto.
 */
export const AJUDANTE_ATE_10KM = 80;
export const AJUDANTE_ACIMA_10KM = 100;
export const KM_DO_AJUDANTE = 10;

/** "Ajudante: +R$ 80 ate 10km, +R$ 100 acima disso." */
export const TEXTO_AJUDANTE = `Ajudante: +R$ ${AJUDANTE_ATE_10KM} ate ${KM_DO_AJUDANTE}km, +R$ ${AJUDANTE_ACIMA_10KM} acima disso.`;
