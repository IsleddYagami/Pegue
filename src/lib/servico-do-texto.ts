// ENTULHO E DESCARTE ESCRITOS COM AS PALAVRAS DO CLIENTE.
//
// POR QUE EXISTE (01/Dez/2026, ordem dele: "leva pro zap"):
// a tela sabe que um pedido e' entulho ou descarte porque a pessoa marca o
// item num catalogo — cada item carrega a marca `servico` (lib/itens-carga).
// O WhatsApp NAO tem catalogo: chega texto livre ("preciso tirar entulho de
// obra", "um sofa velho pra jogar fora"). Resultado medido na auditoria de
// 01/Dez: o MESMO servico custava 1,8x no site e preco de frete comum no
// WhatsApp, e o entulho ia sem os 3 ajudantes que o Fabio exigiu em 15/Nov
// ("precisa de no minimo 3 pessoas").
//
// O QUE ESTE ARQUIVO FAZ: le o texto e devolve frete, descarte ou entulho.
// O PRECO continua saindo de lib/servicos-especiais.ts — os multiplicadores
// sao de la', nao daqui. Um servico, uma tabela, dois canais.
//
// POR QUE E' LISTA DE PALAVRA, E NAO IA: preco nao pode depender de uma
// chamada que as vezes volta diferente. LEI: jamais cotar sem certeza. Entao
// so' entram marcas FORTES, que so' aparecem quando e' aquilo mesmo — e o bot
// DIZ pro cliente o que entendeu, pra ele corrigir com "EDITAR" se errei.
// Em caso de duvida o texto cai em "frete", que e' o mais barato: errar pra
// menos e' recusavel, errar pra mais e' cobrar do cliente o que ele nao pediu.

import type { ServicoCarga } from "./itens-carga";

/** Tira acento, caixa e espaco repetido — "DEMOLIÇÃO" vira "demolicao". */
export function textoComparavel(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * ENTULHO — material de obra. Marcas fortes, nenhuma ambigua.
 * "obra" sozinho NAO entra de proposito: "levar material pra obra" e' frete de
 * material novo, nao remocao de entulho.
 */
export const MARCAS_ENTULHO = [
  "entulho",
  "cacamba",
  "escombro",
  "demolicao",
  "resto de obra",
  "restos de obra",
  "resto de construcao",
  "restos de construcao",
  "sobra de obra",
  "sobras de obra",
  "lixo de obra",
  "bota fora",
  "bota-fora",
] as const;

/**
 * DESCARTE — coisa velha que vai fora. Tambem so' marca forte: "lixo" sozinho
 * nao entra (cabe em "saco de lixo" no meio de uma mudanca).
 */
export const MARCAS_DESCARTE = [
  "descarte",
  "descartar",
  "jogar fora",
  "jogar no lixo",
  "por no lixo",
  "ir pro lixo",
  "levar pro lixo",
  "lixao",
  "ecoponto",
  "sucata",
  "ferro velho",
  "desapego",
] as const;

/**
 * O servico que o texto pede. Entulho manda em descarte (mesma regra da tela:
 * quem manda e' o item mais trabalhoso).
 */
export function servicoDoTexto(texto: string | null | undefined): ServicoCarga {
  if (!texto) return "frete";
  const t = textoComparavel(texto);
  if (!t) return "frete";
  if (MARCAS_ENTULHO.some((m) => t.includes(m))) return "entulho";
  if (MARCAS_DESCARTE.some((m) => t.includes(m))) return "descarte";
  return "frete";
}

/** O que o bot escreve pro cliente conferir o que foi entendido. */
export const AVISO_SERVICO: Record<ServicoCarga, string | null> = {
  frete: null,
  descarte:
    "Entendi como *descarte* (coisa velha que vai fora). O valor ja' inclui levar o material pro lugar certo. Se eu entendi errado, digita *EDITAR*.",
  entulho:
    "Entendi como *remocao de entulho*. Esse servico vai com *3 ajudantes* e ja' inclui o descarte do material. Se eu entendi errado, digita *EDITAR*.",
};
