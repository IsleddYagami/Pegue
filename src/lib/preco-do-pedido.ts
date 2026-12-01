// A CONTA QUE FECHA O PRECO, NUM LUGAR SO' — tela e WhatsApp.
//
// Depois do motor (bot-utils.calcularPrecos) ainda faltam dois passos, e a
// ORDEM deles muda o valor:
//   1. somar os ajudantes alem do primeiro;
//   2. aplicar o premio do servico (descarte 1,3x, entulho 1,8x) em cima do
//      total JA' com os ajudantes — ordem do Fabio, 15/Nov/2026: o premio tem
//      que pegar o trabalho inteiro. Se entrasse antes, 3 pessoas num entulho
//      sairiam pelo preco de frete comum.
//
// Ate 01/Dez/2026 essa composicao existia so' na tela (lib/cotacao). O bot do
// WhatsApp somava ajudante na mao (e so' sabia somar o segundo) e nao conhecia
// premio nenhum: o MESMO entulho custava 1,8x no site e preco de frete comum
// no WhatsApp. Agora os dois chamam esta funcao.

import { extraDeAjudantes, type PrecoDetalhado } from "./bot-utils";
import type { ServicoCarga } from "./itens-carga";
import { aplicarPremio } from "./servicos-especiais";

/**
 * Fecha o preco de UM veiculo: ajudantes extras + premio do servico.
 *
 * @param ajudantes Quantos ajudantes vao DE VERDADE (ja' passado por
 *   `ajudantesDoServico`, que garante os 3 do entulho).
 */
export function fecharPreco(
  preco: PrecoDetalhado,
  km: number,
  ajudantes: number,
  servico: ServicoCarga,
): PrecoDetalhado {
  const extra = extraDeAjudantes(km, ajudantes);
  const comAjudantes: PrecoDetalhado =
    extra > 0
      ? { ...preco, ajudante: preco.ajudante + extra, total: preco.total + extra }
      : preco;
  return aplicarPremio(comAjudantes, servico);
}
