"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Truck,
} from "lucide-react";
import { fetchComTimeout } from "@/lib/fetch-utils";
import { SeletorLocal, type Local } from "@/components/seletor-local";
import { enderecoParaCotar } from "@/lib/endereco-local";
import { textoDoOrcamento } from "@/lib/texto-orcamento";
import { SeletorItens } from "@/components/seletor-itens";
import {
  cabeNoVeiculo,
  descricaoCarga,
  resumirCarga,
  servicoDaCarga,
  type ItemEscolhido,
  type ServicoCarga,
} from "@/lib/itens-carga";
import {
  AJUDANTES_MINIMOS,
  INCLUI_SERVICO,
  NOME_SERVICO,
} from "@/lib/servicos-especiais";
import { VEICULOS } from "@/lib/veiculos";

// COTACAO NA TELA, PASSO A PASSO.
//
// Fluxo desenhado pelo Fabio em 7/Nov/2026, palavra por palavra: "bairro cidade
// de saida e bairro cidade de entrega. quantos itens a pessoa seleciona,
// descreva ou selecione os itens, em cada opcao ela pode colocar se quiser as
// medidas isso pode ser opcional, e por ultimo ela pode escolher o veiculo que
// quer contratar, utilitario, hr carroceria, caminhao bau, dia que precisa do
// servico, apartamento ou terreo isso e importante pois muda orcamento,
// quantos ajudantes (...) apos isso o valor".
//
// E a regra de forma, dele tambem: "precisa ser bonito, extremamente intuitivo
// ate um analfabeto deve conseguir preencher isso, visual intuitivo dinamico,
// facil, rapido, sem dificuldades, selecao rapida".
//
// POR QUE NAO PEDE ENDERECO NEM CEP
// "as pessoas nao vao ficar digitando cep, o povo e preguicoso (...) as pessoas
// sabem o bairro de retira e entrega, e para termos certeza do bairro que ele
// esta citando por isso eu falei p colocar cidade assim nao tem erro, depois
// caso ele feche e aceite contratar o servico ai simele inclui o endereco
// completo". Entao o PADRAO continua sendo bairro + cidade, e ninguem e'
// obrigado a digitar endereco pra ver preco.
//
// ENDERECO COM NUMERO E' OPCAO (ordem dele, 21/Nov/2026: *"o ideal nao era
// esta nessas duas primeiras a pessoas escolhe se quer colocar bairro ou
// endereco?"*, respondida com "Coloca"). Quem quiser troca a aba no passo 1 ou
// 2 e escreve rua e numero; quem nao quiser nem ve diferenca. Endereco escrito
// cota o ponto exato em vez do centro do bairro, e e' ele que chega pro
// fretista no pedido (origem_endereco / destino_endereco).
//
// LEI QUE NAO MUDOU: jamais cotar sem certeza. Quem decide se sai preco e'
// lib/cotacao.ts no servidor, com os dois pontos confirmados pelo geocoder.
// Bairro que o geocoder nao confirma NAO vira preco — vira caminho pro humano.

const WHATSAPP = "5511970363713";

type PrecoDetalhado = {
  /** O que as regras de excecao do Fabio mudaram no total (0 quando nenhuma). */
  ajuste?: number;
  base: number;
  ajudante: number;
  elevador: number;
  escada: number;
  feriado: number;
  total: number;
  feriadoNome?: string;
};

type TabelaPrecos = {
  utilitario: PrecoDetalhado;
  hr: PrecoDetalhado;
  caminhao_bau: PrecoDetalhado;
};

type Chave = keyof TabelaPrecos;

type Resposta =
  | {
      ok: true;
      km: number;
      zona: string;
      cidadeOrigem: string | null;
      cidadeDestino: string | null;
      precos: TabelaPrecos;
      /** Frete, descarte ou entulho. Quem decide e' o servidor, pelos itens. */
      servico?: ServicoCarga;
      adicionais?: { ajudantes?: number };
      /**
       * Veiculo cujo preco a sanidade reprovou (acima do teto ou fora da media
       * historica). O bot do WhatsApp nunca mostrou numero nesse caso: manda
       * pro humano. A tela faz igual — numero nenhum, WhatsApp com tudo
       * escrito. LEI: jamais cotar sem certeza.
       */
      revisao?: Partial<Record<Chave, string>>;
      mensagemRevisao?: string;
    }
  | { ok: false; motivo: string; mensagem?: string; precisaHumano?: boolean };

type Confianca = {
  fretistasVerificados: number | null;
  fretesConcluidos: number | null;
  notaMedia: number | null;
  totalAvaliacoes: number | null;
  verificacoes: string[];
};

const JANELAS = [
  { chave: "manhã", nome: "Manhã", detalhe: "8h às 12h" },
  { chave: "tarde", nome: "Tarde", detalhe: "12h às 18h" },
  { chave: "tanto faz", nome: "Tanto faz", detalhe: "o dia todo" },
] as const;

const PASSOS = [
  "De onde sai",
  "Pra onde vai",
  "O que vai",
  "Veículo",
  "Quando",
  "Acesso",
  "Ajudantes",
] as const;

function reais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 });
}

function hojeISO(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function dataPorExtenso(iso: string): string {
  if (!iso) return "";
  const [a, m, d] = iso.split("-").map(Number);
  if (!a || !m || !d) return iso;
  return new Date(a, m - 1, d).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

export function Cotador() {
  // --- o que a pessoa escolheu, na ordem do fluxo ---
  const [passo, setPasso] = useState(0);
  const [localOrigem, setLocalOrigem] = useState<Local>({ bairro: "", cidade: "", endereco: "" });
  const [localDestino, setLocalDestino] = useState<Local>({ bairro: "", cidade: "", endereco: "" });
  const [itens, setItens] = useState<ItemEscolhido[]>([]);
  const [veiculo, setVeiculo] = useState<Chave | null>(null);
  const [data, setData] = useState("");
  const [janela, setJanela] = useState<string>("tanto faz");
  const [acesso, setAcesso] = useState<"terreo" | "elevador" | "escada">("terreo");
  const [andares, setAndares] = useState(1);
  const [ajudantes, setAjudantes] = useState(0);

  // --- resultado ---
  const [carregando, setCarregando] = useState(false);
  const [resp, setResp] = useState<Resposta | null>(null);
  const [erroRede, setErroRede] = useState<string | null>(null);
  const [conf, setConf] = useState<Confianca | null>(null);

  // --- fechamento ---
  const [nomeCliente, setNomeCliente] = useState("");
  const [telCliente, setTelCliente] = useState("");
  const [fechando, setFechando] = useState(false);
  const [erroPedido, setErroPedido] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pedido, setPedido] = useState<{
    codigo: string;
    valor: number;
    avisoCliente: boolean;
    adminsAvisados: number;
  } | null>(null);

  const resumo = useMemo(() => resumirCarga(itens), [itens]);
  // Servico que os itens pedem. A tela usa isso so' pra EXPLICAR; o preco e o
  // minimo de ajudantes quem decide e' o servidor (lib/cotacao + servicos-especiais).
  const servico = useMemo(() => servicoDaCarga(itens).servico, [itens]);
  const ajudantesMinimos = AJUDANTES_MINIMOS[servico];
  // Cidade sozinha JA' VALE. Antes, quem escolhia so' a cidade na lista levava
  // um bairro inventado ("Centro") — e "Centro, Sao Paulo" cai em Diadema no
  // mapa. Nao se inventa endereco: sem bairro, cota a cidade.
  // A frase que vai pro mapa mora em lib/endereco-local, com trava de teste:
  // rua com numero manda, depois o bairro, depois a cidade sozinha.
  const origem = enderecoParaCotar(localOrigem);
  const destino = enderecoParaCotar(localDestino);

  // Cada passo e menor que o anterior: sem isto, ao avancar a pagina encolhe
  // e a pessoa fica olhando pro rodape em vez da proxima pergunta. Visto na
  // conferencia de 7/Nov, no navegador.
  const cartao = useRef<HTMLDivElement | null>(null);
  const primeiroRender = useRef(true);
  useEffect(() => {
    if (primeiroRender.current) {
      primeiroRender.current = false;
      return;
    }
    cartao.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [passo]);

  useEffect(() => {
    fetchComTimeout("/api/confianca", {}, 10000)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setConf(d))
      .catch(() => setConf(null));
  }, []);

  const podeAvancar = [
    !!origem,
    !!destino,
    true, // a carga pode ficar em branco: quem sabe o veiculo cota direto
    !!veiculo,
    !!data,
    acesso !== "escada" || andares >= 1,
    true,
  ][passo];

  async function cotar() {
    setCarregando(true);
    setResp(null);
    setErroRede(null);
    setPedido(null);
    try {
      const r = await fetchComTimeout(
        "/api/cotar",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origem,
            destino,
            // A cidade que a PESSOA escolheu. O servidor confere contra a que o
            // mapa devolver: se o bairro digitado nao for daquela cidade, o
            // Google acha outro lugar e a cotacao e' recusada em vez de sair
            // errada (21/Nov/2026 — "Centro, Sao Paulo" caia em Diadema).
            cidadeOrigem: localOrigem.cidade || null,
            cidadeDestino: localDestino.cidade || null,
            ajudantes,
            elevador: acesso === "elevador",
            andares: acesso === "escada" ? andares : 0,
            dataAgendada: data || null,
            // Os itens vao pra cotacao desde 15/Nov: e' por eles que o
            // servidor descobre se isso e' frete, descarte ou remocao de
            // entulho — e cobra diferente.
            itens,
            // O veiculo escolhido vai junto pra sanidade historica rodar no
            // MESMO veiculo que o bot roda. Trocar de veiculo depois nao
            // refaz a cotacao: o piso/teto e as regras do Fabio ja' valem pros
            // tres, e o /api/pedido confere de novo antes de criar o pedido.
            veiculo,
          }),
        },
        25000,
      );
      setResp(await r.json());
    } catch {
      setErroRede("Deu problema na conexão. Tenta de novo ou fala com a gente no WhatsApp.");
    } finally {
      setCarregando(false);
    }
  }

  async function fecharPedido(e: React.FormEvent) {
    e.preventDefault();
    if (!veiculo) return;
    setErroPedido(null);
    setFechando(true);
    try {
      const r = await fetchComTimeout(
        "/api/pedido",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origem,
            destino,
            // Mesma conferencia da cotacao: o pedido recalcula o preco, entao
            // tem que passar pela mesma trava de cidade.
            cidadeOrigem: localOrigem.cidade || null,
            cidadeDestino: localDestino.cidade || null,
            ajudantes,
            elevador: acesso === "elevador",
            andares: acesso === "escada" ? andares : 0,
            dataAgendada: data || null,
            janela,
            itens,
            veiculo,
            nome: nomeCliente,
            telefone: telCliente,
          }),
        },
        25000,
      );
      const d = await r.json();
      if (d?.ok) {
        setPedido({
          codigo: d.codigo,
          valor: d.valor,
          avisoCliente: d.avisoCliente !== false,
          adminsAvisados: Number(d.adminsAvisados ?? 0),
        });
      } else {
        setErroPedido(d?.mensagem || "Não consegui abrir o pedido. Tenta de novo ou fala no WhatsApp.");
      }
    } catch {
      setErroPedido("Deu problema na conexão. Tenta de novo ou fala no WhatsApp.");
    } finally {
      setFechando(false);
    }
  }

  const linkWhats = (extra: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(extra)}`;

  /**
   * TUDO O QUE ELA RESPONDEU, NUMA MENSAGEM SO'.
   *
   * ORDEM DO FABIO (21/Nov/2026): *"no whats o ideal e' ja chegar p mim o que
   * ela orcou, endereco, preco, ajudantes etc p eu ja dar sequencia no
   * atendimento sem precisar ficar fazendo a pessoa ter que responder duas
   * vezes a mesma coisa"*.
   *
   * Entao nenhuma resposta da tela pode ficar pra tras: endereco das duas
   * pontas (com numero, se ela escreveu), distancia, servico, carga, veiculo,
   * dia e janela, acesso, ajudantes, valor — e o nome e o WhatsApp dela quando
   * ja' digitou, pra ele nao ter que perguntar quem e'.
   */
  /**
   * TUDO O QUE ELA RESPONDEU, NUMA MENSAGEM SO'.
   *
   * ORDEM DO FABIO (21/Nov/2026): *"no whats o ideal e' ja chegar p mim o que
   * ela orcou, endereco, preco, ajudantes etc p eu ja dar sequencia no
   * atendimento sem precisar ficar fazendo a pessoa ter que responder duas
   * vezes a mesma coisa"*.
   *
   * Quem monta e' lib/texto-orcamento, que tem trava de teste. Aqui so' se
   * junta o que a tela sabe.
   */
  function textoDaCotacao(intencao?: string): string {
    const v = VEICULOS.find((x) => x.chave === veiculo);
    // O servico vem do servidor quando ja' cotou; antes disso, do que esta
    // marcado na tela. Entulho e descarte nao podem sumir no caminho pro
    // WhatsApp: e' o que muda a equipe e o destino da carga.
    const serv = resp?.ok === true ? (resp.servico ?? servico) : servico;
    return textoDoOrcamento({
      intencao,
      origem,
      destino,
      km: resp?.ok === true ? resp.km : null,
      servico: serv !== "frete" ? NOME_SERVICO[serv] : null,
      carga: descricaoCarga(itens),
      veiculo: v?.nome ?? null,
      quando: data ? `${dataPorExtenso(data)} — ${janela}` : null,
      acesso:
        acesso === "escada"
          ? `${andares} andar(es) de escada`
          : acesso === "elevador"
            ? "elevador"
            : "térreo",
      ajudantes:
        resp?.ok === true ? (resp.adicionais?.ajudantes ?? ajudantes) : Math.max(ajudantes, AJUDANTES_MINIMOS[serv]),
      // Em revisao NAO vai valor nenhum pro WhatsApp: a mensagem chega com
      // tudo menos o preco, e quem fecha o preco e' ele.
      valor:
        resp?.ok === true && veiculo && !resp.revisao?.[veiculo]
          ? reais(resp.precos[veiculo].total)
          : null,
      nome: nomeCliente,
      telefone: telCliente,
      pedido: pedido?.codigo ?? null,
    });
  }

  async function copiarCotacao() {
    try {
      await navigator.clipboard.writeText(textoDaCotacao());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setErroPedido("Seu navegador bloqueou a cópia. Toca em 'Abrir nosso WhatsApp' que o texto já vai pronto.");
    }
  }

  const encaixe = veiculo ? cabeNoVeiculo(resumo, veiculo) : null;
  const noPreco = resp !== null || carregando;

  return (
    <section
      id="cotar"
      // O cabecalho e fixo: sem margem de rolagem, o link #cotar para com o
      // titulo escondido atras dele (visto no celular, 7/Nov).
      className="scroll-mt-20 border-t border-[#C9A84C]/10 py-16 md:py-24"
      style={{ background: "#000" }}
    >
      <div className="mx-auto max-w-4xl px-4">
        <h2 className="mb-3 text-center text-3xl font-extrabold md:text-4xl">
          Seu preço <span className="text-[#C9A84C]">agora</span>, nesta tela
        </h2>
        <p className="mx-auto mb-10 max-w-xl text-center text-gray-400">
          Sete toques. Bairro e cidade de saída e de entrega. Sem cadastro.
        </p>

        {!noPreco && (
          <div
            ref={cartao}
            className="scroll-mt-24 rounded-2xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-5 md:p-8"
          >
            {/* Trilha: a pessoa ve onde esta e quanto falta. */}
            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#C9A84C]">
                  {passo + 1} de {PASSOS.length} · {PASSOS[passo]}
                </span>
                {passo > 0 && (
                  <button
                    type="button"
                    onClick={() => setPasso((p) => Math.max(0, p - 1))}
                    className="flex items-center gap-1 text-gray-400 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> voltar
                  </button>
                )}
              </div>
              <div className="flex gap-1.5">
                {PASSOS.map((p, i) => (
                  <span
                    key={p}
                    className={`h-1.5 flex-1 rounded-full ${i <= passo ? "bg-[#C9A84C]" : "bg-gray-800"}`}
                  />
                ))}
              </div>
            </div>

            {/* 1 — DE ONDE SAI. Um campo so: escreve o bairro, toca na
                linha "Bairro · Cidade". Ordem do Fabio, 7/Nov: "igual o waze". */}
            {passo === 0 && (
              <SeletorLocal
                valor={localOrigem}
                onMudar={setLocalOrigem}
                rotulo="De que bairro sai"
                rotuloEndereco="De que endereço sai"
                exemplo="Ex: Centro, Presidente Altino, Butantã"
              />
            )}

            {/* 2 — PRA ONDE VAI */}
            {passo === 1 && (
              <SeletorLocal
                valor={localDestino}
                onMudar={setLocalDestino}
                rotulo="Pra que bairro vai"
                rotuloEndereco="Pra que endereço vai"
                exemplo="Ex: Jardim das Flores, Vila Mariana"
              />
            )}

            {/* 3 — O QUE VAI */}
            {passo === 2 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">
                  Toca no que vai. Dá pra somar quantidade e, se quiser, pôr a medida — mas é
                  opcional.
                </p>
                <SeletorItens escolhidos={itens} onMudar={setItens} resumo={resumo} />
                {resumo.totalItens > 0 && (
                  <p className="mt-4 rounded-xl border border-gray-800 bg-black px-4 py-3 text-sm text-gray-300">
                    <strong className="text-white">{resumo.totalItens}</strong>{" "}
                    {resumo.totalItens === 1 ? "item" : "itens"} ·{" "}
                    <strong className="text-white">{resumo.volumeM3} m³</strong> ·{" "}
                    <strong className="text-white">{resumo.pesoKg} kg</strong>
                  </p>
                )}
              </div>
            )}

            {/* 4 — VEICULO */}
            {passo === 3 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">
                  Escolhe o veículo que você quer contratar.
                </p>
                <div className="grid gap-3">
                  {VEICULOS.map((v) => {
                    const checagem = cabeNoVeiculo(resumo, v.chave);
                    const escolhido = veiculo === v.chave;
                    return (
                      <button
                        key={v.chave}
                        type="button"
                        onClick={() => setVeiculo(v.chave)}
                        // O nome esta em spans aninhados ao lado de um emoji
                        // aria-hidden: sem rotulo, o botao chega sem nome em
                        // leitor de tela (visto na conferencia de 7/Nov).
                        aria-label={`Escolher ${v.nome}`}
                        aria-pressed={escolhido}
                        className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition-colors ${
                          escolhido
                            ? "border-[#C9A84C] bg-[#C9A84C]/10"
                            : "border-gray-800 bg-[#0A0A0A] hover:border-gray-600"
                        }`}
                      >
                        <span className="text-3xl leading-none" aria-hidden="true">
                          {v.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-white">{v.nome}</span>
                          <span className="block text-xs leading-relaxed text-gray-500">{v.cabe}</span>
                          {resumo.totalItens > 0 && checagem.motivo === "aperta" && (
                            <span className="mt-1.5 block text-xs text-yellow-300">
                              Pelo que você marcou, a carga não cabe neste. Dá pra seguir assim,
                              mas a gente confirma antes de sair.
                            </span>
                          )}
                          {resumo.totalItens > 0 && checagem.motivo === "ok" && (
                            <span className="mt-1.5 block text-xs text-green-400">
                              Cabe no que você marcou.
                            </span>
                          )}
                          {checagem.motivo === "excede_frota" && (
                            <span className="mt-1.5 block text-xs text-yellow-300">
                              Essa carga passa do nosso maior veículo — melhor falar com a gente.
                            </span>
                          )}
                        </span>
                        {escolhido && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C9A84C]" />}
                      </button>
                    );
                  })}
                </div>
                {resumo.totalItens === 0 && (
                  <p className="mt-3 text-xs text-gray-600">
                    Você não marcou a carga — então aqui vale o que você sabe que precisa.
                  </p>
                )}
              </div>
            )}

            {/* 5 — QUANDO */}
            {passo === 4 && (
              <div className="grid gap-5">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-gray-300">
                    Dia que você precisa
                  </span>
                  <input
                    type="date"
                    aria-label="Dia que você precisa do frete"
                    value={data}
                    min={hojeISO()}
                    onChange={(e) => setData(e.target.value)}
                    className="w-full rounded-xl border border-gray-700 bg-[#111] px-4 py-3.5 text-lg text-white outline-none focus:border-[#C9A84C]"
                  />
                  {data && <span className="mt-1.5 block text-xs text-[#C9A84C]">{dataPorExtenso(data)}</span>}
                </label>
                <div>
                  <span className="mb-1.5 block text-sm font-semibold text-gray-300">Hora</span>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {JANELAS.map((j) => (
                      <button
                        key={j.chave}
                        type="button"
                        onClick={() => setJanela(j.chave)}
                        aria-label={`${j.nome}, ${j.detalhe}`}
                        aria-pressed={janela === j.chave}
                        className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                          janela === j.chave
                            ? "border-[#C9A84C] bg-[#C9A84C]/15"
                            : "border-gray-700 bg-[#111] hover:border-gray-500"
                        }`}
                      >
                        <span
                          className={`block text-sm font-bold ${janela === j.chave ? "text-[#C9A84C]" : "text-gray-300"}`}
                        >
                          {j.nome}
                        </span>
                        <span className="block text-xs text-gray-500">{j.detalhe}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6 — ACESSO */}
            {passo === 5 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">
                  Isso muda o orçamento: carregar no térreo não é a mesma coisa que subir escada.
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      ["terreo", "Térreo", "🏠", "casa ou loja na rua"],
                      ["elevador", "Apartamento com elevador", "🛗", "elevador que leva os móveis"],
                      ["escada", "Apartamento sem elevador", "🪜", "tem que subir escada"],
                    ] as const
                  ).map(([v, label, emoji, detalhe]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAcesso(v)}
                      aria-label={label}
                      aria-pressed={acesso === v}
                      className={`rounded-2xl border p-4 text-left transition-colors ${
                        acesso === v
                          ? "border-[#C9A84C] bg-[#C9A84C]/15"
                          : "border-gray-800 bg-[#0A0A0A] hover:border-gray-600"
                      }`}
                    >
                      <span className="mb-1.5 block text-2xl" aria-hidden="true">
                        {emoji}
                      </span>
                      <span
                        className={`block text-sm font-bold leading-tight ${acesso === v ? "text-[#C9A84C]" : "text-white"}`}
                      >
                        {label}
                      </span>
                      <span className="block text-xs text-gray-500">{detalhe}</span>
                    </button>
                  ))}
                </div>
                {acesso === "escada" && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-gray-800 bg-black p-4">
                    <span className="text-sm text-gray-300">Quantos andares de escada</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={30}
                      value={andares}
                      onChange={(e) => setAndares(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                      className="w-20 rounded-lg border border-gray-700 bg-[#111] px-3 py-2 text-center text-white outline-none focus:border-[#C9A84C]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* 7 — AJUDANTES */}
            {passo === 6 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">
                  Quantos ajudantes você quer, além do motorista?
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {[0, 1, 2].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setAjudantes(n)}
                      aria-label={n === 0 ? "Nenhum ajudante, só o motorista" : n === 1 ? "Um ajudante" : "Dois ajudantes"}
                      aria-pressed={ajudantes === n}
                      className={`rounded-2xl border p-4 text-center transition-colors ${
                        ajudantes === n
                          ? "border-[#C9A84C] bg-[#C9A84C]/15"
                          : "border-gray-800 bg-[#0A0A0A] hover:border-gray-600"
                      }`}
                    >
                      <span
                        className={`block text-2xl font-extrabold ${ajudantes === n ? "text-[#C9A84C]" : "text-white"}`}
                      >
                        {n}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {n === 0 ? "só o motorista" : n === 1 ? "um ajudante" : "dois ajudantes"}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Entulho ja' vai com equipe: a pessoa pode escolher 0 aqui e
                    ainda assim receber 3 pessoas no preco. Dizer isso ANTES do
                    valor evita a surpresa de ver um numero que nao bate com o
                    que ela marcou. */}
                {ajudantesMinimos > 0 && (
                  <p className="mt-4 rounded-xl border border-[#C9A84C]/30 bg-[#C9A84C]/10 px-4 py-3 text-sm text-[#C9A84C]">
                    {NOME_SERVICO[servico]} vai com {ajudantesMinimos} pessoas no mínimo —
                    já estão no preço, mesmo que você escolha menos aqui.
                  </p>
                )}
              </div>
            )}

            {/* AVANCAR / COTAR */}
            <button
              type="button"
              disabled={!podeAvancar}
              onClick={() => {
                if (passo < PASSOS.length - 1) setPasso((p) => p + 1);
                else void cotar();
              }}
              className="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-full bg-[#C9A84C] px-8 py-4 text-lg font-bold text-black transition-transform enabled:hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {passo < PASSOS.length - 1 ? (
                <>
                  Continuar <ArrowRight className="h-5 w-5" />
                </>
              ) : (
                <>
                  Ver meu preço <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
            {!podeAvancar && passo <= 1 && (
              <p className="mt-2.5 text-center text-xs text-gray-600">
                Escreve o bairro e toca no que aparecer embaixo — ou troca pra endereço com
                número.
              </p>
            )}
          </div>
        )}

        {carregando && (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-10 text-gray-300">
            <Loader2 className="h-5 w-5 animate-spin text-[#C9A84C]" /> Conferindo a distância…
          </div>
        )}

        {/* Deu erro de rede? Antes isso era beco sem saida: a pessoa lia o
            aviso e parava ali. Agora sai do mesmo jeito, com a cotacao inteira
            na mensagem. */}
        {erroRede && (
          <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <p className="text-sm text-gray-300">{erroRede}</p>
            </div>
            <a
              href={linkWhats(textoDaCotacao("Oi! O site travou na hora de calcular. Pode me passar o preço?"))}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-6 py-3 text-sm font-bold text-black"
            >
              <MessageCircle className="h-4 w-4" /> Pedir o preço no WhatsApp
            </a>
          </div>
        )}

        {resp && resp.ok === false && (
          <div className="rounded-2xl border border-[#C9A84C]/30 bg-[#C9A84C]/5 p-5 md:p-7">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A84C]" />
              <div>
                {/* Titulo por motivo. Antes TODA recusa dizia "confirmar o
                    bairro" — inclusive quando a saida e a entrega eram o mesmo
                    lugar, ou fora do estado. Status errado pro outro lado. */}
                <p className="font-semibold text-white">
                  {resp.motivo === "area_indisponivel"
                    ? "Essa região a gente combina antes"
                    : resp.motivo === "mesma_origem_e_destino"
                      ? "A saída e a entrega estão no mesmo lugar"
                      : resp.motivo === "origem_fora_do_estado" ||
                          resp.motivo === "destino_fora_do_estado"
                        ? "Fora de São Paulo a gente combina antes"
                        : "Preciso confirmar o bairro antes de dar preço"}
                </p>
                <p className="mt-1 text-sm text-gray-400">
                  {resp.mensagem || "Confere o bairro e a cidade e tenta de novo."}
                </p>
                <p className="mt-3 text-xs text-gray-500">
                  A gente não chuta preço. Se o bairro não bate com a cidade, quem fala com você
                  é uma pessoa.
                </p>
                {/* Recusa NAO pode virar beco sem saida (ordem do Fabio,
                    21/Nov: "ele precisa pelo menos nao travar as pessoas").
                    Entao o WhatsApp e' o botao cheio, com tudo o que ela ja
                    respondeu dentro da mensagem — ela nao responde de novo. */}
                <div className="mt-4 flex flex-wrap gap-3">
                  <a
                    href={linkWhats(
                      textoDaCotacao("Oi! O site não conseguiu confirmar meu bairro. Pode me passar o preço?"),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-6 py-3 text-sm font-bold text-black"
                  >
                    <MessageCircle className="h-4 w-4" /> Pedir o preço no WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setResp(null);
                      setPasso(0);
                    }}
                    className="rounded-full border border-gray-600 px-6 py-3 text-sm font-bold text-gray-300"
                  >
                    Corrigir aqui
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {resp && resp.ok === true && veiculo && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-400">
              <span>
                Distância: <strong className="text-white">{resp.km} km</strong>
              </span>
              {(resp.cidadeOrigem || resp.cidadeDestino) && (
                <span>
                  <strong className="text-white">{resp.cidadeOrigem ?? "—"}</strong> para{" "}
                  <strong className="text-white">{resp.cidadeDestino ?? "—"}</strong>
                </span>
              )}
              {resp.zona !== "normal" && (
                <span className="rounded-full border border-[#C9A84C]/30 px-3 py-1 text-xs text-[#C9A84C]">
                  {resp.zona === "fundao" ? "Região distante — acréscimo aplicado" : "Acesso difícil — acréscimo aplicado"}
                </span>
              )}
            </div>

            {/* O VALOR do veiculo que ele escolheu, grande. */}
            <div className="rounded-2xl border border-[#C9A84C] bg-[#C9A84C]/5 p-6 text-center md:p-8">
              <p className="text-sm text-gray-400">
                {VEICULOS.find((v) => v.chave === veiculo)?.nome}
                {data ? ` · ${dataPorExtenso(data)} — ${janela}` : ""}
              </p>
              {/* Servico que o servidor reconheceu. Entulho e descarte nao sao
                  frete e nao podem chegar na tela com cara de frete. */}
              {resp.servico && resp.servico !== "frete" && (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-[#C9A84C]">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {NOME_SERVICO[resp.servico]}
                </p>
              )}
              {resp.revisao?.[veiculo] ? (
                /* PRECO EM REVISAO — o bot do WhatsApp nunca mostrou numero
                   nesse caso, e a tela tambem nao mostra. Nao e' erro da
                   pessoa e nao e' beco sem saida: o WhatsApp abre com tudo
                   escrito e o preco fechado volta por lá. */
                <div className="mt-4">
                  <p className="text-2xl font-extrabold text-[#C9A84C] md:text-3xl">
                    Preço a confirmar
                  </p>
                  <p className="mx-auto mt-3 max-w-md text-sm text-gray-300">
                    {resp.mensagemRevisao ??
                      "Esse pedido saiu de um valor que a gente confere antes de passar. Fala com a gente no WhatsApp que já vai com tudo escrito."}
                  </p>
                  <a
                    href={linkWhats(
                      textoDaCotacao(
                        "Oi! Cotei no site e caiu pra confirmação de preço. Segue tudo:",
                      ),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A84C] px-6 py-4 font-bold text-black hover:bg-[#d9b85c]"
                  >
                    <MessageCircle className="h-5 w-5" />
                    Fechar preço no WhatsApp
                  </a>
                </div>
              ) : (
                <p className="mt-2 text-5xl font-extrabold text-white md:text-6xl">
                  {reais(resp.precos[veiculo].total)}
                </p>
              )}
              <ul
                className="mx-auto mt-5 max-w-xs space-y-1 border-t border-[#C9A84C]/20 pt-4 text-left text-xs text-gray-400"
                hidden={!!resp.revisao?.[veiculo]}
              >
                <li className="flex justify-between">
                  <span>
                    {resp.servico && resp.servico !== "frete"
                      ? NOME_SERVICO[resp.servico]
                      : "Frete"}
                  </span>
                  <span>{reais(resp.precos[veiculo].base)}</span>
                </li>
                {resp.precos[veiculo].ajudante > 0 && (
                  <li className="flex justify-between">
                    <span>
                      {(() => {
                        // O servidor pode ter forcado o minimo do servico (3
                        // no entulho). Mostrar o numero DELE, nao o que a
                        // pessoa marcou — se nao, a linha mente.
                        const n = resp.adicionais?.ajudantes ?? ajudantes;
                        return `${n} ${n === 1 ? "ajudante" : "ajudantes"}`;
                      })()}
                    </span>
                    <span>{reais(resp.precos[veiculo].ajudante)}</span>
                  </li>
                )}
                {resp.precos[veiculo].elevador > 0 && (
                  <li className="flex justify-between">
                    <span>Elevador</span>
                    <span>{reais(resp.precos[veiculo].elevador)}</span>
                  </li>
                )}
                {resp.precos[veiculo].escada > 0 && (
                  <li className="flex justify-between">
                    <span>Escada ({andares})</span>
                    <span>{reais(resp.precos[veiculo].escada)}</span>
                  </li>
                )}
                {resp.precos[veiculo].feriado > 0 && (
                  <li className="flex justify-between">
                    <span>{resp.precos[veiculo].feriadoNome || "Feriado"}</span>
                    <span>{reais(resp.precos[veiculo].feriado)}</span>
                  </li>
                )}
                {/* Regra de excecao do Fabio (ajustes_precos). O extrato tem
                    que fechar com o total: se o ajuste nao aparecesse, a soma
                    das linhas nao daria o numero grande. */}
                {!!resp.precos[veiculo].ajuste && (
                  <li className="flex justify-between">
                    <span>{resp.precos[veiculo].ajuste! > 0 ? "Ajuste" : "Desconto"}</span>
                    <span>{reais(resp.precos[veiculo].ajuste!)}</span>
                  </li>
                )}
              </ul>
              {/* O que esta incluso: valor agregado na frente do preco. */}
              {resp.servico && resp.servico !== "frete" && (
                <ul className="mx-auto mt-5 max-w-xs space-y-2 border-t border-[#C9A84C]/20 pt-4 text-left text-xs text-gray-300">
                  {INCLUI_SERVICO[resp.servico].map((linha) => (
                    <li key={linha} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A84C]" />
                      {linha}
                    </li>
                  ))}
                </ul>
              )}
              {encaixe?.motivo === "aperta" && (
                <p className="mt-4 text-xs text-yellow-300">
                  Pelo que você marcou, a carga pode não caber neste veículo. A gente confirma
                  antes de sair.
                </p>
              )}
            </div>

            {/* Os outros dois, pra trocar sem refazer nada. */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {VEICULOS.filter((v) => v.chave !== veiculo).map((v) => (
                <button
                  key={v.chave}
                  type="button"
                  onClick={() => setVeiculo(v.chave)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-800 bg-[#0A0A0A] px-4 py-3 text-left hover:border-gray-600"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true">{v.emoji}</span>
                    <span className="truncate text-sm text-gray-300">{v.nome}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-white">
                    {resp.revisao?.[v.chave] ? "a confirmar" : reais(resp.precos[v.chave].total)}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => {
                  setResp(null);
                  setPedido(null);
                  setPasso(0);
                }}
                className="text-gray-400 underline hover:text-white"
              >
                mudar alguma coisa
              </button>
              <Truck className="h-3.5 w-3.5 text-gray-700" aria-hidden="true" />
              <span className="text-gray-600">
                {localOrigem.endereco?.trim() || localDestino.endereco?.trim()
                  ? "Endereço com número já está no orçamento."
                  : "O endereço com número a gente combina no WhatsApp."}
              </span>
            </div>

            {pedido ? (
              <div className="mt-7 rounded-2xl border border-green-500/30 bg-green-500/5 p-6 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-green-400" />
                <p className="text-lg font-bold text-white">
                  Pedido <span className="text-[#C9A84C]">{pedido.codigo}</span> aberto
                </p>
                <p className="mt-2 text-sm text-gray-300">
                  {pedido.avisoCliente
                    ? "Mandei a confirmação no seu WhatsApp, com a carga que você marcou. O endereço completo a gente combina por lá."
                    : pedido.adminsAvisados > 0
                      ? "O pedido está registrado e a equipe já foi avisada. Não consegui te mandar no WhatsApp agora — chama a gente por lá com esse código."
                      : "O pedido está registrado com esse código. Nosso WhatsApp está fora do ar neste momento, então chama a gente por lá quando voltar — ou liga. Não deixa de falar com a gente."}
                </p>
                {/* A conversa abre com o pedido E com a cotacao inteira. Antes
                    ia so' "fechei o pedido X" e o atendimento comecava
                    perguntando tudo de novo. */}
                <a
                  href={linkWhats(textoDaCotacao(`Oi! Fechei o pedido ${pedido.codigo} no site.`))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-8 py-3 text-sm font-bold text-black"
                >
                  <MessageCircle className="h-4 w-4" /> Continuar no WhatsApp
                </a>
              </div>
            ) : (
              <div className="mt-7 grid gap-4">
                {/* FECHAR E' NO WHATSAPP — ordem do Fabio, 21/Nov/2026:
                    *"por enquanto finalizar chamando no zap, mas o site precisa
                    facilitar e ja direcionar a pessoa p o atendimento via
                    whats caso ela queira contratar o servico ou confirmar data
                    de agenda"*.
                    Entao este e' o botao grande, cheio, em cima — e a mensagem
                    ja' vai com endereco, carga, veiculo, dia, ajudantes e
                    valor. Nao depende de API nenhuma: e' link do WhatsApp. */}
                <div className="rounded-2xl border border-[#C9A84C]/50 bg-[#0A0A0A] p-6">
                  <p className="text-base font-bold text-white">Quero contratar</p>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">
                    Abre nosso WhatsApp com o orçamento inteiro já escrito — endereço, carga,
                    veículo, dia, ajudantes{resp.revisao?.[veiculo] ? "" : " e valor"}. Você só
                    confirma a data; não precisa responder nada duas vezes.
                  </p>
                  <a
                    href={linkWhats(
                      textoDaCotacao("Oi! Quero contratar esse serviço e confirmar a data. Cotei no site:"),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A84C] px-8 py-4 text-base font-bold text-black transition-transform hover:scale-[1.01]"
                  >
                    <MessageCircle className="h-5 w-5" /> Fechar no WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => void copiarCotacao()}
                    className="mx-auto mt-3 flex items-center gap-2 text-xs text-gray-500 underline hover:text-gray-300"
                  >
                    {copiado ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> ou copiar o orçamento
                      </>
                    )}
                  </button>
                </div>

                {/* Caminho 2 — o site registra o pedido e a equipe chama.
                    So' aparece quando ha' preco: em revisao o /api/pedido
                    recusa criar (o bot tambem nao cria), entao botao que nao
                    funciona nao fica na tela. */}
                {!resp.revisao?.[veiculo] && (
                  <form
                    onSubmit={fecharPedido}
                    className="flex flex-col rounded-2xl border border-gray-800 bg-[#0A0A0A] p-6"
                  >
                    <p className="text-base font-bold text-white">Ou deixa que a gente te chama</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      Registra o pedido aqui — {VEICULOS.find((v) => v.chave === veiculo)?.nome} por{" "}
                      {reais(resp.precos[veiculo].total)} — e a gente te chama no WhatsApp. Só o
                      nome e o WhatsApp, sem cadastro, sem senha.
                    </p>

                    <div className="mt-5 grid gap-4">
                      <div>
                        <label htmlFor="pedido-nome" className="mb-2 block text-sm text-gray-400">
                          Seu nome
                        </label>
                        <input
                          id="pedido-nome"
                          value={nomeCliente}
                          onChange={(e) => setNomeCliente(e.target.value)}
                          required
                          minLength={2}
                          placeholder="Como posso te chamar"
                          className="w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none focus:border-[#C9A84C]"
                        />
                      </div>
                      <div>
                        <label htmlFor="pedido-tel" className="mb-2 block text-sm text-gray-400">
                          Seu WhatsApp
                        </label>
                        <input
                          id="pedido-tel"
                          value={telCliente}
                          onChange={(e) => setTelCliente(e.target.value)}
                          required
                          inputMode="tel"
                          placeholder="DDD + número"
                          className="w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none focus:border-[#C9A84C]"
                        />
                      </div>
                    </div>

                    {erroPedido && (
                      <p className="mt-4 flex items-start gap-2 text-sm text-red-400">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {erroPedido}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={fechando}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A84C] px-10 py-4 text-lg font-bold text-black transition-transform hover:scale-[1.02] disabled:opacity-60"
                    >
                      {fechando ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" /> Abrindo o pedido...
                        </>
                      ) : (
                        <>
                          Confirmar pedido <ArrowRight className="h-5 w-5" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* Confianca: numero real, agregado, sem dado de ninguem */}
        <div className="mt-12 rounded-2xl border border-gray-800 bg-[#060606] p-6 md:p-8">
          <div className="mb-5 inline-flex items-center gap-2 text-[#C9A84C]">
            <BadgeCheck className="h-5 w-5" />
            <h3 className="font-bold">Quem vai fazer o seu frete</h3>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            {[
              { n: conf?.fretistasVerificados, label: "fretistas verificados" },
              { n: conf?.fretesConcluidos, label: "fretes concluídos" },
              {
                n: conf?.notaMedia,
                label: conf?.totalAvaliacoes
                  ? `nota média (${conf.totalAvaliacoes} avaliações)`
                  : "nota média",
              },
            ].map((item, i) => (
              <div key={i} className="rounded-xl border border-gray-800 bg-[#0A0A0A] p-4 text-center">
                <p className="text-2xl font-extrabold text-white">
                  {item.n === null || item.n === undefined ? "—" : item.n}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">{item.label}</p>
              </div>
            ))}
          </div>

          <p className="mb-3 text-sm text-gray-400">
            Nenhum fretista entra sem passar por conferência de:
          </p>
          <ul className="grid gap-2 text-sm text-gray-300 sm:grid-cols-2">
            {(conf?.verificacoes ?? [
              "Documento com foto",
              "Selfie com o documento",
              "Placa do veículo",
              "Foto do veículo",
            ]).map((v) => (
              <li key={v} className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#C9A84C]" />
                {v}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-gray-500">
            Quando um fretista aceitar o seu frete, você recebe o nome dele, o veículo e a placa
            antes de ele sair. Os documentos do cadastro ficam guardados com a gente e não são
            publicados.
          </p>
        </div>
      </div>
    </section>
  );
}
