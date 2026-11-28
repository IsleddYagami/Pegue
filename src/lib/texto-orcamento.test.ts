// TRAVA DA MENSAGEM — 21/Nov/2026.
//
// ORDEM DO FABIO: *"no whats o ideal e' ja chegar p mim o que ela orcou,
// endereco, preco, ajudantes etc p eu ja dar sequencia no atendimento sem
// precisar ficar fazendo a pessoa ter que responder duas vezes a mesma coisa"*.
//
// O que isto impede: campo que a tela tem e a mensagem nao leva. Cada linha que
// falta aqui e' uma pergunta repetida no atendimento.

import { describe, it, expect } from "vitest";
import { textoDoOrcamento, CAMPOS_DA_MENSAGEM } from "./texto-orcamento";

const CHEIO = {
  origem: "Rua Antônio Agu, 120, Osasco, SP",
  destino: "Vila Mariana, São Paulo, SP",
  km: 22.4,
  servico: "Entulho",
  carga: "1 geladeira, 2 caixas",
  veiculo: "HR",
  quando: "sexta, 28 de novembro — manhã",
  acesso: "2 andar(es) de escada",
  ajudantes: 2,
  valor: "R$ 420",
  nome: "Fabio",
  telefone: "11970363713",
  pedido: "PGXYZ123",
};

describe("a mensagem leva TUDO que a pessoa respondeu", () => {
  it("nenhum campo fica pra tras", () => {
    const t = textoDoOrcamento(CHEIO);
    for (const campo of CAMPOS_DA_MENSAGEM) {
      expect(t).toContain(campo);
    }
  });

  it("o endereco com numero chega inteiro, nas duas pontas", () => {
    const t = textoDoOrcamento(CHEIO);
    expect(t).toContain("De: Rua Antônio Agu, 120, Osasco, SP");
    expect(t).toContain("Para: Vila Mariana, São Paulo, SP");
  });

  it("preco e ajudantes estao escritos", () => {
    const t = textoDoOrcamento(CHEIO);
    expect(t).toContain("Valor na tela: R$ 420");
    expect(t).toContain("Ajudantes: 2");
  });

  it("o pedido aberto no site vai junto", () => {
    expect(textoDoOrcamento(CHEIO)).toContain("Pedido PGXYZ123 aberto no site.");
  });

  it("zero ajudante e' informacao, nao ausencia", () => {
    expect(textoDoOrcamento({ origem: "a", destino: "b", ajudantes: 0 })).toContain("Ajudantes: 0");
  });

  it("campo vazio nao vira linha — ninguem manda 'Veiculo: —'", () => {
    const t = textoDoOrcamento({ origem: "Osasco, SP", destino: "Cotia, SP" });
    expect(t).not.toContain("Veículo:");
    expect(t).not.toContain("Valor na tela:");
    expect(t).not.toContain("Nome:");
    expect(t).not.toContain("—\n");
  });

  it("sem endereco ainda assim sai mensagem, com travessao no lugar", () => {
    const t = textoDoOrcamento({ origem: "", destino: "" });
    expect(t).toContain("De: —");
    expect(t).toContain("Para: —");
  });

  it("a intencao abre a mensagem — cotou, quer contratar, ou nao cotou", () => {
    expect(textoDoOrcamento({ ...CHEIO, intencao: "Oi! Quero contratar" })).toMatch(
      /^Oi! Quero contratar\n/,
    );
    expect(textoDoOrcamento(CHEIO)).toMatch(/^Oi! Cotei no site da Pegue:\n/);
  });
});
