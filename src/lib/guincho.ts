// GUINCHO — a mesma tabela que o WhatsApp ja' cobra, num lugar so'.
//
// Por que existe: a /guincho era so' um botao de WhatsApp. O frete ganhou
// orcamento na tela; o guincho nao. LEI DA CASA: paridade frete <-> guincho —
// melhoria em um, replica no outro.
//
// De onde saem os numeros: NAO foram inventados aqui. Sao os mesmos que o bot
// do WhatsApp ja' usa em producao (webhook, GUINCHO_PRECOS_VEICULO), agora
// movidos pra ca' e IMPORTADOS la'. Um lugar so': se o preco mudar, muda nos
// dois ao mesmo tempo, porque e' o mesmo objeto.
//
// A CONTA (identica a do bot):
//   total = base + (km - 5 km inclusos) x preco por km, arredondado
//   km vem de calcularDistanciaKm, que ja' traz o fator de rota 1,3.
// So' no guincho IMEDIATO entram as taxas de hora/dia (noturno, feriado, fim
// de semana) — guincho agendado nao tem taxa, igual ao bot.
//
// LEI: jamais cotar sem certeza. Quem decide se pode cotar e' a rota, com o
// mapa confirmando as duas pontas e a cidade que a pessoa escolheu.

import { detectarFeriado } from "./feriados-br";

export const GUINCHO_CHAVES = ["moto", "carro_comum", "caminhonete_suv", "veiculo_grande"] as const;
export type GuinchoChave = (typeof GUINCHO_CHAVES)[number];

export interface GuinchoVeiculo {
  chave: GuinchoChave;
  /** O nome que o bot ja' usa no WhatsApp. Tela e WhatsApp falam igual. */
  nome: string;
  emoji: string;
  /** O que cabe nessa categoria, em portugues de gente. */
  exemplos: string;
  base: number;
  porKm: number;
}

/** Km que ja' estao no preco base. Acima disso e' que conta por km. */
export const KM_INCLUSOS = 5;

export const GUINCHO_VEICULOS: GuinchoVeiculo[] = [
  {
    chave: "moto",
    nome: "Moto",
    emoji: "🏍️",
    exemplos: "qualquer cilindrada",
    base: 150,
    porKm: 5,
  },
  {
    chave: "carro_comum",
    nome: "Hatch/Sedan",
    emoji: "🚗",
    exemplos: "Gol, Onix, Corolla, Civic",
    base: 200,
    porKm: 5,
  },
  {
    chave: "caminhonete_suv",
    nome: "SUV/Caminhonete",
    emoji: "🚙",
    exemplos: "Hilux, S10, Compass, Duster",
    base: 280,
    porKm: 7,
  },
  {
    chave: "veiculo_grande",
    nome: "Van/Caminhao",
    emoji: "🚐",
    exemplos: "Sprinter, Master, HR, caminhao leve",
    base: 350,
    porKm: 8,
  },
];

/** A tabela no formato que o bot do WhatsApp consome. MESMO objeto. */
export const GUINCHO_PRECOS_VEICULO: Record<string, { base: number; porKm: number }> =
  Object.fromEntries(GUINCHO_VEICULOS.map((v) => [v.chave, { base: v.base, porKm: v.porKm }]));

/** Nome curto por chave — o mesmo texto que vai pro WhatsApp. */
export const NOME_GUINCHO: Record<GuinchoChave, string> = Object.fromEntries(
  GUINCHO_VEICULOS.map((v) => [v.chave, v.nome]),
) as Record<GuinchoChave, string>;

export type QuandoGuincho = "agora" | "agendado";

/**
 * FERIADO E' UM FATO SO', E MORA NUM LUGAR SO': lib/feriados-br.ts.
 *
 * DEFEITO MEDIDO EM 01/Dez/2026: o guincho tinha a propria lista de 8 datas
 * fixas, copiada do bot. Faltava 20/11 (Consciencia Negra, feriado nacional
 * desde 2024) e faltavam os feriados MOVEIS inteiros - Carnaval, Sexta-feira
 * Santa e Corpus Christi. Resultado: no 20/11 e na Sexta-feira Santa o frete
 * cobrava +20% de feriado e o guincho imediato cobrava taxa nenhuma, no mesmo
 * site, no mesmo dia. A conta do guincho agora pergunta pro MESMO calendario
 * do frete.
 *
 * A lista antiga fica exportada so' pra trava poder provar que o calendario
 * novo cobre tudo o que ela cobria (ver guincho.test.ts).
 */
export const FERIADOS_MM_DD_ANTIGOS = [
  "01-01",
  "04-21",
  "05-01",
  "09-07",
  "10-12",
  "11-02",
  "11-15",
  "12-25",
] as const;

/** A data no formato que o calendario do frete le (AAAA-MM-DD). */
export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Feriado nacional neste dia? Mesmo calendario do frete, moveis incluidos. */
export function ehFeriadoNacional(d: Date): { ehFeriado: boolean; nome?: string } {
  return detectarFeriado(dataISO(d));
}

/**
 * O RELOGIO QUE VALE E' O DE SAO PAULO, nao o do servidor.
 *
 * Medido no ar em 21/Nov/2026, 21h17 de Sao Paulo: a cotacao de guincho
 * imediato voltou com taxa "noturno". O servidor da Vercel roda em UTC, onde
 * ja' era 00h17 — e a trava de madrugada (hora >= 22 ou < 6) pegou. Ou seja:
 * cliente pagando 30% a mais as 21h, e deixando de pagar as 19h de Sao Paulo
 * (22h UTC seria... o contrario). O bot do WhatsApp ja' fazia a conversao; eu
 * perdi ela no caminho pra ca'. Nao e' detalhe: e' dinheiro errado na conta
 * de quem esta parado na rua.
 */
export function agoraEmSaoPaulo(d: Date = new Date()): Date {
  return new Date(d.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
}

export interface PrecoGuincho {
  /** Antes das taxas de hora/dia. */
  base: number;
  /** Quanto as taxas somaram. Zero quando nao tem taxa. */
  taxa: number;
  total: number;
  /** "noturno", "feriado", "noturno + feriado", "fim de semana" ou "". */
  taxaNome: string;
  /** Nome do feriado, quando a taxa de feriado entrou ("Natal", "Carnaval..."). */
  nomeFeriado?: string;
  km: number;
}

export function ehGuinchoChave(v: unknown): v is GuinchoChave {
  return typeof v === "string" && (GUINCHO_CHAVES as readonly string[]).includes(v);
}

/**
 * O preco do guincho. Mesma conta do bot, inclusive o arredondamento.
 *
 * @param agora Momento usado pras taxas, JA' NO FUSO DE SAO PAULO. O padrao
 *   converte sozinho (ver agoraEmSaoPaulo); quem passa a data passa ja'
 *   convertida — e' assim que o teste roda madrugada, feriado e domingo sem
 *   depender do relogio da maquina.
 */
export function precoGuincho(
  km: number,
  chave: GuinchoChave,
  quando: QuandoGuincho,
  agora: Date = agoraEmSaoPaulo(),
): PrecoGuincho {
  const v = GUINCHO_PRECOS_VEICULO[chave];
  const kmSeguro = Math.max(0, km);
  const kmExtra = Math.max(0, kmSeguro - KM_INCLUSOS);
  const base = Math.round(v.base + kmExtra * v.porKm);

  // Guincho agendado nao tem taxa de hora nem de dia — igual ao bot.
  if (quando !== "agora") {
    return { base, taxa: 0, total: base, taxaNome: "", km: kmSeguro };
  }

  const hora = agora.getHours();
  const diaSemana = agora.getDay();
  const noturno = hora >= 22 || hora < 6;
  const fimDeSemana = diaSemana === 0 || diaSemana === 6;
  const diaFeriado = ehFeriadoNacional(agora);
  const feriado = diaFeriado.ehFeriado;

  let total = base;
  let taxaNome = "";
  let nomeFeriado: string | undefined;
  if (noturno) {
    total = Math.round(total * 1.3);
    taxaNome = "noturno";
  }
  if (feriado) {
    // Noturno + feriado nao cobra duas vezes — o bot faz exatamente assim.
    total = Math.round(total * (noturno ? 1 : 1.3));
    taxaNome = taxaNome ? "noturno + feriado" : "feriado";
    nomeFeriado = diaFeriado.nome;
  }
  if (fimDeSemana && !feriado && !noturno) {
    total = Math.round(total * 1.2);
    taxaNome = "fim de semana";
  }

  return { base, taxa: total - base, total, taxaNome, nomeFeriado, km: kmSeguro };
}
