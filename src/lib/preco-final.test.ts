// TRAVA DAS CAMADAS — 01/Dez/2026.
//
// O defeito que isto impede de voltar: o bot do WhatsApp aplicava DUAS camadas
// depois de calcular o preco (regras de excecao do Fabio + sanidade de piso e
// teto) e a cotacao da tela nao aplicava nenhuma. Regra que ele criou valia no
// WhatsApp e nao valia no site, e preco que o bot acha suspeito ia direto pro
// cliente sem ninguem olhar.

import { describe, it, expect } from "vitest";
import { calcularPrecosCompleto } from "./bot-utils";
import { fecharPreco } from "./preco-do-pedido";
import { validarLimiteAbsoluto } from "./limites-preco";
import {
  comAjuste,
  precoDaTela,
  type CamadasDeps,
  type TabelaPrecos,
} from "./preco-final";

/** Camadas que nao mexem em nada — o site sem regra ativa e sem historico. */
const SEM_CAMADA: CamadasDeps = {
  ajustar: async (p) => p,
  historico: async (p) => ({ ok: true, preco: p }),
};

function tabela(km: number, ajudante = false, andares = 0): TabelaPrecos {
  return calcularPrecosCompleto(km, ajudante, andares, false, "", null);
}

const CENARIO = { km: 20, zona: "normal", qtdItens: 3, ajudantes: 0 };

describe("sem regra ativa, a tela nao muda nada", () => {
  it("o total de cada veiculo continua o do motor", async () => {
    const t = tabela(20);
    const r = await precoDaTela(t, CENARIO, SEM_CAMADA);
    expect(r.precos.utilitario.total).toBe(t.utilitario.total);
    expect(r.precos.hr.total).toBe(t.hr.total);
    expect(r.precos.caminhao_bau.total).toBe(t.caminhao_bau.total);
    expect(r.revisao).toEqual({});
  });

  it("ajuste zero nao aparece como linha paga", async () => {
    const r = await precoDaTela(tabela(20), CENARIO, SEM_CAMADA);
    expect(r.precos.hr.ajuste).toBe(0);
  });
});

describe("regra de excecao do Fabio — a MESMA que o WhatsApp aplica", () => {
  it("multiplicador do painel entra no total da tela", async () => {
    const t = tabela(20);
    const comRegra: CamadasDeps = {
      ...SEM_CAMADA,
      ajustar: async (p) => Math.round(p * 1.2),
    };
    const r = await precoDaTela(t, CENARIO, comRegra);
    expect(r.precos.hr.total).toBe(Math.round(t.hr.total * 1.2));
    // O extrato fecha: a diferenca aparece como ajuste, nao desaparece.
    const p = r.precos.hr;
    expect(p.base + p.ajudante + p.elevador + p.escada + p.feriado + (p.ajuste ?? 0)).toBe(p.total);
  });

  it("valor fixo negativo (desconto dele) tambem vale na tela", async () => {
    const t = tabela(20);
    const r = await precoDaTela(t, CENARIO, { ...SEM_CAMADA, ajustar: async (p) => p - 30 });
    expect(r.precos.utilitario.total).toBe(t.utilitario.total - 30);
    expect(r.precos.utilitario.ajuste).toBe(-30);
  });
});

describe("piso e teto por veiculo — igual ao bot", () => {
  it("abaixo do piso a tela cobra o piso, nao o numero menor", async () => {
    const t = tabela(20);
    // Regra maluca derrubando pra 10 reais: o piso do utilitario e' 150.
    const r = await precoDaTela(t, CENARIO, { ...SEM_CAMADA, ajustar: async () => 10 });
    expect(r.precos.utilitario.total).toBe(150);
    expect(r.revisao.utilitario).toBeUndefined();
  });

  it("acima do teto a tela NAO mostra preco: vai pro humano", async () => {
    // Teto do utilitario e' 800 (sanidade-preco). 15 andares de escada + 2
    // ajudantes num frete de 20 km passa do teto — caso real, nao inventado.
    const t = tabela(20, true, 15);
    const r = await precoDaTela(t, { ...CENARIO, ajudantes: 2 }, SEM_CAMADA);
    expect(t.utilitario.total).toBeGreaterThan(800);
    expect(r.revisao.utilitario).toBe("acima_do_teto");
  });

  it("o teto e' o mesmo numero que o bot usa, nao uma copia", async () => {
    const acima = validarLimiteAbsoluto(5000, "utilitario");
    expect(acima.ok).toBe(false);
    const dentro = validarLimiteAbsoluto(700, "utilitario");
    expect(dentro.ok).toBe(true);
  });
});

describe("media historica — so' no veiculo escolhido, como no bot", () => {
  it("anomalia no veiculo escolhido tira o preco da tela", async () => {
    const r = await precoDaTela(
      tabela(20),
      { ...CENARIO, veiculoEscolhido: "hr" },
      {
        ...SEM_CAMADA,
        historico: async (p) => ({
          ok: false,
          precoOriginal: p,
          motivo: "muito acima da media",
          tipo: "anomalia_historica",
        }),
      },
    );
    expect(r.revisao.hr).toBe("anomalia_historica");
    expect(r.revisao.utilitario).toBeUndefined();
  });

  it("sem veiculo escolhido o historico nem e' consultado", async () => {
    let chamou = 0;
    await precoDaTela(tabela(20), CENARIO, {
      ...SEM_CAMADA,
      historico: async (p) => {
        chamou++;
        return { ok: true, preco: p };
      },
    });
    expect(chamou).toBe(0);
  });
});

describe("comAjuste", () => {
  it("nao inventa linha quando o total nao mudou", () => {
    const p = tabela(20).hr;
    expect(comAjuste(p, p.total).ajuste).toBe(0);
  });

  it("o extrato sempre fecha com o total", () => {
    const p = tabela(20).hr;
    const novo = comAjuste(p, p.total + 55);
    expect(novo.ajuste).toBe(55);
    expect(novo.base + novo.ajudante + novo.elevador + novo.escada + novo.feriado + novo.ajuste!).toBe(novo.total);
  });
});

// ===================================================================
// O TETO ANDA COM O SERVICO — 01/Dez/2026.
// Medido: entulho de utilitario, 19,8 km, 3 ajudantes = R$ 1.046, contra teto
// de frete de R$ 800. Sem isto, TODO entulho cairia em "preço a confirmar" e
// ninguem veria preco de entulho na tela — justo o servico que ele mandou
// passar a cobrar.
// ===================================================================
describe("servico caro nao e' preco absurdo", () => {
  function tabelaEntulho() {
    const base = calcularPrecosCompleto(19.8, true, 0, false, "", null);
    return {
      utilitario: fecharPreco(base.utilitario, 19.8, 3, "entulho"),
      hr: fecharPreco(base.hr, 19.8, 3, "entulho"),
      caminhao_bau: fecharPreco(base.caminhao_bau, 19.8, 3, "entulho"),
    };
  }

  it("entulho acima do teto de FRETE sai na tela — o teto sobe 1,8x junto", async () => {
    const t = tabelaEntulho();
    expect(t.utilitario.total).toBeGreaterThan(800); // teto de frete
    const r = await precoDaTela(
      t,
      { km: 19.8, zona: "normal", qtdItens: 10, ajudantes: 3, servico: "entulho" },
      SEM_CAMADA,
    );
    expect(r.revisao.utilitario).toBeUndefined();
    expect(r.precos.utilitario.total).toBe(t.utilitario.total);
  });

  it("sem dizer o servico, o mesmo numero cai em revisao — prova que o fator e' o que muda", async () => {
    const t = tabelaEntulho();
    const r = await precoDaTela(
      t,
      { km: 19.8, zona: "normal", qtdItens: 10, ajudantes: 3 },
      SEM_CAMADA,
    );
    expect(r.revisao.utilitario).toBe("acima_do_teto");
  });

  it("absurdo continua absurdo: entulho acima de 800 x 1,8 ainda vai pro humano", async () => {
    const t = tabelaEntulho();
    const r = await precoDaTela(
      t,
      { km: 19.8, zona: "normal", qtdItens: 10, ajudantes: 3, servico: "entulho" },
      { ...SEM_CAMADA, ajustar: async () => 5000 },
    );
    expect(r.revisao.utilitario).toBe("acima_do_teto");
  });

  it("entulho nao passa pela media historica — ela so' conhece frete", async () => {
    let chamou = 0;
    const r = await precoDaTela(
      tabelaEntulho(),
      { km: 19.8, zona: "normal", qtdItens: 10, ajudantes: 3, servico: "entulho", veiculoEscolhido: "hr" },
      {
        ...SEM_CAMADA,
        historico: async (p) => {
          chamou++;
          return { ok: false, precoOriginal: p, motivo: "x", tipo: "anomalia_historica" };
        },
      },
    );
    expect(chamou).toBe(0);
    expect(r.revisao.hr).toBeUndefined();
  });
});
