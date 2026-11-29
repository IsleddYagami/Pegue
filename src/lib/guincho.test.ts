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
