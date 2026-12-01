// TRAVA DO PRECO DE GUINCHO — 21/Nov/2026.
//
// O que isto protege: a /guincho passou a dar preco na tela, e o preco e' o
// MESMO que o bot do WhatsApp ja' cobra. Se a tabela ou a conta mudar de um
// lado so', o cliente ve um numero na tela e ouve outro no WhatsApp — que e'
// exatamente o tipo de erro que a lei "jamais cotar sem certeza" proibe.
//
// Os numeros abaixo sao os que estavam no webhook, em producao, antes da
// mudanca. Eles estao escritos aqui de novo DE PROPOSITO: se alguem mexer na
// tabela sem querer, este teste quebra e mostra o que mudou.

import { describe, it, expect } from "vitest";
import {
  agoraEmSaoPaulo,
  ehFeriadoNacional,
  FERIADOS_MM_DD_ANTIGOS,
  GUINCHO_CHAVES,
  GUINCHO_PRECOS_VEICULO,
  GUINCHO_VEICULOS,
  KM_INCLUSOS,
  NOME_GUINCHO,
  precoGuincho,
  ehGuinchoChave,
} from "./guincho";

// Quarta-feira comum, 14h — sem taxa nenhuma.
const DIA_COMUM = new Date(2026, 10, 25, 14, 0, 0); // 25/Nov/2026, quarta
const MADRUGADA = new Date(2026, 10, 25, 3, 0, 0); // quarta, 03h
const SABADO = new Date(2026, 10, 28, 14, 0, 0); // 28/Nov/2026, sabado
const NATAL = new Date(2026, 11, 25, 14, 0, 0); // 25/Dez, feriado (sexta)
const NATAL_MADRUGADA = new Date(2026, 11, 25, 3, 0, 0);

describe("a tabela e' a mesma que o WhatsApp cobra", () => {
  it("os quatro tipos, com base e preco por km de producao", () => {
    expect(GUINCHO_PRECOS_VEICULO).toEqual({
      moto: { base: 150, porKm: 5 },
      carro_comum: { base: 200, porKm: 5 },
      caminhonete_suv: { base: 280, porKm: 7 },
      veiculo_grande: { base: 350, porKm: 8 },
    });
  });

  it("os nomes sao os que o bot escreve no WhatsApp", () => {
    expect(NOME_GUINCHO).toEqual({
      moto: "Moto",
      carro_comum: "Hatch/Sedan",
      caminhonete_suv: "SUV/Caminhonete",
      veiculo_grande: "Van/Caminhao",
    });
  });

  it("a lista da tela e a tabela do bot tem as MESMAS chaves", () => {
    expect(GUINCHO_VEICULOS.map((v) => v.chave)).toEqual([...GUINCHO_CHAVES]);
    expect(Object.keys(GUINCHO_PRECOS_VEICULO).sort()).toEqual([...GUINCHO_CHAVES].sort());
  });

  it("ehGuinchoChave nao deixa passar lixo", () => {
    expect(ehGuinchoChave("moto")).toBe(true);
    expect(ehGuinchoChave("caminhao_bau")).toBe(false);
    expect(ehGuinchoChave(null)).toBe(false);
  });
});

describe("a conta: base + km que passam dos inclusos", () => {
  it("dentro dos km inclusos paga so' a base", () => {
    expect(KM_INCLUSOS).toBe(5);
    for (const v of GUINCHO_VEICULOS) {
      expect(precoGuincho(0, v.chave, "agendado", DIA_COMUM).total).toBe(v.base);
      expect(precoGuincho(KM_INCLUSOS, v.chave, "agendado", DIA_COMUM).total).toBe(v.base);
    }
  });

  it("cada km acima dos inclusos soma o preco por km", () => {
    expect(precoGuincho(6, "carro_comum", "agendado", DIA_COMUM).total).toBe(205);
    expect(precoGuincho(15, "carro_comum", "agendado", DIA_COMUM).total).toBe(250);
    expect(precoGuincho(15, "caminhonete_suv", "agendado", DIA_COMUM).total).toBe(350);
    expect(precoGuincho(15, "veiculo_grande", "agendado", DIA_COMUM).total).toBe(430);
    expect(precoGuincho(15, "moto", "agendado", DIA_COMUM).total).toBe(200);
  });

  it("km negativo nao vira desconto", () => {
    expect(precoGuincho(-10, "carro_comum", "agendado", DIA_COMUM).total).toBe(200);
  });
});

describe("taxa so' no guincho imediato", () => {
  it("agendado nunca tem taxa, nem de madrugada no feriado", () => {
    const r = precoGuincho(20, "carro_comum", "agendado", NATAL_MADRUGADA);
    expect(r.taxa).toBe(0);
    expect(r.taxaNome).toBe("");
    expect(r.total).toBe(r.base);
  });

  it("madrugada: 30% em cima", () => {
    const r = precoGuincho(20, "carro_comum", "agora", MADRUGADA);
    expect(r.base).toBe(275);
    expect(r.total).toBe(Math.round(275 * 1.3));
    expect(r.taxaNome).toBe("noturno");
  });

  it("fim de semana de dia: 20%", () => {
    const r = precoGuincho(20, "carro_comum", "agora", SABADO);
    expect(r.total).toBe(Math.round(275 * 1.2));
    expect(r.taxaNome).toBe("fim de semana");
  });

  it("feriado de dia: 30%", () => {
    const r = precoGuincho(20, "carro_comum", "agora", NATAL);
    expect(r.total).toBe(Math.round(275 * 1.3));
    expect(r.taxaNome).toBe("feriado");
  });

  it("madrugada no feriado NAO cobra duas vezes — igual ao bot", () => {
    const soNoturno = precoGuincho(20, "carro_comum", "agora", MADRUGADA);
    const noFeriado = precoGuincho(20, "carro_comum", "agora", NATAL_MADRUGADA);
    expect(noFeriado.total).toBe(soNoturno.total);
    expect(noFeriado.taxaNome).toBe("noturno + feriado");
  });

  it("dia comum e' sem taxa", () => {
    const r = precoGuincho(20, "carro_comum", "agora", DIA_COMUM);
    expect(r.taxa).toBe(0);
    expect(r.taxaNome).toBe("");
  });

  it("a taxa escrita bate com a conta: base + taxa = total", () => {
    for (const quando of ["agora", "agendado"] as const) {
      for (const dia of [DIA_COMUM, MADRUGADA, SABADO, NATAL, NATAL_MADRUGADA]) {
        for (const v of GUINCHO_VEICULOS) {
          const r = precoGuincho(23.4, v.chave, quando, dia);
          expect(r.base + r.taxa).toBe(r.total);
          expect(r.total).toBeGreaterThanOrEqual(v.base);
        }
      }
    }
  });
});

describe("o relogio e' o de Sao Paulo, nao o do servidor", () => {
  // MEDIDO NO AR em 21/Nov/2026: as 21h17 de Sao Paulo a cotacao imediata
  // voltou com taxa "noturno", porque o servidor roda em UTC (00h17 la').
  // Cliente pagaria 30% a mais sem motivo.
  it("21h de Sao Paulo NAO e' madrugada, mesmo sendo 00h em UTC", () => {
    const utc = new Date("2026-11-29T00:17:00Z"); // sabado 21h17 em Sao Paulo
    const sp = agoraEmSaoPaulo(utc);
    expect(sp.getHours()).toBe(21);
    expect(sp.getDate()).toBe(28);

    const r = precoGuincho(17.3, "caminhonete_suv", "agora", sp);
    expect(r.taxaNome).not.toContain("noturno");
    // Sabado continua valendo: 20%.
    expect(r.taxaNome).toBe("fim de semana");
  });

  it("3h de Sao Paulo E' madrugada, mesmo sendo 06h em UTC", () => {
    const sp = agoraEmSaoPaulo(new Date("2026-11-25T06:30:00Z")); // quarta 03h30
    expect(sp.getHours()).toBe(3);
    expect(precoGuincho(20, "carro_comum", "agora", sp).taxaNome).toBe("noturno");
  });

  it("a virada do dia nao troca o dia da semana da taxa", () => {
    // Domingo 23h em Sao Paulo = segunda 02h em UTC. A taxa de fim de semana
    // tem que seguir o domingo — mas a de madrugada tambem pega, e madrugada
    // manda (e' a regra do bot: fim de semana so' entra sem noturno).
    const sp = agoraEmSaoPaulo(new Date("2026-11-30T02:00:00Z"));
    expect(sp.getDay()).toBe(0);
    expect(precoGuincho(20, "carro_comum", "agora", sp).taxaNome).toBe("noturno");
  });
});

// ===================================================================
// UM CALENDARIO SO' PRO SITE INTEIRO — 01/Dez/2026.
//
// O guincho tinha a propria lista de 8 datas fixas. Faltava 20/11 (feriado
// nacional desde 2024) e faltavam os moveis (Carnaval, Sexta-feira Santa,
// Corpus Christi). No mesmo dia, o frete cobrava feriado e o guincho nao.
// ===================================================================
describe("o feriado do guincho e' o mesmo feriado do frete", () => {
  it("cobre TODAS as datas que a lista antiga cobria", () => {
    for (const mmdd of FERIADOS_MM_DD_ANTIGOS) {
      const [mes, dia] = mmdd.split("-").map(Number);
      const d = new Date(2026, mes - 1, dia, 14, 0, 0);
      expect(ehFeriadoNacional(d).ehFeriado, `${mmdd} tem que ser feriado`).toBe(true);
    }
  });

  it("20/Nov (Consciencia Negra) agora cobra taxa de feriado — antes nao cobrava", () => {
    const consciencia = new Date(2026, 10, 20, 14, 0, 0); // sexta, 20/Nov/2026
    expect(ehFeriadoNacional(consciencia).nome).toBe("Consciencia Negra");
    const p = precoGuincho(5, "carro_comum", "agora", consciencia);
    expect(p.base).toBe(200);
    expect(p.total).toBe(260); // 200 x 1,3
    expect(p.taxaNome).toBe("feriado");
    expect(p.nomeFeriado).toBe("Consciencia Negra");
  });

  it("feriado MOVEL tambem entra: Sexta-feira Santa de 2027 (26/Mar)", () => {
    const sextaSanta = new Date(2027, 2, 26, 14, 0, 0);
    expect(ehFeriadoNacional(sextaSanta).nome).toBe("Sexta-feira Santa");
    expect(precoGuincho(5, "moto", "agora", sextaSanta).taxaNome).toBe("feriado");
  });

  it("dia comum continua sem taxa nenhuma", () => {
    expect(ehFeriadoNacional(DIA_COMUM).ehFeriado).toBe(false);
    expect(precoGuincho(5, "carro_comum", "agora", DIA_COMUM).taxaNome).toBe("");
  });

  it("agendado nao paga feriado nenhum, nem no Natal nem no 20/11", () => {
    const consciencia = new Date(2026, 10, 20, 14, 0, 0);
    expect(precoGuincho(5, "carro_comum", "agendado", consciencia).total).toBe(200);
    expect(precoGuincho(5, "carro_comum", "agendado", NATAL).total).toBe(200);
  });
});
