// O TEXTO QUE VAI PRO MAPA — montado num lugar so'.
//
// Por que existe: o passo 1 e o passo 2 do cotador aceitam BAIRRO ou ENDERECO
// COM NUMERO (opcao, ordem do Fabio de 21/Nov/2026). Quem monta a frase que o
// geocoder recebe decide o preco — se isso ficar solto dentro da tela, nao da'
// pra travar com teste, e foi exatamente de uma frase montada errada que nasceu
// o defeito do "Centro" caindo em Diadema.
//
// REGRA, na ordem:
//   1. sem cidade escolhida nao existe endereco — a tela nao deixa avancar;
//   2. tem rua escrita? vai a rua (mais preciso que o bairro);
//   3. senao, vai o bairro;
//   4. senao, vai a cidade sozinha — nunca um bairro inventado.
// A CIDADE entra sempre, porque o servidor (lib/cotacao) exige que o mapa
// confirme a MESMA cidade que a pessoa escolheu; sem ela, nao sai preco.

export interface LocalEscolhido {
  bairro: string;
  cidade: string;
  /** Rua e numero, quando a pessoa escolheu o modo endereco. */
  endereco?: string;
}

/** A frase que vai pro geocoder. Vazia = a tela ainda nao tem local. */
export function enderecoParaCotar(l: LocalEscolhido): string {
  if (!l.cidade.trim()) return "";
  const cidade = l.cidade.trim();
  const rua = (l.endereco ?? "").trim();
  if (rua) return `${rua}, ${cidade}, SP`;
  const bairro = l.bairro.trim();
  return bairro ? `${bairro}, ${cidade}, SP` : `${cidade}, SP`;
}
