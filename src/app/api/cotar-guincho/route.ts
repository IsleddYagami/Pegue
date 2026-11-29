import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { geocodeAddress } from "@/lib/bot-utils";
import { MENSAGEM_RECUSA } from "@/lib/cotacao";
import { centrosDaDivisa } from "@/lib/cidade-de-divisa";
import {
  areaIndisponivelGuincho,
  decidirGuincho,
  normalizarPedidoGuincho,
} from "@/lib/guincho-cotacao";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Cotacao de GUINCHO pro site. Mesmo motor que o WhatsApp ja' usa: a tabela
// vem de lib/guincho, que o bot tambem importa. O numero da tela e' o numero
// do WhatsApp — se um mudar, muda o outro junto.
//
// A rota faz so' I/O: rate limit, chave liga/desliga, geocode, resposta. A
// regra de "pode cotar ou nao" mora em lib/guincho-cotacao, que tem teste.

/** O guincho pode estar desligado no controle — igual no bot. */
async function guinchoDesligado(): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/lib/supabase-admin");
    const { data } = await supabaseAdmin
      .from("configuracoes")
      .select("valor")
      .eq("chave", "sistema_guincho")
      .maybeSingle();
    return data?.valor === "desabilitado";
  } catch {
    // Nao conseguiu ler a chave: NAO bloqueia o orcamento por causa disso.
    // O bot tambem segue quando a leitura falha.
    return false;
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit({ chave: `cotar_guincho:${ip}`, max: 20 });
  if (!rl.permitido) {
    return NextResponse.json(
      {
        ok: false,
        motivo: "muitas_tentativas",
        mensagem: "Muitas cotações seguidas. Aguarde 1 minuto.",
      },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, motivo: "json_invalido" }, { status: 400 });
  }

  const pedido = normalizarPedidoGuincho(body);
  if (!pedido) {
    return NextResponse.json(
      { ok: false, motivo: "faltou_endereco", mensagem: MENSAGEM_RECUSA.faltou_endereco },
      { status: 400 },
    );
  }

  if (await guinchoDesligado()) {
    return NextResponse.json({
      ok: false,
      motivo: "guincho_desligado",
      precisaHumano: true,
      mensagem:
        "O guincho está temporariamente fora do ar aqui no site. Chama a gente no WhatsApp que a gente resolve na hora.",
    });
  }

  // Area nao atendida se recusa antes de gastar chamada de geocode.
  if (areaIndisponivelGuincho(pedido)) {
    return NextResponse.json({
      ok: false,
      motivo: "area_indisponivel",
      precisaHumano: true,
      mensagem: MENSAGEM_RECUSA.area_indisponivel,
    });
  }

  const [geoOrigem, geoDestino] = await Promise.all([
    geocodeAddress(pedido.origem),
    geocodeAddress(pedido.destino),
  ]);

  let r = decidirGuincho(pedido, geoOrigem, geoDestino);

  // Bairro de divisa: so' quando recusou por cidade, busca o centro da cidade
  // escolhida e decide de novo. Um geocode a mais, so' no caso raro.
  if (!r.ok && r.motivo === "cidade_nao_confere") {
    const centros = await centrosDaDivisa(
      pedido.cidadeOrigem,
      pedido.cidadeDestino,
      geoOrigem,
      geoDestino,
    );
    r = decidirGuincho(pedido, geoOrigem, geoDestino, centros);
  }

  if (!r.ok) {
    return NextResponse.json({ ...r, mensagem: MENSAGEM_RECUSA[r.motivo] });
  }

  return NextResponse.json(r);
}
