"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, MessageCircle } from "lucide-react";
import { fetchComTimeout } from "@/lib/fetch-utils";
import { SeletorLocal, type Local } from "@/components/seletor-local";
import { enderecoParaCotar } from "@/lib/endereco-local";
import { textoDoOrcamento } from "@/lib/texto-orcamento";
import { GUINCHO_VEICULOS, KM_INCLUSOS, type GuinchoChave } from "@/lib/guincho";

// ORCAMENTO DE GUINCHO NA TELA.
//
// Por que existe: a /guincho era so' um botao de WhatsApp enquanto o frete ja'
// dava preco na tela. LEI DA CASA — paridade frete <-> guincho: melhoria em um
// replica no outro. Ordem dele, 21/Nov/2026, ao ver o cotador de frete pronto:
// "Leva pro guincho".
//
// O preco NAO e' novo nem inventado: e' a mesma tabela que o bot do WhatsApp
// ja' cobra (lib/guincho, importada pelos dois). E quem decide se pode cotar
// e' lib/guincho-cotacao, com as MESMAS travas do frete — inclusive o mapa
// tendo que confirmar a cidade que a pessoa escolheu. Nao confirmou, nao sai
// preco: vai pro humano.
//
// E ninguem fica parado: recusa e erro de rede saem no WhatsApp com tudo o que
// ela ja' respondeu escrito na mensagem.

const WHATSAPP = "5511970363713";

const PASSOS = ["Onde está", "Pra onde vai", "Veículo", "Quando"] as const;

type Quando = "agora" | "agendado";

type Resposta =
  | {
      ok: true;
      km: number;
      veiculo: GuinchoChave;
      quando: Quando;
      preco: { base: number; taxa: number; total: number; taxaNome: string; km: number };
      cidadeOrigem: string | null;
      cidadeDestino: string | null;
    }
  | { ok: false; motivo: string; mensagem?: string; precisaHumano?: boolean };

function reais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 });
}

export function CotadorGuincho() {
  const [passo, setPasso] = useState(0);
  const [onde, setOnde] = useState<Local>({ bairro: "", cidade: "", endereco: "" });
  const [destino, setDestino] = useState<Local>({ bairro: "", cidade: "", endereco: "" });
  const [veiculo, setVeiculo] = useState<GuinchoChave | null>(null);
  const [quando, setQuando] = useState<Quando | null>(null);

  const [carregando, setCarregando] = useState(false);
  const [resp, setResp] = useState<Resposta | null>(null);
  const [erroRede, setErroRede] = useState<string | null>(null);

  const origemTexto = enderecoParaCotar(onde);
  const destinoTexto = enderecoParaCotar(destino);

  const cartao = useRef<HTMLDivElement | null>(null);
  const primeiro = useRef(true);
  useEffect(() => {
    if (primeiro.current) {
      primeiro.current = false;
      return;
    }
    cartao.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [passo]);

  const podeAvancar = [!!origemTexto, !!destinoTexto, !!veiculo, !!quando][passo];

  const nomeVeiculo = GUINCHO_VEICULOS.find((v) => v.chave === veiculo)?.nome ?? null;

  function mensagem(intencao?: string): string {
    return textoDoOrcamento({
      intencao,
      origem: origemTexto,
      destino: destinoTexto,
      km: resp?.ok === true ? resp.km : null,
      servico: quando === "agora" ? "Guincho imediato" : quando ? "Guincho agendado" : "Guincho",
      veiculo: nomeVeiculo,
      valor: resp?.ok === true ? reais(resp.preco.total) : null,
    });
  }

  const linkWhats = (texto: string) =>
    `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;

  async function cotar() {
    setCarregando(true);
    setResp(null);
    setErroRede(null);
    try {
      const r = await fetchComTimeout(
        "/api/cotar-guincho",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origem: origemTexto,
            destino: destinoTexto,
            cidadeOrigem: onde.cidade || null,
            cidadeDestino: destino.cidade || null,
            veiculo,
            quando,
          }),
        },
        25000,
      );
      const d = await r.json();
      setResp(d);
    } catch {
      setErroRede("Deu problema na conexão. Tenta de novo ou chama a gente no WhatsApp.");
    } finally {
      setCarregando(false);
    }
  }

  function recomecar() {
    setResp(null);
    setErroRede(null);
    setPasso(0);
  }

  return (
    <section id="cotar-guincho" className="scroll-mt-20 border-t border-[#C9A84C]/10 bg-black py-16 md:py-24">
      <div className="mx-auto max-w-3xl px-4">
        <h2 className="mb-3 text-center text-3xl font-extrabold text-white md:text-4xl">
          Preço do guincho <span className="text-[#C9A84C]">nesta tela</span>
        </h2>
        <p className="mb-10 text-center text-sm text-gray-400">
          Quatro toques. Onde está, pra onde vai, qual veículo e quando. Sem cadastro.
        </p>

        {!resp && !carregando && (
          <div ref={cartao} className="rounded-2xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-5 md:p-7">
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold tracking-wide text-gray-500">
                <span>
                  {passo + 1} DE {PASSOS.length} · {PASSOS[passo].toUpperCase()}
                </span>
                {passo > 0 && (
                  <button
                    type="button"
                    onClick={() => setPasso((p) => p - 1)}
                    className="inline-flex items-center gap-1 text-gray-400 hover:text-white"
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

            {passo === 0 && (
              <SeletorLocal
                valor={onde}
                onMudar={setOnde}
                rotulo="Em que bairro está o veículo"
                rotuloEndereco="Em que endereço está o veículo"
                exemplo="Ex: Centro, Presidente Altino, Butantã"
              />
            )}

            {passo === 1 && (
              <SeletorLocal
                valor={destino}
                onMudar={setDestino}
                rotulo="Pra que bairro vai"
                rotuloEndereco="Pra que endereço vai"
                exemplo="Ex: oficina, casa, concessionária"
              />
            )}

            {passo === 2 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">Qual é o veículo que vai subir no guincho?</p>
                <div className="grid gap-3">
                  {GUINCHO_VEICULOS.map((v) => (
                    <button
                      key={v.chave}
                      type="button"
                      onClick={() => setVeiculo(v.chave)}
                      aria-label={`Escolher ${v.nome}`}
                      aria-pressed={veiculo === v.chave}
                      className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition-colors ${
                        veiculo === v.chave
                          ? "border-[#C9A84C] bg-[#C9A84C]/10"
                          : "border-gray-800 bg-[#0A0A0A] hover:border-gray-600"
                      }`}
                    >
                      <span className="text-3xl leading-none" aria-hidden="true">
                        {v.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-white">{v.nome}</span>
                        <span className="block text-xs text-gray-500">{v.exemplos}</span>
                      </span>
                      <span className="shrink-0 text-sm font-bold text-[#C9A84C]">
                        a partir de {reais(v.base)}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-xs text-gray-600">
                  O valor de partida já inclui os primeiros {KM_INCLUSOS} km. Daí pra frente sobe
                  com a distância.
                </p>
              </div>
            )}

            {passo === 3 && (
              <div>
                <p className="mb-4 text-sm text-gray-400">Precisa agora ou dá pra agendar?</p>
                <div className="grid gap-3">
                  {(
                    [
                      ["agora", "🚨", "Agora", "saída imediata — tem taxa de noite, fim de semana e feriado"],
                      ["agendado", "📅", "Agendado", "você escolhe o dia e a hora no WhatsApp, sem taxa"],
                    ] as const
                  ).map(([chave, emoji, titulo, desc]) => (
                    <button
                      key={chave}
                      type="button"
                      onClick={() => setQuando(chave)}
                      aria-pressed={quando === chave}
                      className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition-colors ${
                        quando === chave
                          ? "border-[#C9A84C] bg-[#C9A84C]/10"
                          : "border-gray-800 bg-[#0A0A0A] hover:border-gray-600"
                      }`}
                    >
                      <span className="text-2xl leading-none" aria-hidden="true">
                        {emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold text-white">{titulo}</span>
                        <span className="block text-xs text-gray-500">{desc}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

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

        {/* Erro de rede nao pode ser beco sem saida. */}
        {erroRede && (
          <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <p className="text-sm text-gray-300">{erroRede}</p>
            </div>
            <a
              href={linkWhats(mensagem("Oi! O site travou na hora de calcular o guincho. Pode me passar o preço?"))}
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
                <p className="font-semibold text-white">
                  {resp.motivo === "guincho_desligado"
                    ? "O guincho no site está fora do ar agora"
                    : resp.motivo === "area_indisponivel"
                      ? "Essa região a gente combina antes"
                      : resp.motivo === "mesma_origem_e_destino"
                        ? "A coleta e a entrega estão no mesmo lugar"
                        : resp.motivo === "origem_fora_do_estado" ||
                            resp.motivo === "destino_fora_do_estado"
                          ? "Fora de São Paulo a gente combina antes"
                          : "Preciso confirmar o endereço antes de dar preço"}
                </p>
                <p className="mt-1 text-sm text-gray-400">
                  {resp.mensagem || "Confere o bairro e a cidade e tenta de novo."}
                </p>
                <p className="mt-3 text-xs text-gray-500">
                  A gente não chuta preço de guincho. Se o mapa não confirma o lugar, quem fala
                  com você é uma pessoa.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <a
                    href={linkWhats(
                      mensagem("Oi! O site não conseguiu calcular meu guincho. Pode me passar o preço?"),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-6 py-3 text-sm font-bold text-black"
                  >
                    <MessageCircle className="h-4 w-4" /> Pedir o preço no WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={recomecar}
                    className="rounded-full border border-gray-600 px-6 py-3 text-sm font-bold text-gray-300"
                  >
                    Corrigir aqui
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {resp && resp.ok === true && (
          <div className="rounded-2xl border border-[#C9A84C]/30 bg-[#0A0A0A] p-6 md:p-8">
            <p className="text-xs font-semibold tracking-wide text-gray-500">
              DISTÂNCIA: {resp.km} KM
            </p>
            <p className="mt-1 text-sm text-gray-400">
              {resp.cidadeOrigem ?? "—"} para {resp.cidadeDestino ?? "—"}
            </p>

            <p className="mt-5 text-4xl font-extrabold text-white md:text-5xl">
              {reais(resp.preco.total)}
            </p>
            <p className="mt-1 text-sm text-gray-400">
              {nomeVeiculo} · {resp.quando === "agora" ? "saída imediata" : "agendado"}
            </p>

            {resp.preco.taxa > 0 && (
              <p className="mt-3 text-xs text-gray-500">
                Inclui {reais(resp.preco.base)} de guincho + {reais(resp.preco.taxa)} de taxa{" "}
                {resp.preco.taxaNome}.
              </p>
            )}

            <div className="mt-7 rounded-2xl border border-[#C9A84C]/50 bg-black p-6">
              <p className="text-base font-bold text-white">Quero o guincho</p>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                Abre nosso WhatsApp com tudo já escrito — onde está o veículo, pra onde vai, qual
                é o veículo e o valor. Você só confirma; não precisa responder nada duas vezes.
              </p>
              <a
                href={linkWhats(
                  mensagem(
                    resp.quando === "agora"
                      ? "Oi! Preciso de guincho agora. Cotei no site:"
                      : "Oi! Quero agendar um guincho e confirmar o horário. Cotei no site:",
                  ),
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#C9A84C] px-8 py-4 text-base font-bold text-black transition-transform hover:scale-[1.01]"
              >
                <MessageCircle className="h-5 w-5" /> Chamar no WhatsApp
              </a>
            </div>

            <button
              type="button"
              onClick={recomecar}
              className="mt-5 text-xs text-gray-400 underline hover:text-white"
            >
              mudar alguma coisa
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
