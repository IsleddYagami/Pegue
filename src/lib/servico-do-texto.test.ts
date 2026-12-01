// TRAVA DO SERVICO NO TEXTO LIVRE — 01/Dez/2026.
//
// O defeito que isto conserta: a tela cobrava entulho 1,8x com 3 ajudantes e o
// WhatsApp cobrava frete comum pelo MESMO servico, porque so' a tela tinha
// catalogo. Aqui o texto vira servico, e o preco sai da mesma tabela dos dois
// lados (lib/servicos-especiais).
//
// A outra metade da trava: palavra ambigua NAO pode virar cobranca a mais.

import { describe, it, expect } from "vitest";
import { servicoDoTexto, textoComparavel, AVISO_SERVICO } from "./servico-do-texto";

describe("entulho", () => {
  it("reconhece o jeito que o cliente escreve de verdade", () => {
    const casos = [
      "preciso tirar entulho de obra",
      "ENTULHO da reforma",
      "tem uns escombros pra tirar",
      "resto de obra, uns 20 sacos",
      "sobra de obra do banheiro",
      "demolição da parede, quero tirar tudo",
      "uma caçamba de material",
      "bota-fora de reforma",
    ];
    for (const c of casos) expect(servicoDoTexto(c), c).toBe("entulho");
  });
});

describe("descarte", () => {
  it("reconhece coisa velha que vai fora", () => {
    const casos = [
      "um sofá velho pra jogar fora",
      "descarte de móveis",
      "quero descartar uma geladeira",
      "levar pro ecoponto",
      "ferro velho e sucata",
    ];
    for (const c of casos) expect(servicoDoTexto(c), c).toBe("descarte");
  });
});

describe("frete comum — nada de cobrar premio por palavra solta", () => {
  it("mudanca normal continua frete", () => {
    const casos = [
      "sofá de 3 lugares e 4 caixas",
      "geladeira, fogão e cama de casal",
      "mudança de um quarto",
      "levar material pra obra", // material NOVO indo pra obra: e' frete
      "comprei um armário na loja",
      "uns sacos de lixo junto com a mudança", // "lixo" sozinho nao marca
      "",
    ];
    for (const c of casos) expect(servicoDoTexto(c), c).toBe("frete");
  });

  it("texto vazio ou nulo e' frete, nunca servico caro", () => {
    expect(servicoDoTexto(null)).toBe("frete");
    expect(servicoDoTexto(undefined)).toBe("frete");
    expect(servicoDoTexto("   ")).toBe("frete");
  });
});

describe("entulho manda em descarte", () => {
  it("texto com os dois vira entulho — o mais trabalhoso", () => {
    expect(servicoDoTexto("entulho de obra e um sofá velho pra jogar fora")).toBe("entulho");
  });
});

describe("textoComparavel", () => {
  it("acento e caixa nao atrapalham", () => {
    expect(textoComparavel("DEMOLIÇÃO")).toBe("demolicao");
    expect(textoComparavel("  Caçamba   grande ")).toBe("cacamba grande");
  });
});

describe("aviso pro cliente", () => {
  it("frete nao avisa nada; os outros dois avisam e abrem a porta do EDITAR", () => {
    expect(AVISO_SERVICO.frete).toBeNull();
    expect(AVISO_SERVICO.entulho).toContain("3 ajudantes");
    expect(AVISO_SERVICO.entulho).toContain("EDITAR");
    expect(AVISO_SERVICO.descarte).toContain("EDITAR");
  });
});
