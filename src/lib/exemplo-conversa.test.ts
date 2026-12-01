// O exemplo da home nao pode prometer preco que o motor nao cobra.
// Defeito real: "R$ 248 · 17km · HR" na tela, R$ 408 na cotacao (01/Dez/2026).

import { describe, it, expect } from "vitest";
import { calcularPrecos } from "./bot-utils";
import { EXEMPLO_CONVERSA, EXEMPLO_DETALHE } from "./exemplo-conversa";
import { NOME_VEICULO } from "./veiculos";

describe("exemplo da conversa", () => {
  it("o valor escrito e' exatamente o que o motor cobra pelo mesmo frete", () => {
    const motor = calcularPrecos(
      EXEMPLO_CONVERSA.km,
      EXEMPLO_CONVERSA.veiculo,
      EXEMPLO_CONVERSA.ajudantes > 0,
      0,
      false,
      "",
    );
    expect(EXEMPLO_CONVERSA.total).toBe(motor.padrao.total);
  });

  it("o exemplo nao pode cotar MENOS que o motor — era o defeito", () => {
    const motor = calcularPrecos(EXEMPLO_CONVERSA.km, EXEMPLO_CONVERSA.veiculo, false, 0, false, "");
    expect(EXEMPLO_CONVERSA.total).toBeGreaterThanOrEqual(motor.padrao.total);
  });

  it("o nome do veiculo e' o da frota, nao um apelido", () => {
    expect(NOME_VEICULO[EXEMPLO_CONVERSA.veiculo]).toContain(EXEMPLO_CONVERSA.veiculoNome);
    expect(EXEMPLO_DETALHE).toBe("17km · HR · sem ajudante");
  });
});
