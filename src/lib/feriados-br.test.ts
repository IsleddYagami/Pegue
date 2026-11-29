// TRAVA DO FERIADO — 21/Nov/2026.
//
// O DEFEITO, MEDIDO NO SITE NO AR (nao e' teoria):
//   POST /api/cotar com dataAgendada "2026-12-25" (Natal) -> R$ 350, feriado 0
//   POST /api/cotar com dataAgendada "25/12/2026" (mesma data) -> R$ 420, Natal
// O site manda a data do <input type="date">, que e' AAAA-MM-DD. So' existia a
// leitura DD/MM, e o regex pegava "26-12" de "2026-12-25": lia dia 26. Logo,
// NENHUM feriado era cobrado pelo site — e, pior, num ano terminado em 25
// ("2025-12-04") ele lia 25/12 e cobrava Natal o mes de dezembro inteiro.
//
// LEI: o preco da tela e' o preco de verdade. Entao a leitura da data tem
// teste, nos dois formatos.

import { describe, it, expect } from "vitest";
import { detectarFeriado, calcularAdicionalFeriado, ADICIONAL_FERIADO } from "./feriados-br";

describe("a data do site (AAAA-MM-DD)", () => {
  it("Natal pelo site e' Natal", () => {
    expect(detectarFeriado("2026-12-25")).toEqual({ ehFeriado: true, nome: "Natal" });
  });

  it("dia comum de dezembro nao e' Natal — nem em ano terminado em 25", () => {
    expect(detectarFeriado("2026-12-04").ehFeriado).toBe(false);
    expect(detectarFeriado("2025-12-04").ehFeriado).toBe(false);
    expect(detectarFeriado("2025-12-11").ehFeriado).toBe(false);
  });

  it("o ano sai de dentro da data, nao do relogio: feriado movel de outro ano", () => {
    // Sexta-feira Santa: 03/04/2026 e 26/03/2027. Cada ano no seu lugar.
    expect(detectarFeriado("2026-04-03").ehFeriado).toBe(true);
    expect(detectarFeriado("2027-03-26").ehFeriado).toBe(true);
    expect(detectarFeriado("2027-04-03").ehFeriado).toBe(false);
  });

  it("os feriados fixos do ano que vem funcionam pelo site", () => {
    for (const d of ["2027-01-01", "2027-04-21", "2027-05-01", "2027-09-07", "2027-12-25"]) {
      expect(detectarFeriado(d).ehFeriado).toBe(true);
    }
  });
});

describe("a data do WhatsApp (DD/MM) continua valendo", () => {
  it("o jeito que o bot escreve nao quebrou", () => {
    expect(detectarFeriado("25/12").ehFeriado).toBe(true);
    expect(detectarFeriado("25/12/2026")).toEqual({ ehFeriado: true, nome: "Natal" });
    expect(detectarFeriado("01/05 - 16:00").ehFeriado).toBe(true);
    expect(detectarFeriado("04/12").ehFeriado).toBe(false);
  });

  it("sem data nao inventa feriado", () => {
    expect(detectarFeriado(null).ehFeriado).toBe(false);
    expect(detectarFeriado("").ehFeriado).toBe(false);
    expect(detectarFeriado("amanha de manha").ehFeriado).toBe(false);
  });
});

describe("o adicional sai da mesma leitura", () => {
  it("os dois formatos da MESMA data cobram a MESMA coisa", () => {
    const iso = calcularAdicionalFeriado("2026-12-25");
    const br = calcularAdicionalFeriado("25/12/2026");
    expect(iso).toEqual(br);
    expect(iso.multiplicador).toBe(ADICIONAL_FERIADO);
  });

  it("dia comum nao tem adicional", () => {
    expect(calcularAdicionalFeriado("2026-12-04").multiplicador).toBe(1);
  });
});
