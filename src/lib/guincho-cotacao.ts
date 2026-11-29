// QUEM DECIDE SE SAI PRECO DE GUINCHO.
//
// Mesma lei do frete, mesmas travas, na mesma ordem: area atendida, as duas
// pontas confirmadas pelo mapa, dentro de Sao Paulo, e o mapa confirmando a
// MESMA cidade que a pessoa escolheu na tela. Qualquer duvida vira humano —
// jamais cotar sem certeza.
//
// Isto aqui NAO e' uma segunda regra de cotacao: as funcoes de guarda sao as
// mesmas de lib/cotacao, importadas. O que muda e' so' a conta do preco, que
// vem de lib/guincho (a tabela que o WhatsApp ja' cobra).

import { calcularDistanciaKm, detectarZona } from "@/lib/bot-utils";
import {
  foraDoEstado,
  pontoDaCidadeEscolhida,
  MAX_ENDERECO,
  type MotivoRecusa,
  type Ponto,
  type Recusa,
} from "@/lib/cotacao";
import {
  agoraEmSaoPaulo,
  ehGuinchoChave,
  precoGuincho,
  type GuinchoChave,
  type PrecoGuincho,
  type QuandoGuincho,
} from "@/lib/guincho";

export interface PedidoGuincho {
  origem: string;
  destino: string;
  cidadeOrigem: string | null;
  cidadeDestino: string | null;
  veiculo: GuinchoChave;
  quando: QuandoGuincho;
}

export type CotacaoGuincho = {
  ok: true;
  km: number;
  veiculo: GuinchoChave;
  quando: QuandoGuincho;
  preco: PrecoGuincho;
  cidadeOrigem: string | null;
  cidadeDestino: string | null;
};

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_ENDERECO) : "";
}

export function normalizarPedidoGuincho(body: unknown): PedidoGuincho | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;

  const origem = texto(b.origem);
  const destino = texto(b.destino);
  if (!origem || !destino) return null;
  if (!ehGuinchoChave(b.veiculo)) return null;

  const cidade = (v: unknown): string | null =>
    typeof v === "string" && v.trim() ? v.trim() : null;

  return {
    origem,
    destino,
    cidadeOrigem: cidade(b.cidadeOrigem),
    cidadeDestino: cidade(b.cidadeDestino),
    veiculo: b.veiculo,
    // Tudo que nao for "agora" e' agendado — agendado e' o caso sem taxa, e'
    // o lado seguro de errar.
    quando: b.quando === "agora" ? "agora" : "agendado",
  };
}

export function areaIndisponivelGuincho(pedido: PedidoGuincho): boolean {
  return (
    detectarZona(pedido.destino) === "indisponivel" ||
    detectarZona(pedido.origem) === "indisponivel"
  );
}

export function decidirGuincho(
  pedido: PedidoGuincho,
  geoOrigem: Ponto | null,
  geoDestino: Ponto | null,
  /** Centro da cidade escolhida, so' usado quando a cidade do mapa diverge. */
  centros?: { origem?: Ponto | null; destino?: Ponto | null },
  /** Momento das taxas, no fuso de Sao Paulo. Parametro pra poder testar. */
  agora: Date = agoraEmSaoPaulo(),
): CotacaoGuincho | Recusa {
  const recusa = (motivo: MotivoRecusa, precisaHumano = true): Recusa => ({
    ok: false,
    motivo,
    precisaHumano,
  });

  if (areaIndisponivelGuincho(pedido)) return recusa("area_indisponivel");
  if (!geoOrigem) return recusa("origem_nao_validada");
  if (!geoDestino) return recusa("destino_nao_validado");
  if (foraDoEstado(geoOrigem)) return recusa("origem_fora_do_estado");
  if (foraDoEstado(geoDestino)) return recusa("destino_fora_do_estado");

  if (
    !pontoDaCidadeEscolhida(pedido.cidadeOrigem, geoOrigem, centros?.origem) ||
    !pontoDaCidadeEscolhida(pedido.cidadeDestino, geoDestino, centros?.destino)
  ) {
    return recusa("cidade_nao_confere");
  }

  const km = calcularDistanciaKm(geoOrigem.lat, geoOrigem.lng, geoDestino.lat, geoDestino.lng);
  if (km <= 0) return recusa("mesma_origem_e_destino", false);

  return {
    ok: true,
    km,
    veiculo: pedido.veiculo,
    quando: pedido.quando,
    preco: precoGuincho(km, pedido.veiculo, pedido.quando, agora),
    cidadeOrigem: geoOrigem.cidade ?? null,
    cidadeDestino: geoDestino.cidade ?? null,
  };
}
