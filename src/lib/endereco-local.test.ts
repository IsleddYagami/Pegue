// TRAVA DO ENDERECO — 21/Nov/2026.
//
// Esta funcao decide a frase que o mapa recebe, e a frase decide o preco. Foi
// de uma frase montada errada que nasceu o defeito do "Centro, Sao Paulo"
// caindo em Diadema. Entao a montagem tem teste, e a ordem tem teste.

import { describe, it, expect } from "vitest";
import { enderecoParaCotar } from "./endereco-local";

describe("a frase que vai pro mapa", () => {
  it("sem cidade escolhida nao existe endereco", () => {
    expect(enderecoParaCotar({ bairro: "Centro", cidade: "" })).toBe("");
    expect(enderecoParaCotar({ bairro: "", cidade: "   ", endereco: "Rua X, 10" })).toBe("");
  });

  it("cidade sozinha vale — nao se inventa bairro", () => {
    expect(enderecoParaCotar({ bairro: "", cidade: "Cotia" })).toBe("Cotia, SP");
  });

  it("bairro com cidade", () => {
    expect(enderecoParaCotar({ bairro: "Presidente Altino", cidade: "Osasco" })).toBe(
      "Presidente Altino, Osasco, SP",
    );
  });

  it("endereco com numero MANDA no bairro — e' mais preciso", () => {
    expect(
      enderecoParaCotar({
        bairro: "Centro",
        cidade: "Osasco",
        endereco: "Rua Antônio Agu, 120",
      }),
    ).toBe("Rua Antônio Agu, 120, Osasco, SP");
  });

  it("espaco sobrando nao vira endereco", () => {
    expect(enderecoParaCotar({ bairro: "Centro", cidade: "Osasco", endereco: "   " })).toBe(
      "Centro, Osasco, SP",
    );
  });

  it("a cidade entra SEMPRE — e' ela que o servidor exige que o mapa confirme", () => {
    for (const l of [
      { bairro: "Centro", cidade: "Osasco" },
      { bairro: "", cidade: "Osasco" },
      { bairro: "", cidade: "Osasco", endereco: "Av. dos Autonomistas, 1400" },
    ]) {
      expect(enderecoParaCotar(l)).toContain("Osasco, SP");
    }
  });
});
