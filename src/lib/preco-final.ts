// AS DUAS CAMADAS QUE O WHATSAPP SEMPRE APLICOU E A TELA NAO APLICAVA.
//
// DEFEITO MEDIDO EM 01/Dez/2026, conferindo o site contra o motor:
// o bot do WhatsApp, depois de calcular o preco, passa por DUAS camadas antes
// de mostrar numero pro cliente (webhook, calcularEEnviarOrcamento):
//   1. aplicarAjustes — as regras de excecao que o PROPRIO FABIO cria no
//      painel/WhatsApp (tabela ajustes_precos: multiplicador e valor fixo por
//      veiculo, zona, faixa de km, quantidade de itens, com/sem ajudante);
//   2. validarPrecoFinal — sanidade: piso e teto por veiculo, mais comparacao
//      com a media historica. Acima do teto o bot NAO cota: manda pro humano.
//
// A cotacao da tela (/api/cotar) nao fazia nem uma nem outra. Consequencias
// reais, as duas contra a lei da casa:
//   · regra que o Fabio criou valia no WhatsApp e nao valia no site — o mesmo
//     frete com dois precos, e a tela furando a propria regra dele;
//   · preco que o bot considera suspeito (acima do teto do veiculo) ia direto
//     pra tela do cliente, sem ninguem olhar. LEI: jamais cotar sem certeza.
//
// Agora a tela passa pelas MESMAS camadas, com as MESMAS funcoes. Nao ha conta
// nova aqui: so' a ordem do bot, aplicada por veiculo.

import type { PrecoDetalhado } from "./bot-utils";
import { validarLimiteAbsoluto, type ResultadoSanidade } from "./limites-preco";
import { VEICULOS_CHAVES, type VeiculoChave } from "./veiculos";
import { PREMIO_SERVICO } from "./servicos-especiais";
import type { ServicoCarga } from "./itens-carga";

export type TabelaPrecos = Record<VeiculoChave, PrecoDetalhado>;

export interface CenarioFinal {
  km: number;
  zona: string;
  qtdItens: number;
  ajudantes: number;
  /**
   * Frete, descarte ou entulho. O piso e o teto da sanidade sobem no mesmo
   * multiplicador do servico — sem isso, todo entulho (1,8x) estouraria o teto
   * que foi medido em cima de frete e nenhum cliente de entulho veria preco.
   */
  servico?: ServicoCarga;
  /** O veiculo que a pessoa escolheu na tela, quando ela ja' escolheu. */
  veiculoEscolhido?: VeiculoChave | null;
}

/** Por que este veiculo nao pode mostrar preco na tela. */
export type MotivoRevisao = "acima_do_teto" | "anomalia_historica";

export interface PrecoRevisado {
  precos: TabelaPrecos;
  /** Veiculos que nao podem sair na tela, com o motivo. */
  revisao: Partial<Record<VeiculoChave, MotivoRevisao>>;
}

/** Texto unico pra tela e pro WhatsApp quando o preco vai pro humano. */
export const MENSAGEM_REVISAO =
  "Esse pedido saiu de um valor que a gente confere antes de passar. Fala com a gente no WhatsApp que já vai com tudo escrito e a gente te responde com o preço fechado.";

export interface CamadasDeps {
  /** aplicarAjustes do lib/ajustes-precos (regras do Fabio). */
  ajustar: (preco: number, c: {
    veiculo: string;
    zona: string;
    km: number;
    qtdItens: number;
    comAjudante: boolean;
  }) => Promise<number>;
  /** validarComHistorico do lib/sanidade-preco (so' pro veiculo escolhido). */
  historico: (preco: number, c: {
    veiculo: string;
    km: number;
    qtdItens: number;
    temAjudante: boolean;
  }) => Promise<ResultadoSanidade>;
}

/**
 * Soma/subtrai o que as camadas mudaram, mantendo o extrato coerente.
 * O cliente ve linha por linha na tela; se o total nao fechar com as linhas,
 * a tela fica mentindo de outro jeito. O que as regras mudaram entra como
 * `ajuste`, que a tela mostra quando nao e' zero.
 */
export function comAjuste(p: PrecoDetalhado, novoTotal: number): PrecoDetalhado {
  const ajuste = novoTotal - (p.base + p.ajudante + p.elevador + p.escada + p.feriado);
  return { ...p, ajuste: ajuste === 0 ? 0 : ajuste, total: novoTotal };
}

/**
 * Passa a tabela de precos pelas camadas do bot, veiculo por veiculo.
 *
 * ORDEM (a mesma do webhook): ajustes do Fabio -> piso/teto do veiculo ->
 * media historica. O historico roda SO' pro veiculo escolhido, que e' onde o
 * bot roda: e' uma consulta por cotacao, nao tres.
 */
export async function precoDaTela(
  precos: TabelaPrecos,
  cenario: CenarioFinal,
  deps: CamadasDeps,
): Promise<PrecoRevisado> {
  const comAjudante = cenario.ajudantes > 0;
  const fatorDoServico = PREMIO_SERVICO[cenario.servico ?? "frete"];
  const saida = { ...precos } as TabelaPrecos;
  const revisao: Partial<Record<VeiculoChave, MotivoRevisao>> = {};

  for (const chave of VEICULOS_CHAVES) {
    const original = precos[chave];

    // CAMADA 1 — regras de excecao do Fabio.
    const ajustado = await deps.ajustar(original.total, {
      veiculo: chave,
      zona: cenario.zona,
      km: cenario.km,
      qtdItens: cenario.qtdItens,
      comAjudante,
    });

    // CAMADA 2a — piso e teto do veiculo. Abaixo do piso o bot cobra o piso;
    // acima do teto o bot nao cota. A tela faz igual.
    const limite = validarLimiteAbsoluto(ajustado, chave, fatorDoServico);
    if (!limite.ok) {
      revisao[chave] = "acima_do_teto";
      saida[chave] = comAjuste(original, limite.precoOriginal);
      continue;
    }

    saida[chave] = comAjuste(original, limite.preco);
  }

  // CAMADA 2b — media historica, so' no veiculo escolhido (igual ao bot).
  const escolhido = cenario.veiculoEscolhido;
  if (escolhido && !revisao[escolhido]) {
    // Historico so' pra frete: a tabela corridas nao separa servico, e um
    // entulho legitimo custa quase o dobro de um frete do mesmo km —
    // comparar com frete reprovaria todos. Mesma regra do bot.
    if (fatorDoServico === 1) {
      const r = await deps.historico(saida[escolhido].total, {
        veiculo: escolhido,
        km: cenario.km,
        qtdItens: cenario.qtdItens,
        temAjudante: comAjudante,
      });
      if (!r.ok) revisao[escolhido] = "anomalia_historica";
    }
  }

  return { precos: saida, revisao };
}

/** Camadas que nao mexem em nada — quando o banco nao responde. */
const SEM_BANCO: CamadasDeps = {
  ajustar: async (preco) => preco,
  historico: async (preco) => ({ ok: true, preco }),
};

/**
 * As camadas de verdade (banco). So' as rotas usam; teste injeta as suas.
 *
 * FALHA ABERTA DE PROPOSITO: se o banco nao responder, a cotacao sai com o
 * preco do motor em vez de nao sair — ORDEM DO FABIO, 21/Nov/2026:
 * *"ele precisa pelo menos nao travar as pessoas no orcamento, elas devem
 * conseguir orcar pelo site sem erros"*. O piso e o teto por veiculo NAO
 * dependem de banco (lib/limites-preco.ts) e continuam valendo em qualquer
 * caso — ou seja, mesmo nesse cenario a tela ja' esta' mais segura do que
 * estava antes desta camada existir.
 */
export async function camadasDeProducao(): Promise<CamadasDeps> {
  try {
    const [{ aplicarAjustes }, { validarComHistorico }] = await Promise.all([
      import("./ajustes-precos"),
      import("./sanidade-preco"),
    ]);
    return {
      ajustar: async (preco, c) => {
        try {
          return (await aplicarAjustes(preco, c)).precoFinal;
        } catch (e) {
          console.error("[preco-final] regras de ajuste indisponiveis:", (e as Error)?.message);
          return preco;
        }
      },
      historico: async (preco, c) => {
        try {
          return await validarComHistorico(preco, c);
        } catch (e) {
          console.error("[preco-final] historico indisponivel:", (e as Error)?.message);
          return { ok: true, preco };
        }
      },
    };
  } catch (e) {
    console.error("[preco-final] camadas indisponiveis, cotando so' com o motor:", (e as Error)?.message);
    return SEM_BANCO;
  }
}

/**
 * O caminho que as rotas usam: camadas de verdade, uma linha.
 * Tanto a cotacao (/api/cotar) quanto o fechamento do pedido (/api/pedido)
 * passam por aqui — se so' uma passasse, a tela mostraria um numero e o pedido
 * nasceria com outro.
 */
export async function precoDaTelaProducao(
  precos: TabelaPrecos,
  cenario: CenarioFinal,
): Promise<PrecoRevisado> {
  return precoDaTela(precos, cenario, await camadasDeProducao());
}
