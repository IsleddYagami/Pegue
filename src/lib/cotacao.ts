// Decisao da cotacao do site, separada do I/O pra poder ser testada.
// A rota /api/cotar faz rate limit e geocode; TODA a regra de "pode cotar ou nao"
// mora aqui.
//
// LEI: jamais cotar sem certeza. Esta camada so devolve preco quando os dois
// enderecos foram confirmados pelo geocoder, caem dentro do estado de Sao Paulo
// e a area e atendida. Em qualquer outro caso devolve recusa com motivo —
// nunca um numero aproximado.

import {
  calcularDistanciaKm,
  calcularPrecosCompleto,
  detectarZona,
  precoAjudante,
} from "./bot-utils";
import {
  normalizarItensRecebidos,
  servicoDaCarga,
  type ServicoCarga,
} from "./itens-carga";
import { ajudantesDoServico, aplicarPremio } from "./servicos-especiais";

export const MAX_ENDERECO = 200;
export const MAX_ANDARES = 30;

/**
 * Teto de ajudantes na cotacao da tela. A tela oferece 0, 1 e 2; o teto aqui
 * existe pra request forjado nao pedir 99 ajudantes e inflar o total.
 */
export const MAX_AJUDANTES = 3;

export type MotivoRecusa =
  | "faltou_endereco"
  | "area_indisponivel"
  | "origem_nao_validada"
  | "destino_nao_validado"
  | "origem_fora_do_estado"
  | "destino_fora_do_estado"
  | "mesma_origem_e_destino"
  | "cidade_nao_confere";

export interface PedidoCotacao {
  origem: string;
  destino: string;
  /** true quando ajudantes >= 1. Mantido porque o motor de preco pede booleano. */
  ajudante: boolean;
  /** Quantos ajudantes (0..MAX_AJUDANTES). Ordem do Fabio, 7/Nov/2026. */
  ajudantes: number;
  elevador: boolean;
  andares: number;
  dataAgendada: string | null;
  /**
   * Servico que a carga pede: frete, descarte ou entulho. Sai dos ITENS, pelo
   * catalogo, aqui no servidor — o navegador manda os ids, nao manda o
   * servico. Corpo forjado nao consegue pedir remocao de entulho com preco de
   * frete.
   */
  servico: ServicoCarga;
  /** m³ do que vai pro descarte. Vai pro pedido e pro atendimento. */
  volumeDescarteM3: number;
  /**
   * Quantas linhas de item a pessoa marcou (minimo 1). Serve pras camadas que
   * o bot do WhatsApp sempre aplicou: as regras de excecao do Fabio
   * (ajustes_precos tem faixa de qtd_itens) e a sanidade historica.
   */
  qtdItens: number;
  /**
   * A cidade que a PESSOA escolheu na tela, pra cada ponta. Serve pra uma coisa
   * so': conferir se o mapa entendeu a mesma cidade que ela disse.
   *
   * Por que existe (21/Nov/2026): a tela monta o endereco como
   * "<bairro>, <cidade>, SP" com o texto que a pessoa digitou. Se o que ela
   * digitou nao for bairro daquela cidade, o Google acha OUTRO lugar e NAO
   * marca partial — a unica trava que existia aqui. Medido no site no ar:
   * "Centro, Sao Paulo, SP" caia em DIADEMA, 29,2 km, mesmo ponto de
   * "Centro, Diadema, SP" (a capital nao tem bairro "Centro" oficial).
   * Saia preco de Diadema pra quem disse Sao Paulo.
   *
   * null = nao informado (e o caso do bot do WhatsApp, que recebe texto livre
   * e nao tem cidade escolhida): a conferencia nao roda e nada muda pra ele.
   */
  cidadeOrigem: string | null;
  cidadeDestino: string | null;
}

/** Tira acento, caixa e espaco sobrando, pra comparar nome de cidade. */
export function nomeComparavel(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Ate onde um bairro pode "vazar" pra cidade vizinha sem que isso seja erro.
 *
 * Medido no site no ar em 21/Nov/2026, com a propria cotacao de regua —
 * distancia entre o ponto que o mapa achou e o CENTRO da cidade escolhida:
 *   Alphaville, escolhida Barueri (o mapa diz Santana de Parnaiba) ... 4,2 km
 *   "Centro, Sao Paulo" (o mapa diz Diadema) ......................  18,6 km
 *   "cotia" + Sao Paulo (o mapa diz Cotia) ........................  38,7 km
 * O primeiro e' bairro de divisa, e o preco sai igual (15,0 km contra 15,1).
 * Os outros dois sao lugar errado mesmo. 8 km fica com folga no meio.
 */
export const TOLERANCIA_BORDA_KM = 8;

/**
 * A cidade que o mapa confirmou bate com a que a pessoa escolheu?
 * Sem uma das duas, nao da pra conferir — e ai nao reprova (quem nao informa
 * cidade, como o bot, segue como antes).
 */
export function cidadeConfere(
  escolhida: string | null | undefined,
  confirmada: string | null | undefined,
): boolean {
  const a = nomeComparavel(escolhida);
  const b = nomeComparavel(confirmada);
  if (!a || !b) return true;
  return a === b;
}

export type Ponto = { lat: number; lng: number; uf?: string | null; cidade?: string | null };

/**
 * O ponto que o mapa achou pode ser aceito como sendo da cidade escolhida?
 *
 * Bate o nome: sim. Nao bate: so' se o ponto estiver perto do centro da cidade
 * escolhida (bairro de divisa). Sem o centro em maos, nao da pra ter certeza —
 * e sem certeza nao sai preco.
 */
export function pontoDaCidadeEscolhida(
  escolhida: string | null | undefined,
  ponto: Ponto,
  centroDaEscolhida?: Ponto | null,
): boolean {
  if (cidadeConfere(escolhida, ponto.cidade)) return true;
  if (!centroDaEscolhida) return false;
  const d = calcularDistanciaKm(
    ponto.lat,
    ponto.lng,
    centroDaEscolhida.lat,
    centroDaEscolhida.lng,
  );
  return d <= TOLERANCIA_BORDA_KM;
}

/**
 * A Pegue atende o estado de Sao Paulo: capital, litoral paulista e interior
 * paulista. Fora disso nao sai preco na tela — vai pro atendimento.
 */
export const UF_ATENDIDA = "SP";

/**
 * Caixa do estado de Sao Paulo, usada SO quando o geocoder nao disse a UF.
 * E rede de seguranca, nao fronteira: generosa nas bordas de proposito, mas
 * corta de longe qualquer coisa fora do estado (Manaus, Bahia, Sul do Parana).
 */
const CAIXA_SP = { latMin: -25.4, latMax: -19.7, lngMin: -53.2, lngMax: -44.1 };

/** Ponto que a Pegue nao atende: outra UF, ou fora da caixa quando a UF e desconhecida. */
export function foraDoEstado(p: Ponto): boolean {
  const uf = typeof p.uf === "string" ? p.uf.trim().toUpperCase() : "";
  if (uf) return uf !== UF_ATENDIDA;
  return (
    p.lat < CAIXA_SP.latMin ||
    p.lat > CAIXA_SP.latMax ||
    p.lng < CAIXA_SP.lngMin ||
    p.lng > CAIXA_SP.lngMax
  );
}

export type Recusa = { ok: false; motivo: MotivoRecusa; precisaHumano: boolean };

export type Cotacao = {
  ok: true;
  km: number;
  // Cidade que o geocoder confirmou pra cada ponta. Vai pra tela: e assim que
  // o cliente percebe que "Pompeia" virou a cidade do interior e nao o bairro.
  cidadeOrigem: string | null;
  cidadeDestino: string | null;
  zona: ReturnType<typeof detectarZona>;
  precos: ReturnType<typeof calcularPrecosCompleto>;
  /** Frete, descarte ou entulho — e quantos ajudantes o servico obrigou. */
  servico: ServicoCarga;
  ajudantes: number;
  volumeDescarteM3: number;
  /**
   * Quantas linhas de item a pessoa marcou. Serve pras regras de excecao do
   * Fabio (ajustes_precos tem faixa de qtd_itens) e pra sanidade historica —
   * as mesmas camadas que o bot aplica, que conta os itens da descricao.
   */
  qtdItens: number;
};

function textoEndereco(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (t.length < 3 || t.length > MAX_ENDERECO) return null;
  return t;
}

/** Normaliza o corpo cru do request. Devolve null quando falta endereco valido. */
export function normalizarPedido(body: unknown): PedidoCotacao | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;

  const origem = textoEndereco(b.origem);
  const destino = textoEndereco(b.destino);
  if (!origem || !destino) return null;

  const andaresRaw = typeof b.andares === "number" && Number.isFinite(b.andares) ? b.andares : 0;
  const elevador = b.elevador === true;

  // `ajudantes` (numero) e o campo novo da tela. `ajudante` (booleano) e o
  // campo antigo e continua valendo: quem chamar /api/cotar com o corpo velho
  // recebe o mesmo preco de antes.
  const ajudantes = Math.min(
    Math.max(
      typeof b.ajudantes === "number" && Number.isFinite(b.ajudantes)
        ? Math.trunc(b.ajudantes)
        : b.ajudante === true
          ? 1
          : 0,
      0,
    ),
    MAX_AJUDANTES,
  );

  // O servico sai dos itens, nao de um campo que o cliente manda. E os
  // ajudantes do servico mandam no que ele pediu: entulho entra com 3 mesmo
  // que a tela tenha vindo com 0 ("precisa de no minimo 3 pessoas").
  const itensEscolhidos = normalizarItensRecebidos(b.itens);
  const carga = servicoDaCarga(itensEscolhidos);
  const ajudantesFinais = Math.min(
    ajudantesDoServico(carga.servico, ajudantes),
    MAX_AJUDANTES,
  );

  // A cidade escolhida na tela, so' pra conferir contra o que o mapa devolver.
  const cidadeEscolhida = (v: unknown): string | null =>
    typeof v === "string" && v.trim() ? v.trim() : null;

  return {
    origem,
    destino,
    cidadeOrigem: cidadeEscolhida(b.cidadeOrigem),
    cidadeDestino: cidadeEscolhida(b.cidadeDestino),
    ajudante: ajudantesFinais >= 1,
    ajudantes: ajudantesFinais,
    servico: carga.servico,
    volumeDescarteM3: carga.volumeDescarteM3,
    // Pelo menos 1: o bot tambem nunca cota com zero item na conta das regras.
    qtdItens: Math.max(1, itensEscolhidos.length),
    elevador,
    // Escada e elevador nao somam: se tem elevador, o numero de andares nao cobra.
    andares: Math.min(Math.max(Math.trunc(andaresRaw), 0), MAX_ANDARES),
    dataAgendada:
      typeof b.dataAgendada === "string" && b.dataAgendada.trim() ? b.dataAgendada.trim() : null,
  };
}

/**
 * Area indisponivel se checa antes do geocode: e recusa de atendimento, nao
 * problema de endereco. Vale pra origem e pra destino.
 */
export function areaIndisponivel(pedido: PedidoCotacao): boolean {
  return (
    detectarZona(pedido.destino) === "indisponivel" ||
    detectarZona(pedido.origem) === "indisponivel"
  );
}

/**
 * Decide a cotacao depois do geocode. `geoOrigem`/`geoDestino` null significam
 * endereco NAO confirmado — e ai nao sai preco.
 */
export function decidirCotacao(
  pedido: PedidoCotacao,
  geoOrigem: Ponto | null,
  geoDestino: Ponto | null,
  /**
   * Centro da cidade que a pessoa escolheu, por ponta. So' e' usado quando a
   * cidade do mapa diverge da escolhida — serve pra separar bairro de divisa
   * (aprova) de lugar errado (recusa). Sem isto, divergencia e' recusa.
   */
  centros?: { origem?: Ponto | null; destino?: Ponto | null },
): Cotacao | Recusa {
  if (areaIndisponivel(pedido)) {
    return { ok: false, motivo: "area_indisponivel", precisaHumano: true };
  }
  if (!geoOrigem) {
    return { ok: false, motivo: "origem_nao_validada", precisaHumano: true };
  }
  if (!geoDestino) {
    return { ok: false, motivo: "destino_nao_validado", precisaHumano: true };
  }

  // Fora do estado de Sao Paulo nao sai preco. A lista de zonas so conhece
  // bairros da Grande SP: sem esta trava, Manaus caia em "normal" e a formula
  // de distancia, que nao tem teto, cuspia um numero na tela.
  if (foraDoEstado(geoOrigem)) {
    return { ok: false, motivo: "origem_fora_do_estado", precisaHumano: true };
  }
  if (foraDoEstado(geoDestino)) {
    return { ok: false, motivo: "destino_fora_do_estado", precisaHumano: true };
  }

  // O MAPA TEM QUE TER ENTENDIDO A MESMA CIDADE QUE A PESSOA DISSE.
  // Sem isto, "Centro, Sao Paulo" sai cotado como Diadema (medido no ar em
  // 21/Nov/2026) — e o Google nao marca partial nesse caso, entao a trava de
  // partial passa batido. LEI: jamais cotar sem certeza. Na duvida, humano.
  //
  // A excecao e' o bairro de DIVISA: Alphaville e' endereco de Barueri e o
  // mapa devolve Santana de Parnaiba, com o ponto a 4,2 km do centro de
  // Barueri e preco igual. Por isso, quando as cidades divergem, ainda da pra
  // aprovar se o ponto cair perto do centro da cidade escolhida — e quem passa
  // esse centro e' quem chama (a rota so' busca na hora que precisa).
  if (
    !pontoDaCidadeEscolhida(pedido.cidadeOrigem, geoOrigem, centros?.origem) ||
    !pontoDaCidadeEscolhida(pedido.cidadeDestino, geoDestino, centros?.destino)
  ) {
    return { ok: false, motivo: "cidade_nao_confere", precisaHumano: true };
  }

  const km = calcularDistanciaKm(geoOrigem.lat, geoOrigem.lng, geoDestino.lat, geoDestino.lng);

  // Os dois enderecos cairam no mesmo ponto: nao e frete, e erro de digitacao.
  // Nao inventa o minimo da tabela pra ter um numero pra mostrar.
  if (km <= 0) {
    return { ok: false, motivo: "mesma_origem_e_destino", precisaHumano: false };
  }

  const precos = calcularPrecosCompleto(
    km,
    pedido.ajudante,
    pedido.andares,
    pedido.elevador,
    pedido.destino,
    pedido.dataAgendada,
  );

  // Ordem: primeiro a conta do frete com todos os ajudantes, depois o premio
  // do servico em cima do total. O premio tem que pegar o trabalho inteiro —
  // se entrasse antes dos ajudantes, 3 pessoas num entulho sairiam pelo preco
  // de frete comum.
  const comAjudantes = comAjudantesExtras(precos, km, pedido.ajudantes);
  const premiado = {
    utilitario: aplicarPremio(comAjudantes.utilitario, pedido.servico),
    hr: aplicarPremio(comAjudantes.hr, pedido.servico),
    caminhao_bau: aplicarPremio(comAjudantes.caminhao_bau, pedido.servico),
  };

  return {
    ok: true,
    km,
    cidadeOrigem: geoOrigem.cidade ?? null,
    cidadeDestino: geoDestino.cidade ?? null,
    zona: detectarZona(pedido.destino),
    precos: premiado,
    servico: pedido.servico,
    ajudantes: pedido.ajudantes,
    volumeDescarteM3: pedido.volumeDescarteM3,
    qtdItens: pedido.qtdItens,
  };
}

/**
 * Soma o 2o (e 3o) ajudante. O motor de preco cobra UM ajudante; cada ajudante
 * a mais custa o mesmo valor da tabela — `precoAjudante(km)`, o mesmo numero
 * que o primeiro. Nao ha preco novo inventado aqui: se o valor do segundo
 * ajudante for outro, muda em bot-utils e muda nos dois lugares de uma vez.
 */
export function comAjudantesExtras(
  precos: ReturnType<typeof calcularPrecosCompleto>,
  km: number,
  ajudantes: number,
): ReturnType<typeof calcularPrecosCompleto> {
  const extras = Math.max(0, Math.min(Math.trunc(ajudantes), MAX_AJUDANTES) - 1);
  if (extras <= 0) return precos;
  const adicional = extras * precoAjudante(km);
  const somar = (p: (typeof precos)["utilitario"]) => ({
    ...p,
    ajudante: p.ajudante + adicional,
    total: p.total + adicional,
  });
  return {
    utilitario: somar(precos.utilitario),
    hr: somar(precos.hr),
    caminhao_bau: somar(precos.caminhao_bau),
  };
}

/** Texto que o cliente le. Fica aqui pra recusa e mensagem nunca se separarem. */
export const MENSAGEM_RECUSA: Record<MotivoRecusa, string> = {
  faltou_endereco: "Informe de onde sai e para onde vai.",
  area_indisponivel:
    "Esse endereço fica numa área que a gente não atende sem combinar antes. Fala com a gente no WhatsApp que a gente vê o que dá pra fazer.",
  origem_nao_validada:
    "Não consegui confirmar o endereço de saída. Põe a rua com número e o bairro, ou fala com a gente no WhatsApp.",
  destino_nao_validado:
    "Não consegui confirmar o endereço de entrega. Põe a rua com número e o bairro, ou fala com a gente no WhatsApp.",
  origem_fora_do_estado:
    "A Pegue atende São Paulo: a capital, o litoral e o interior paulista. O endereço de saída caiu fora do estado. Se eu entendi errado, fala com a gente no WhatsApp.",
  destino_fora_do_estado:
    "A Pegue atende São Paulo: a capital, o litoral e o interior paulista. O endereço de entrega caiu fora do estado. Se eu entendi errado, fala com a gente no WhatsApp.",
  mesma_origem_e_destino: "A saída e a entrega caíram no mesmo lugar. Confere os dois endereços.",
  cidade_nao_confere:
    "O bairro que você escreveu não bate com a cidade que você escolheu — do jeito que está, o preço sairia de outro lugar. Confere o bairro e a cidade, ou fala com a gente no WhatsApp que a gente resolve.",
};
