// TRAVA DAS GUARDAS DO GUINCHO — 21/Nov/2026.
//
// PARIDADE: o guincho tem que recusar exatamente onde o frete recusa. O defeito
// medido no ar em 21/Nov ("Centro, Sao Paulo" caindo em Diadema, 29,2 km) vale
// igual aqui: guincho cotado do lugar errado e' preco errado do mesmo jeito.
//
// Entao estes testes repetem, pro guincho, os casos que ja estao travados no
// frete (cidade-confere.test.ts) — e somam a conta do preco.

import { describe, it, expect } from "vitest";
import { decidirGuincho, normalizarPedidoGuincho } from "./guincho-cotacao";
import { TOLERANCIA_BORDA_KM } from "./cotacao";
import { precoGuincho } from "./guincho";

const OSASCO = { lat: -23.5329, lng: -46.7916, uf: "SP", cidade: "Osasco" };
const SAO_PAULO = { lat: -23.5505, lng: -46.6333, uf: "SP", cidade: "São Paulo" };
const DIADEMA = { lat: -23.6861, lng: -46.6228, uf: "SP", cidade: "Diadema" };
const BARUERI = { lat: -23.5107, lng: -46.8761, uf: "SP", cidade: "Barueri" };
const ALPHAVILLE = { lat: -23.4967, lng: -46.8528, uf: "SP", cidade: "Santana de Parnaíba" };
const CURITIBA = { lat: -25.4284, lng: -49.2733, uf: "PR", cidade: "Curitiba" };

const DIA_COMUM = new Date(2026, 10, 25, 14, 0, 0);

function pedir(extra: Record<string, unknown> = {}) {
  const p = normalizarPedidoGuincho({
    origem: "Presidente Altino, Osasco, SP",
    destino: "Centro, São Paulo, SP",
    cidadeOrigem: "Osasco",
    cidadeDestino: "São Paulo",
    veiculo: "carro_comum",
    quando: "agendado",
    ...extra,
  });
  if (!p) throw new Error("pedido nao normalizou");
  return p;
}

describe("o pedido so' passa se vier completo", () => {
  it("sem endereco nao vira pedido", () => {
    expect(normalizarPedidoGuincho({ veiculo: "moto" })).toBeNull();
  });

  it("veiculo que nao e' da tabela nao vira pedido — nada de chutar categoria", () => {
    expect(
      normalizarPedidoGuincho({ origem: "a", destino: "b", veiculo: "caminhao_bau" }),
    ).toBeNull();
    expect(normalizarPedidoGuincho({ origem: "a", destino: "b" })).toBeNull();
  });

  it("quando desconhecido cai em agendado, que e' o lado sem taxa", () => {
    expect(normalizarPedidoGuincho({ origem: "a", destino: "b", veiculo: "moto" })?.quando).toBe(
      "agendado",
    );
    expect(
      normalizarPedidoGuincho({ origem: "a", destino: "b", veiculo: "moto", quando: "agora" })
        ?.quando,
    ).toBe("agora");
  });
});

describe("as mesmas travas do frete", () => {
  it("endereco nao confirmado pelo mapa nao vira preco", () => {
    expect(decidirGuincho(pedir(), null, SAO_PAULO, undefined, DIA_COMUM)).toMatchObject({
      ok: false,
      motivo: "origem_nao_validada",
      precisaHumano: true,
    });
    expect(decidirGuincho(pedir(), OSASCO, null, undefined, DIA_COMUM)).toMatchObject({
      ok: false,
      motivo: "destino_nao_validado",
    });
  });

  it("fora de Sao Paulo nao sai preco", () => {
    expect(decidirGuincho(pedir(), OSASCO, CURITIBA, undefined, DIA_COMUM)).toMatchObject({
      ok: false,
      motivo: "destino_fora_do_estado",
    });
  });

  it("o caso real: a pessoa disse Sao Paulo e o mapa devolveu Diadema", () => {
    expect(decidirGuincho(pedir(), OSASCO, DIADEMA, undefined, DIA_COMUM)).toMatchObject({
      ok: false,
      motivo: "cidade_nao_confere",
      precisaHumano: true,
    });
  });

  it("mesmo ponto nas duas pontas nao e' guincho, e' erro de digitacao", () => {
    // As duas pontas em Osasco: a cidade CONFERE, o que cai e' a distancia.
    const r = decidirGuincho(
      pedir({ destino: "Presidente Altino, Osasco, SP", cidadeDestino: "Osasco" }),
      OSASCO,
      OSASCO,
      undefined,
      DIA_COMUM,
    );
    expect(r).toMatchObject({ ok: false, motivo: "mesma_origem_e_destino", precisaHumano: false });
  });

  it("bairro de divisa passa com o centro da cidade escolhida, e lugar errado nao", () => {
    expect(TOLERANCIA_BORDA_KM).toBe(8);
    const divisa = decidirGuincho(
      pedir({ destino: "Alphaville, Barueri, SP", cidadeDestino: "Barueri" }),
      OSASCO,
      ALPHAVILLE,
      { destino: BARUERI },
      DIA_COMUM,
    );
    expect(divisa.ok).toBe(true);

    const errado = decidirGuincho(pedir(), OSASCO, DIADEMA, { destino: SAO_PAULO }, DIA_COMUM);
    expect(errado).toMatchObject({ ok: false, motivo: "cidade_nao_confere" });
  });
});

describe("quando pode cotar, o preco e' o da tabela", () => {
  it("o total bate com precoGuincho pro km medido", () => {
    const r = decidirGuincho(pedir(), OSASCO, SAO_PAULO, undefined, DIA_COMUM);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.km).toBeGreaterThan(0);
    expect(r.preco).toEqual(precoGuincho(r.km, "carro_comum", "agendado", DIA_COMUM));
    expect(r.veiculo).toBe("carro_comum");
  });

  it("guincho imediato de madrugada sai mais caro que o agendado do mesmo trajeto", () => {
    const madrugada = new Date(2026, 10, 25, 3, 0, 0);
    const agendado = decidirGuincho(pedir(), OSASCO, SAO_PAULO, undefined, madrugada);
    const agora = decidirGuincho(pedir({ quando: "agora" }), OSASCO, SAO_PAULO, undefined, madrugada);
    expect(agendado.ok && agora.ok).toBe(true);
    if (!agendado.ok || !agora.ok) return;
    expect(agora.preco.total).toBeGreaterThan(agendado.preco.total);
    expect(agora.preco.taxaNome).toBe("noturno");
  });

  it("veiculo maior, preco maior no mesmo trajeto", () => {
    const carro = decidirGuincho(pedir(), OSASCO, SAO_PAULO, undefined, DIA_COMUM);
    const van = decidirGuincho(
      pedir({ veiculo: "veiculo_grande" }),
      OSASCO,
      SAO_PAULO,
      undefined,
      DIA_COMUM,
    );
    expect(carro.ok && van.ok).toBe(true);
    if (!carro.ok || !van.ok) return;
    expect(van.preco.total).toBeGreaterThan(carro.preco.total);
  });
});
