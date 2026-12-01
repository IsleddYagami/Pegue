// O piso anunciado tem que ser o piso que o motor cobra. Nunca menos.
// Defeito real: /carreto dizia "mudanca a partir de R$ 300" e o motor nao
// cobra 300 de piso em veiculo nenhum (01/Dez/2026).

import { describe, it, expect } from "vitest";
import { calcularPrecos, precoAjudante } from "./bot-utils";
import { VEICULOS } from "./veiculos";
import { GUINCHO_VEICULOS, precoGuincho } from "./guincho";
import {
  AJUDANTE_ACIMA_10KM,
  AJUDANTE_ATE_10KM,
  KM_DO_AJUDANTE,
  PISO_FRETE,
  PISO_GUINCHO,
  PISO_MUDANCA,
  TEXTO_AJUDANTE,
  aPartirDe,
} from "./precos-anunciados";

/** O MENOR total que o motor chega a cobrar por este veiculo, varrendo km. */
function menorDoMotor(chave: string): number {
  let menor = Infinity;
  for (let km = 0; km <= 300; km += 0.5) {
    menor = Math.min(menor, calcularPrecos(km, chave, false, 0, false, "").padrao.total);
  }
  return menor;
}

describe("piso anunciado x motor", () => {
  it("frete: o piso da home e da /carreto e' o menor que o motor cobra", () => {
    expect(PISO_FRETE).toBe(menorDoMotor("utilitario"));
  });

  it("mudanca: o piso e' o do caminhao bau, medido no motor", () => {
    expect(PISO_MUDANCA).toBe(menorDoMotor("caminhao_bau"));
  });

  it("nenhum piso anunciado fica abaixo do que o motor cobra", () => {
    for (const v of VEICULOS) {
      expect(v.precoMinimo).toBe(menorDoMotor(v.chave));
    }
  });

  it("guincho: o piso e' o menor total da tabela do guincho (agendado, sem taxa)", () => {
    const menor = Math.min(
      ...GUINCHO_VEICULOS.map(
        (v) => precoGuincho(0, v.chave, "agendado", new Date(2026, 11, 2, 10, 0)).total,
      ),
    );
    expect(PISO_GUINCHO).toBe(menor);
  });

  it("os tres pisos sao exatamente os numeros que o site anuncia hoje", () => {
    // Trava de valor: se algum mudar, e' porque a TABELA mudou — e o texto do
    // site muda junto, porque ele le daqui.
    expect([PISO_FRETE, PISO_MUDANCA, PISO_GUINCHO]).toEqual([150, 500, 150]);
    expect(aPartirDe(PISO_FRETE)).toBe("A partir de R$ 150");
  });
});

describe("preco do ajudante anunciado x motor", () => {
  it("os dois valores sao os do motor, no km da virada", () => {
    expect(AJUDANTE_ATE_10KM).toBe(precoAjudante(KM_DO_AJUDANTE));
    expect(AJUDANTE_ACIMA_10KM).toBe(precoAjudante(KM_DO_AJUDANTE + 1));
  });

  it("o texto da /carreto sai dos valores medidos", () => {
    expect(TEXTO_AJUDANTE).toBe("Ajudante: +R$ 80 ate 10km, +R$ 100 acima disso.");
  });
});
