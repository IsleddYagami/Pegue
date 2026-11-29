import { Metadata } from "next";
import Link from "next/link";
import { WHATSAPP_LINK } from "@/lib/constants";
import { Phone, Clock, MapPin, Shield, Truck, Zap } from "lucide-react";
import { CotadorGuincho } from "@/components/cotador-guincho";
import { GUINCHO_VEICULOS, KM_INCLUSOS } from "@/lib/guincho";

export const metadata: Metadata = {
  title: "Guincho 24 Horas Osasco | Guincho Rapido Zona Oeste SP",
  description: "Guincho 24 horas em Osasco e Zona Oeste de SP. Preco na tela em 4 toques, sem cadastro, e fechamento pelo WhatsApp. Pneu furado, pane mecanica, acidente, guincho de moto.",
  keywords: "guincho 24 horas osasco, guincho osasco, guincho zona oeste, guincho rapido sp, guincho perto de mim, reboque osasco, auto socorro osasco, guincho moto osasco",
  // Mesmo defeito do /carreto: canonical herdado apontava pra home.
  alternates: { canonical: "/guincho" },
  openGraph: {
    title: "Guincho 24 Horas Osasco | Pegue",
    description: "Guincho rapido em Osasco e Zona Oeste. Preco na tela, sem cadastro.",
    type: "website",
  },
};

// O PRECO DO GUINCHO NAO MUDA PELO MOTIVO — muda pelo VEICULO e pela
// distancia. Esta pagina anunciava "pneu furado a partir de R$ 180" e "moto a
// partir de R$ 180" enquanto o motor cobra por veiculo (moto 150, hatch 200,
// SUV 280, van 350). Ou seja: numero que ninguem cobra, e em alguns casos
// MENOR do que o real. Mesmo defeito que a /carreto tinha. Agora o motivo fica
// (serve pra pessoa se achar) e o preco sai da tabela de verdade, logo abaixo.
const SERVICOS = [
  { titulo: "Pneu Furado", desc: "Sem estepe? A gente leva seu veiculo pro borracheiro mais proximo." },
  { titulo: "Bateria Descarregada", desc: "Carro nao liga? Guincho rapido ate a eletrica ou sua casa." },
  { titulo: "Pane Mecanica", desc: "Motor parou? Levamos seu veiculo pra oficina com seguranca." },
  { titulo: "Acidente", desc: "Bateu? Nao se preocupe. Guincho plataforma pra retirada segura." },
  { titulo: "Guincho p/ Oficina", desc: "Precisa levar o carro pra manutencao? A gente busca e leva." },
  { titulo: "Guincho de Moto", desc: "Moto quebrou? Guincho especializado pra motos de qualquer porte." },
];

const DIFERENCIAIS = [
  { icon: Clock, titulo: "24 Horas", desc: "Atendimento a qualquer hora, dia ou noite" },
  { icon: Zap, titulo: "Resposta Imediata", desc: "Orcamento em minutos pelo WhatsApp" },
  { icon: MapPin, titulo: "Osasco e Regiao", desc: "Cobrimos toda Zona Oeste e Grande SP" },
  { icon: Shield, titulo: "Seguro", desc: "Motoristas verificados e veiculos rastreados" },
];

const REGIOES = [
  "Osasco", "Barueri", "Carapicuiba", "Cotia", "Itapevi", "Jandira",
  "Santana de Parnaiba", "Alphaville", "Taboao da Serra", "Embu das Artes",
  "Zona Oeste SP", "Butanta", "Pinheiros", "Lapa", "Perdizes",
];

export default function GuinchoPage() {
  return (
    <div className="min-h-screen bg-[#000] text-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#C9A84C]/10 px-4 py-16 text-center md:py-24">
        <div className="absolute inset-0 bg-gradient-to-b from-[#C9A84C]/5 to-transparent" />
        <div className="relative mx-auto max-w-4xl">
          <div className="mb-4 inline-block rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/10 px-4 py-1 text-sm text-[#C9A84C]">
            Atendimento 24 horas
          </div>
          <h1 className="mb-6 text-4xl font-extrabold md:text-6xl">
            Guincho <span className="text-[#C9A84C]">24 Horas</span> em Osasco
          </h1>
          <p className="mb-8 text-lg text-gray-400 md:text-xl">
            Seu carro parou? Pneu furou? Bateu? Calma. A Pegue resolve em minutos — e o preco
            voce ve aqui na tela, sem esperar ninguem responder.
          </p>
          {/* O caminho principal e' o orcamento na tela, igual ao frete. O
              WhatsApp fica do lado, pra quem prefere falar. */}
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="#cotar-guincho"
              className="flex items-center gap-2 rounded-full bg-[#C9A84C] px-8 py-4 text-lg font-bold text-black transition-transform hover:scale-105"
            >
              <Zap className="h-5 w-5" />
              Ver meu preco agora
            </Link>
            <Link
              href={WHATSAPP_LINK}
              target="_blank"
              className="flex items-center gap-2 rounded-full border border-[#C9A84C] px-8 py-4 text-lg font-bold text-[#C9A84C] transition-colors hover:bg-[#C9A84C]/10"
            >
              <Phone className="h-5 w-5" />
              Prefiro falar no WhatsApp
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-500">Preco na tela, sem cadastro · 24 horas</p>
        </div>
      </section>

      {/* ORCAMENTO NA TELA — paridade com o frete (ordem do Fabio, 21/Nov). */}
      <CotadorGuincho />

      {/* Diferenciais */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-12">
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-6 md:grid-cols-4">
          {DIFERENCIAIS.map((d) => (
            <div key={d.titulo} className="text-center">
              <d.icon className="mx-auto mb-2 h-8 w-8 text-[#C9A84C]" />
              <h3 className="font-bold">{d.titulo}</h3>
              <p className="text-xs text-gray-400">{d.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Servicos */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-3xl font-extrabold">
            Nossos <span className="text-[#C9A84C]">Servicos</span>
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SERVICOS.map((s) => (
              <div key={s.titulo} className="rounded-xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-6 transition-transform hover:scale-[1.02]">
                <Truck className="mb-3 h-8 w-8 text-[#C9A84C]" />
                <h3 className="mb-1 text-lg font-bold">{s.titulo}</h3>
                <p className="text-sm text-gray-400">{s.desc}</p>
              </div>
            ))}
          </div>

          {/* A tabela de verdade, tirada do mesmo lugar que o cotador usa. */}
          <div className="mt-8 rounded-2xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-6">
            <p className="text-sm font-bold text-white">
              O preco nao muda pelo motivo — muda pelo veiculo e pela distancia
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {GUINCHO_VEICULOS.map((v) => (
                <div
                  key={v.chave}
                  className="flex items-baseline justify-between gap-3 border-b border-gray-800 pb-2 last:border-b-0"
                >
                  <span className="text-sm text-gray-300">
                    <span aria-hidden="true">{v.emoji}</span> {v.nome}
                  </span>
                  <span className="text-sm font-bold text-[#C9A84C]">
                    a partir de R$ {v.base}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-gray-500">
              O valor de partida ja inclui os primeiros {KM_INCLUSOS} km. Dai pra frente sobe com
              a distancia. Guincho imediato de madrugada, fim de semana ou feriado tem taxa — o
              orcamento na tela ja mostra ela separada.
            </p>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-3xl font-extrabold">
            Como <span className="text-[#C9A84C]">Funciona</span>
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { num: "1", titulo: "Chama no WhatsApp", desc: "Clica no botao e diz que precisa de guincho. O bot te atende na hora." },
              { num: "2", titulo: "Envia sua localizacao", desc: "Compartilha o GPS ou digita o endereco. A gente acha voce." },
              { num: "3", titulo: "Guincho a caminho", desc: "Recebe o orcamento, confirma, e o guincho sai imediatamente." },
            ].map((p) => (
              <div key={p.num} className="text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#C9A84C] text-2xl font-extrabold text-black">
                  {p.num}
                </div>
                <h3 className="mb-2 text-lg font-bold">{p.titulo}</h3>
                <p className="text-sm text-gray-400">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Regioes */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-6 text-center text-3xl font-extrabold">
            Onde <span className="text-[#C9A84C]">Atendemos</span>
          </h2>
          <p className="mb-8 text-center text-gray-400">Guincho em toda Zona Oeste e Grande SP</p>
          <div className="flex flex-wrap justify-center gap-2">
            {REGIOES.map((r) => (
              <span key={r} className="rounded-full border border-[#C9A84C]/20 bg-[#0A0A0A] px-4 py-2 text-sm">
                {r}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Garantias — substitui depoimentos ficticios (paridade com a home).
          A Pegue tem 1 frete concluido e 0 avaliacoes: nome de cliente e
          estrela inventados sao propaganda enganosa, nao prova social. */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-3 text-center text-3xl font-extrabold">
            Por que a <span className="text-[#C9A84C]">Pegue</span>
          </h2>
          <p className="mb-10 text-center text-gray-400">
            Transparência e segurança são pré-requisitos, não diferencial.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { titulo: "Fretista verificado", desc: "Cadastro com CPF, CNH, selfie com o documento e foto do veículo. Sem intermediário anônimo." },
              { titulo: "Preço na hora", desc: "Você vê o valor antes de fechar. Nada de surpresa no dia da coleta." },
              { titulo: "Sem app, sem cadastro", desc: "Tudo pelo WhatsApp que você já tem. Sem baixar nada." },
            ].map((g) => (
              <div key={g.titulo} className="rounded-xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-5">
                <h3 className="mb-2 text-base font-bold text-white">{g.titulo}</h3>
                <p className="text-sm text-gray-400">{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="px-4 py-20 text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="mb-4 text-3xl font-extrabold">
            Precisa de <span className="text-[#C9A84C]">Guincho Agora</span>?
          </h2>
          <p className="mb-8 text-gray-400">
            Nao perca tempo. Faz o orcamento aqui em quatro toques — e fecha no WhatsApp com
            tudo ja escrito.
          </p>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="#cotar-guincho"
              className="inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-10 py-4 text-lg font-bold text-black transition-transform hover:scale-105"
            >
              <Zap className="h-5 w-5" />
              Ver meu preco agora
            </Link>
            <Link
              href={WHATSAPP_LINK}
              target="_blank"
              className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C] px-10 py-4 text-lg font-bold text-[#C9A84C] transition-colors hover:bg-[#C9A84C]/10"
            >
              <Phone className="h-5 w-5" />
              Chamar no WhatsApp
            </Link>
          </div>
          <p className="mt-4 text-xs text-gray-600">Atendimento 24h | Osasco e Zona Oeste SP</p>
        </div>
      </section>
    </div>
  );
}
