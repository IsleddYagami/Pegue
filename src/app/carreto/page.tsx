import { Metadata } from "next";
import Link from "next/link";
import { WHATSAPP_LINK } from "@/lib/constants";
import { VEICULOS } from "@/lib/veiculos";
import { PISO_FRETE, PISO_MUDANCA, TEXTO_AJUDANTE, aPartirDe } from "@/lib/precos-anunciados";
import { Phone, Clock, MapPin, Shield, Truck, Zap, Package, Home, Building2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Carreto Osasco | Frete e Mudanca Zona Oeste SP",
  description: `Carreto e mudanca em Osasco e Zona Oeste de SP. Pequenos fretes, mudanca completa, transporte de moveis. Orcamento pelo WhatsApp em minutos. A partir de R$ ${PISO_FRETE}.`,
  keywords: "carreto osasco, frete osasco, mudanca osasco, carreto zona oeste, carreto barato osasco, pequenos fretes osasco, mudanca residencial osasco, carreto perto de mim, frete barato osasco",
  // Sem canonical proprio a pagina herdava o "/" do layout e dizia ao Google
  // que ela e' copia da home — a landing inteira era descartada.
  alternates: { canonical: "/carreto" },
  openGraph: {
    title: "Carreto e Mudanca Osasco | Pegue",
    description: "Carreto e frete em Osasco e Zona Oeste. Orcamento instantaneo pelo WhatsApp.",
    type: "website",
  },
};

const SERVICOS = [
  { icon: Package, titulo: "Pequenos Fretes", desc: "Sofa, geladeira, maquina de lavar, caixas. Transporte rapido e seguro.", preco: aPartirDe(PISO_FRETE) },
  { icon: Home, titulo: "Mudanca Residencial", desc: "Mudanca completa de casa ou apartamento. Desmontagem e montagem.", preco: aPartirDe(PISO_MUDANCA) },
  { icon: Building2, titulo: "Mudanca Comercial", desc: "Escritorio, loja, consultorio. Transportamos com cuidado e agilidade.", preco: "Sob consulta" },
  { icon: Truck, titulo: "Carreto de Moveis", desc: "Comprou movel novo? A gente busca na loja e entrega na sua casa.", preco: aPartirDe(PISO_FRETE) },
];

const ITENS_POPULARES = [
  "Geladeira", "Sofa", "Maquina de lavar", "Cama casal", "Guarda-roupa",
  "Mesa", "TV", "Colchao", "Fogao", "Ar condicionado", "Bicicleta",
  "Caixas de mudanca", "Estante", "Poltrona", "Micro-ondas",
];

const DIFERENCIAIS = [
  { icon: Zap, titulo: "Orcamento em 2 min", desc: "Voce diz o que vai e recebe o preco na hora" },
  { icon: Shield, titulo: "Fretista Verificado", desc: "Todos os motoristas passam por cadastro e avaliacao" },
  { icon: Clock, titulo: "Voce escolhe o horario", desc: "Agende pra manha, tarde ou horario especifico" },
  { icon: MapPin, titulo: "Rastreio em tempo real", desc: "Acompanhe seu frete no mapa pelo celular" },
];

const REGIOES = [
  "Osasco", "Barueri", "Carapicuiba", "Cotia", "Itapevi", "Jandira",
  "Santana de Parnaiba", "Alphaville", "Taboao da Serra", "Embu das Artes",
  "Zona Oeste SP", "Butanta", "Pinheiros", "Lapa", "Perdizes", "Vila Leopoldina",
];

// 15/Nov/2026, ordem do Fabio: a FOTO nao faz o preco. Em 4 lugares esta
// pagina vendia "manda foto e recebe o orcamento" — a cotacao sai do que a
// pessoa diz que vai levar. A foto continua existindo, mas e' OPCIONAL e serve
// so' como arquivo consultivo pro fretista saber o que vai pegar.
//
// A tabela sai da frota de verdade (lib/veiculos.ts), nao de numero escrito a
// mao. Antes de 15/Nov/2026 esta pagina prometia MAIS do que o cotador aceita
// (utilitario "ate 800kg" quando o motor para em 650, caminhao "ate 6.000kg,
// 3/4 ou Toco" quando o maior veiculo e' um Iveco Daily de 2.500kg) — cliente
// lia aqui e o cotador jogava a carga pro veiculo de cima.
const PRECOS = VEICULOS.map((v) => ({
  veiculo: v.nome,
  desc: v.cabe.split(" — ")[0],
  preco: `A partir de R$ ${v.precoMinimo}`,
  capacidade: `Ate ${v.limite.pesoKg.toLocaleString("pt-BR")}kg e ${v.limite.volumeM3.toLocaleString("pt-BR")}m³`,
}));

export default function CarretoPage() {
  return (
    <div className="min-h-screen bg-[#000] text-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[#C9A84C]/10 px-4 py-16 text-center md:py-24">
        <div className="absolute inset-0 bg-gradient-to-b from-[#C9A84C]/5 to-transparent" />
        <div className="relative mx-auto max-w-4xl">
          <div className="mb-4 inline-block rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/10 px-4 py-1 text-sm text-[#C9A84C]">
            Orcamento em 2 minutos pelo WhatsApp
          </div>
          <h1 className="mb-6 text-4xl font-extrabold md:text-6xl">
            Carreto e <span className="text-[#C9A84C]">Mudanca</span> em Osasco
          </h1>
          <p className="mb-4 text-lg text-gray-400 md:text-xl">
            Precisa transportar moveis? Vai mudar de casa? Diz o que vai pelo WhatsApp e recebe o orcamento na hora.
          </p>
          <p className="mb-8 text-2xl font-bold text-[#C9A84C]">{aPartirDe(PISO_FRETE)}</p>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href={WHATSAPP_LINK}
              target="_blank"
              className="flex items-center gap-2 rounded-full bg-[#C9A84C] px-8 py-4 text-lg font-bold text-black transition-transform hover:scale-105"
            >
              <Phone className="h-5 w-5" />
              Pedir Orcamento Gratis
            </Link>
            <p className="text-sm text-gray-500">Sem compromisso. Resposta imediata.</p>
          </div>
        </div>
      </section>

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
          <div className="grid gap-4 md:grid-cols-2">
            {SERVICOS.map((s) => (
              <div key={s.titulo} className="rounded-xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-6 transition-transform hover:scale-[1.02]">
                <s.icon className="mb-3 h-8 w-8 text-[#C9A84C]" />
                <h3 className="mb-1 text-lg font-bold">{s.titulo}</h3>
                <p className="mb-3 text-sm text-gray-400">{s.desc}</p>
                <p className="text-sm font-bold text-[#C9A84C]">{s.preco}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tabela de precos */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-center text-3xl font-extrabold">
            Tabela de <span className="text-[#C9A84C]">Precos</span>
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {PRECOS.map((p) => (
              <div key={p.veiculo} className="rounded-xl border border-[#C9A84C]/20 bg-[#0A0A0A] p-6 text-center">
                <Truck className="mx-auto mb-3 h-10 w-10 text-[#C9A84C]" />
                <h3 className="text-lg font-bold">{p.veiculo}</h3>
                <p className="text-xs text-gray-500">{p.desc}</p>
                <p className="my-3 text-2xl font-extrabold text-[#C9A84C]">{p.preco}</p>
                <p className="text-xs text-gray-400">{p.capacidade}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-gray-500">
            Preco de partida, pra trajeto curto. A partir dai sobe com a distancia. {TEXTO_AJUDANTE}
          </p>
        </div>
      </section>

      {/* O que transportamos */}
      <section className="border-b border-[#C9A84C]/10 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-6 text-center text-3xl font-extrabold">
            O que <span className="text-[#C9A84C]">Transportamos</span>
          </h2>
          <div className="flex flex-wrap justify-center gap-2">
            {ITENS_POPULARES.map((item) => (
              <span key={item} className="rounded-full border border-[#C9A84C]/20 bg-[#0A0A0A] px-4 py-2 text-sm">
                {item}
              </span>
            ))}
            <span className="rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 px-4 py-2 text-sm text-[#C9A84C]">
              E muito mais...
            </span>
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
              { num: "1", titulo: "Diz o que vai", desc: "Abre o WhatsApp e conta o que precisa transportar. Foto e' opcional: serve pro fretista ver o que vai pegar, nao pra fazer o preco." },
              { num: "2", titulo: "Recebe o orcamento", desc: "Em menos de 2 minutos voce tem o preco. Sem surpresas, sem taxa escondida." },
              { num: "3", titulo: "Fretista a caminho", desc: "Confirma, paga pelo app e acompanha seu frete em tempo real no mapa." },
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
          <p className="mb-8 text-center text-gray-400">Carreto e mudanca em toda Zona Oeste e Grande SP</p>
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
            Precisa de <span className="text-[#C9A84C]">Carreto</span>?
          </h2>
          <p className="mb-8 text-gray-400">
            Diz o que vai pelo WhatsApp e recebe o orcamento na hora. Sem compromisso.
          </p>
          <Link
            href={WHATSAPP_LINK}
            target="_blank"
            className="inline-flex items-center gap-2 rounded-full bg-[#C9A84C] px-10 py-4 text-lg font-bold text-black transition-transform hover:scale-105"
          >
            <Phone className="h-5 w-5" />
            Pedir Orcamento Gratis
          </Link>
          <p className="mt-4 text-xs text-gray-600">A partir de R$ {PISO_FRETE} | Osasco e Zona Oeste SP</p>
        </div>
      </section>
    </div>
  );
}
