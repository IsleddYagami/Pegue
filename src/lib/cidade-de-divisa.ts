// Segunda chance pra BAIRRO DE DIVISA.
//
// A trava de cidade (lib/cotacao) recusa quando o mapa confirma uma cidade
// diferente da que a pessoa escolheu. Isso esta certo pro caso que motivou a
// trava — "Centro, Sao Paulo" caindo em Diadema — mas pegava junto um caso
// legitimo: Alphaville e' endereco de Barueri e o mapa devolve Santana de
// Parnaiba. Medido em 21/Nov/2026: o ponto fica a 4,2 km do centro de Barueri
// e a cotacao da' 15,0 km contra 15,1 km do centro — o mesmo preco.
//
// Entao: so' quando a primeira decisao recusou por cidade, a gente busca o
// centro da cidade ESCOLHIDA e decide de novo. Uma chamada a mais de geocode,
// e so' no caso raro — nao em toda cotacao.

import { geocodeAddress } from "@/lib/bot-utils";
import {
  decidirCotacao,
  cidadeConfere,
  type Cotacao,
  type PedidoCotacao,
  type Ponto,
  type Recusa,
} from "@/lib/cotacao";

/**
 * Decide a cotacao e, se a recusa for de cidade, tenta de novo com o centro da
 * cidade escolhida em maos. Qualquer outra recusa volta na hora.
 */
/**
 * Busca o centro das cidades ESCOLHIDAS, so' das pontas que divergiram do
 * mapa. Serve pro frete e pro guincho — a regra e' a mesma nos dois.
 */
export async function centrosDaDivisa(
  cidadeOrigem: string | null,
  cidadeDestino: string | null,
  geoOrigem: Ponto | null,
  geoDestino: Ponto | null,
): Promise<{ origem: Ponto | null; destino: Ponto | null }> {
  const precisaOrigem = !!geoOrigem && !cidadeConfere(cidadeOrigem, geoOrigem.cidade);
  const precisaDestino = !!geoDestino && !cidadeConfere(cidadeDestino, geoDestino.cidade);

  const [origem, destino] = await Promise.all([
    precisaOrigem && cidadeOrigem ? geocodeAddress(`${cidadeOrigem}, SP`) : null,
    precisaDestino && cidadeDestino ? geocodeAddress(`${cidadeDestino}, SP`) : null,
  ]);

  return { origem, destino };
}

export async function decidirCotacaoComDivisa(
  pedido: PedidoCotacao,
  geoOrigem: Ponto | null,
  geoDestino: Ponto | null,
): Promise<Cotacao | Recusa> {
  const primeira = decidirCotacao(pedido, geoOrigem, geoDestino);
  if (primeira.ok || primeira.motivo !== "cidade_nao_confere") return primeira;

  const centros = await centrosDaDivisa(
    pedido.cidadeOrigem,
    pedido.cidadeDestino,
    geoOrigem,
    geoDestino,
  );

  return decidirCotacao(pedido, geoOrigem, geoDestino, centros);
}
