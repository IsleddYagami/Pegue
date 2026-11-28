// A MENSAGEM QUE CHEGA NO WHATSAPP DELE.
//
// ORDEM DO FABIO (21/Nov/2026), palavra por palavra:
// *"no whats o ideal e' ja chegar p mim o que ela orcou, endereco, preco,
// ajudantes etc p eu ja dar sequencia no atendimento sem precisar ficar fazendo
// a pessoa ter que responder duas vezes a mesma coisa"*.
//
// Por que isso mora numa lib, e nao dentro da tela: se a mensagem e' montada
// solta no componente, nenhum teste segura. E o prejuizo de esquecer um campo
// nao e' visual — e' o atendimento perguntando de novo o que a pessoa ja
// respondeu, que e' exatamente o que ele mandou acabar. Entao a montagem e'
// funcao pura, com trava em texto-orcamento.test.ts: campo que a tela tem e a
// mensagem nao leva, quebra o teste.
//
// REGRA: campo vazio nao vira linha. Ninguem manda "Veiculo: —".

export interface OrcamentoParaTexto {
  /** Primeira linha. O que ela quer dizer: cotei, quero contratar, nao cotou. */
  intencao?: string | null;
  /** Endereco de saida, com numero se ela escreveu. */
  origem: string;
  /** Endereco de entrega, com numero se ela escreveu. */
  destino: string;
  km?: number | null;
  /** Nome do servico — so' quando nao e' frete comum (entulho, descarte...). */
  servico?: string | null;
  carga?: string | null;
  veiculo?: string | null;
  /** Dia e janela, ja' escritos ("sexta, 28 de novembro — manha"). */
  quando?: string | null;
  acesso?: string | null;
  ajudantes?: number | null;
  /** Valor ja' formatado em reais. */
  valor?: string | null;
  nome?: string | null;
  telefone?: string | null;
  /** Codigo do pedido, quando o site ja' abriu um. */
  pedido?: string | null;
}

/** Campos que NAO podem faltar quando a tela tem o dado. Trava do teste. */
export const CAMPOS_DA_MENSAGEM = [
  "De:",
  "Para:",
  "Distância:",
  "Serviço:",
  "Carga:",
  "Veículo:",
  "Quando:",
  "Acesso:",
  "Ajudantes:",
  "Valor na tela:",
  "Nome:",
  "WhatsApp:",
] as const;

export function textoDoOrcamento(o: OrcamentoParaTexto): string {
  const linhas: string[] = [
    o.intencao?.trim() || "Oi! Cotei no site da Pegue:",
    "",
    `De: ${o.origem.trim() || "—"}`,
    `Para: ${o.destino.trim() || "—"}`,
  ];

  if (typeof o.km === "number") linhas.push(`Distância: ${o.km} km`);
  if (o.servico?.trim()) linhas.push(`Serviço: ${o.servico.trim()}`);
  if (o.carga?.trim()) linhas.push(`Carga: ${o.carga.trim()}`);
  if (o.veiculo?.trim()) linhas.push(`Veículo: ${o.veiculo.trim()}`);
  if (o.quando?.trim()) linhas.push(`Quando: ${o.quando.trim()}`);
  if (o.acesso?.trim()) linhas.push(`Acesso: ${o.acesso.trim()}`);
  if (typeof o.ajudantes === "number") linhas.push(`Ajudantes: ${o.ajudantes}`);
  if (o.valor?.trim()) linhas.push("", `Valor na tela: ${o.valor.trim()}`);

  // Quem e' ela. Vai na mensagem que ela mesma envia, pro atendimento comecar
  // sabendo com quem fala — nunca sai daqui pra outro lugar.
  const quem: string[] = [];
  if (o.nome?.trim()) quem.push(`Nome: ${o.nome.trim()}`);
  if (o.telefone?.trim()) quem.push(`WhatsApp: ${o.telefone.trim()}`);
  if (quem.length) linhas.push("", ...quem);

  if (o.pedido?.trim()) linhas.push("", `Pedido ${o.pedido.trim()} aberto no site.`);

  return linhas.join("\n");
}
