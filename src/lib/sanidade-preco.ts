// Validacoes de sanidade de preco antes do cliente ver o valor.
// Duas camadas:
// 1. Limites absolutos por veiculo (hardcoded) - pega erros absurdos
// 2. Validacao cruzada com historico recente - pega anomalias sutis
//
// Se preco for anomalo: cotacao fica em "revisao_admin", bot avisa cliente
// que equipe vai responder em instantes, e notifica admin pra aprovar.

import { supabaseAdmin as supabase } from "@/lib/supabase-admin";
import { validarLimiteAbsoluto, type ResultadoSanidade } from "./limites-preco";

// === CAMADA 1: piso e teto por veiculo ===
// Mora em lib/limites-preco.ts (puro, sem banco) e e' reexportado aqui pra
// quem ja' chamava por este arquivo nao precisar mudar.
export {
  LIMITES_PRECO,
  validarLimiteAbsoluto,
  type ResultadoSanidade,
} from "./limites-preco";

// === CAMADA 2: Validacao cruzada com historico recente ===
// Compara cotacao atual com media de cotacoes similares dos ultimos 30 dias.
// Se variacao for grande (40%+), sinaliza.
export async function validarComHistorico(
  precoAtual: number,
  cenario: {
    veiculo: string;
    km: number;
    qtdItens: number;
    temAjudante: boolean;
  }
): Promise<ResultadoSanidade> {
  try {
    // Busca cotacoes similares dos ultimos 30 dias (janela ampla pra ter volume)
    const kmMin = Math.max(1, cenario.km - 5);
    const kmMax = cenario.km + 5;
    const trintaDiasAtras = new Date();
    trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);

    const { data } = await supabase
      .from("corridas")
      .select("valor_estimado, valor_final")
      .eq("tipo_veiculo", cenario.veiculo)
      .gte("distancia_km", kmMin)
      .lte("distancia_km", kmMax)
      .gte("criado_em", trintaDiasAtras.toISOString())
      .in("status", ["aceita", "paga", "concluida"]); // so corridas que rodaram, nao pendentes

    if (!data || data.length < 3) {
      // Menos de 3 cotacoes historicas similares - sem dados suficientes, deixa passar
      return { ok: true, preco: precoAtual };
    }

    // Calcula media das cotacoes (prefere valor_final, cai pra valor_estimado)
    const precos = data
      .map(c => c.valor_final || c.valor_estimado)
      .filter(v => v && v > 0);
    if (precos.length < 3) {
      return { ok: true, preco: precoAtual };
    }

    const mediaHistorica = precos.reduce((a, b) => a + b, 0) / precos.length;
    const variacao = ((precoAtual - mediaHistorica) / mediaHistorica) * 100;

    // Se variacao maior que 40% (pra mais OU pra menos), e anomalia
    if (Math.abs(variacao) > 40) {
      return {
        ok: false,
        precoOriginal: precoAtual,
        motivo: `Preco R$ ${precoAtual} ${variacao > 0 ? "acima" : "abaixo"} da media historica (R$ ${Math.round(mediaHistorica)}, baseado em ${precos.length} corridas). Variacao ${Math.round(variacao)}%`,
        tipo: "anomalia_historica",
      };
    }

    return { ok: true, preco: precoAtual };
  } catch (e: any) {
    // Em caso de erro na consulta, deixa passar (melhor ter cotacao que travar)
    console.error("Erro validacao historica:", e?.message);
    return { ok: true, preco: precoAtual };
  }
}

// Funcao principal: aplica as 2 camadas em sequencia
export async function validarPrecoFinal(
  preco: number,
  cenario: {
    veiculo: string;
    km: number;
    qtdItens: number;
    temAjudante: boolean;
    /**
     * Multiplicador do servico (1 no frete, 1,3 no descarte, 1,8 no entulho).
     * Sobe o piso e o teto junto com o preco — se nao, a trava chamaria de
     * absurdo o valor que a propria regra do Fabio mandou cobrar.
     */
    fatorDoServico?: number;
  }
): Promise<ResultadoSanidade> {
  const fator = cenario.fatorDoServico ?? 1;

  // Camada 1: limite absoluto
  const c1 = validarLimiteAbsoluto(preco, cenario.veiculo, fator);
  if (!c1.ok) return c1; // se abaixo do min, ja aplicou correcao. Se acima do max, bloqueia

  // Camada 2: historico — SO' PRA FRETE.
  // A media historica sai da tabela corridas, que nao separa servico: um
  // entulho legitimo custa quase o dobro de um frete do mesmo km, entao
  // comparar com frete reprovaria TODOS os entulhos. Enquanto nao houver
  // historico proprio de entulho e descarte, a camada 2 nao opina neles.
  if (fator !== 1) return { ok: true, preco: c1.preco, motivo: c1.motivo };

  const c2 = await validarComHistorico(c1.preco, cenario);
  if (!c2.ok) return c2;

  return { ok: true, preco: c1.preco, motivo: c1.motivo };
}
