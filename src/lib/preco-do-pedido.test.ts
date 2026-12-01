// TRAVA DA PARIDADE TELA x WHATSAPP — 01/Dez/2026.
//
// O defeito que isto conserta (ordem dele: "leva pro zap"): o MESMO servico
// tinha dois precos. A tela cobrava entulho 1,8x com 3 ajudantes obrigatorios
// e descarte 1,3x; o bot do WhatsApp nao conhecia nem um nem outro — cobrava
// frete comum. E a conta de ajudante do bot so' sabia somar o SEGUNDO: com 3
// ajudantes, o terceiro ia de graca.
//
// Agora os dois canais chamam fecharPreco(). Este teste mede os dois caminhos
// e exige o MESMO numero.

import { describe, it, expect } from "vitest";
import { calcularPrecos, calcularPrecosCompleto, precoAjudante } from "./bot-utils";
import { decidirCotacao, normalizarPedido } from "./cotacao";
import { fecharPreco } from "./preco-do-pedido";
import { ajudantesDoServico, PREMIO_SERVICO } from "./servicos-especiais";
import { servicoDoTexto } from "./servico-do-texto";

const OSASCO = { lat: -23.5329, lng: -46.7916, uf: "SP", cidade: "Osasco" };
const SAO_PAULO = { lat: -23.5505, lng: -46.6333, uf: "SP", cidade: "São Paulo" };

describe("fecharPreco", () => {
  it("frete sem ajudante nao muda nada", () => {
    const p = calcularPrecos(20, "hr", false, 0, false, "").padrao;
    expect(fecharPreco(p, 20, 0, "frete")).toEqual(p);
  });

  it("o terceiro ajudante NAO sai de graca — era o furo do bot", () => {
    const p = calcularPrecos(20, "hr", true, 0, false, "").padrao;
    const tres = fecharPreco(p, 20, 3, "frete");
    expect(tres.ajudante).toBe(p.ajudante + 2 * precoAjudante(20));
    expect(tres.total).toBe(p.total + 2 * precoAjudante(20));
  });

  it("o premio pega o trabalho inteiro, ajudantes incluidos", () => {
    const p = calcularPrecos(20, "hr", true, 0, false, "").padrao;
    const comAjud = p.total + 2 * precoAjudante(20);
    expect(fecharPreco(p, 20, 3, "entulho").total).toBe(Math.round(comAjud * PREMIO_SERVICO.entulho));
    // Se o premio entrasse ANTES dos ajudantes, daria menos — o teste separa.
    expect(fecharPreco(p, 20, 3, "entulho").total).toBeGreaterThan(
      Math.round(p.total * PREMIO_SERVICO.entulho),
    );
  });
});

describe("o mesmo pedido, nos dois canais, da' o mesmo numero", () => {
  /** O caminho do BOT: texto livre -> servico -> ajudantes -> fecharPreco. */
  function pelaBoca(texto: string, pedidosDeAjudante: number, km: number, veiculo: string) {
    const servico = servicoDoTexto(texto);
    const ajudantes = ajudantesDoServico(servico, pedidosDeAjudante);
    const base = calcularPrecos(km, veiculo, ajudantes > 0, 0, false, "").padrao;
    return { total: fecharPreco(base, km, ajudantes, servico).total, servico, ajudantes };
  }

  /** O caminho da TELA: itens do catalogo -> decidirCotacao. */
  function pelaTela(itens: { id: string; qtd: number }[], pedidosDeAjudante: number) {
    const p = normalizarPedido({
      origem: "Presidente Altino, Osasco, SP",
      destino: "Centro, São Paulo, SP",
      ajudantes: pedidosDeAjudante,
      itens,
    });
    const r = decidirCotacao(p!, OSASCO, SAO_PAULO);
    if (!r.ok) throw new Error(`cotacao recusada: ${r.motivo}`);
    return r;
  }

  it("ENTULHO: os dois cobram 1,8x e os dois entram com 3 ajudantes", () => {
    const tela = pelaTela([{ id: "entulho_saco", qtd: 10 }], 0);
    expect(tela.servico).toBe("entulho");
    expect(tela.ajudantes).toBe(3);

    const bot = pelaBoca("preciso tirar entulho de obra", 0, tela.km, "utilitario");
    expect(bot.servico).toBe("entulho");
    expect(bot.ajudantes).toBe(3);
    expect(bot.total).toBe(tela.precos.utilitario.total);
  });

  it("DESCARTE: os dois cobram 1,3x, e sem ajudante obrigatorio", () => {
    const tela = pelaTela([{ id: "descarte_sofa", qtd: 1 }], 1);
    expect(tela.servico).toBe("descarte");
    expect(tela.ajudantes).toBe(1);

    const bot = pelaBoca("um sofá velho pra jogar fora", 1, tela.km, "utilitario");
    expect(bot.servico).toBe("descarte");
    expect(bot.total).toBe(tela.precos.utilitario.total);
  });

  it("FRETE comum continua igual nos dois — nada encareceu sem motivo", () => {
    const tela = pelaTela([{ id: "sofa_3", qtd: 1 }], 1);
    expect(tela.servico).toBe("frete");
    const bot = pelaBoca("um sofá de 3 lugares", 1, tela.km, "utilitario");
    expect(bot.total).toBe(tela.precos.utilitario.total);
  });

  it("o numero do entulho e' MAIOR que o do mesmo frete — a ordem dele", () => {
    const base = calcularPrecosCompleto(20, false, 0, false, "", null);
    const frete = fecharPreco(base.utilitario, 20, 0, "frete").total;
    const entulho = fecharPreco(base.utilitario, 20, 3, "entulho").total;
    expect(entulho).toBeGreaterThan(frete * 1.8);
  });
});
