'use strict';

const API_IBGE = 'https://servicodados.ibge.gov.br/api/v1/localidades';
const MUNICIPIOS_IBGE = 'https://www.ibge.gov.br/explica/codigos-dos-municipios.php';
const REGIOES_IBGE = 'https://www.ibge.gov.br/apps/regioes_geograficas/';
const MARCADOR = 'RECORTE_PREDEFINIDO = None';
const UFS = {
  11: ['RO', 'Rondônia'], 12: ['AC', 'Acre'], 13: ['AM', 'Amazonas'], 14: ['RR', 'Roraima'],
  15: ['PA', 'Pará'], 16: ['AP', 'Amapá'], 17: ['TO', 'Tocantins'], 21: ['MA', 'Maranhão'],
  22: ['PI', 'Piauí'], 23: ['CE', 'Ceará'], 24: ['RN', 'Rio Grande do Norte'],
  25: ['PB', 'Paraíba'], 26: ['PE', 'Pernambuco'], 27: ['AL', 'Alagoas'], 28: ['SE', 'Sergipe'],
  29: ['BA', 'Bahia'], 31: ['MG', 'Minas Gerais'], 32: ['ES', 'Espírito Santo'],
  33: ['RJ', 'Rio de Janeiro'], 35: ['SP', 'São Paulo'], 41: ['PR', 'Paraná'],
  42: ['SC', 'Santa Catarina'], 43: ['RS', 'Rio Grande do Sul'], 50: ['MS', 'Mato Grosso do Sul'],
  51: ['MT', 'Mato Grosso'], 52: ['GO', 'Goiás'], 53: ['DF', 'Distrito Federal'],
};
const TAMANHO_CODIGOS = { imediatas: 6, intermediarias: 4, municipios: 7 };
const porId = id => document.getElementById(id);
const formulario = porId('formulario');
const recorte = porId('recorte');
const selecaoSubregioes = porId('subregioes');
const filtroSubregiao = porId('filtro-subregiao');
const codigos = porId('codigos');
const resultado = porId('resultado');
const codigoGerado = porId('codigo');
const estado = porId('estado-gerador');
const estadoIbge = porId('estado-ibge');
const catalogos = new Map();
let subregioes = [];
let selecionadas = new Set();
let consulta = 0;
let revisao = 0;
let modelo;

function preencherUfs() {
  const ordenadas = Object.entries(UFS).sort((a, b) => a[1][1].localeCompare(b[1][1], 'pt-BR'));
  for (const [id, [sigla, nome]] of ordenadas) {
    filtroSubregiao.add(new Option(`${nome} (${sigla})`, id));
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.name = 'uf';
    caixa.value = sigla;
    const rotulo = document.createElement('label');
    rotulo.append(caixa, `${nome} (${sigla})`);
    porId('lista-ufs').append(rotulo);
  }
}

function guiarCodigos(tipo) {
  const municipio = tipo === 'municipios';
  porId('rotulo-codigos').textContent = municipio ? 'Códigos dos municípios' : 'Códigos adicionais (opcional)';
  const exemplo = { imediatas: '230001, 230015', intermediarias: '2301, 2306', municipios: '2304400, 2303709' };
  porId('codigos-ajuda').textContent =
    `Use códigos de ${TAMANHO_CODIGOS[tipo]} dígitos separados por vírgulas ou espaços. Exemplo ${exemplo[tipo]}.`;
  porId('fonte-codigos').href = municipio ? MUNICIPIOS_IBGE : REGIOES_IBGE;
}

function atualizarSubregioes() {
  selecaoSubregioes.replaceChildren();
  const prefixo = filtroSubregiao.value;
  for (const { id, nome, uf } of subregioes) {
    if (prefixo && !id.startsWith(prefixo)) continue;
    const opcao = new Option(`${nome} (${uf}) · ${id}`, id);
    opcao.selected = selecionadas.has(id);
    selecaoSubregioes.add(opcao);
  }
  if (!selecaoSubregioes.options.length) {
    estadoIbge.textContent = 'Nenhuma região disponível para esta UF. Você pode informar os códigos.';
    return;
  }
  estadoIbge.textContent = `${selecionadas.size} região(ões) selecionada(s), incluindo as de outras UFs.`;
}

async function carregarSubregioes(tipo, requisicaoAtual) {
  selecaoSubregioes.disabled = true;
  filtroSubregiao.disabled = true;
  estadoIbge.textContent = 'Consultando as regiões no IBGE…';
  try {
    if (!catalogos.has(tipo)) {
      const resposta = await fetch(`${API_IBGE}/regioes-${tipo}?orderBy=nome`, {
        signal: AbortSignal.timeout(12000),
      });
      if (!resposta.ok) throw new Error(`IBGE retornou HTTP ${resposta.status}.`);
      const dados = await resposta.json();
      const formato = new RegExp(`^\\d{${TAMANHO_CODIGOS[tipo]}}$`);
      if (!Array.isArray(dados) || !dados.length) throw new Error('Lista de regiões inválida.');
      const catalogo = dados.map(({ id, nome }) => {
        const codigo = String(id);
        const uf = UFS[codigo.slice(0, 2)]?.[0];
        if (!formato.test(codigo) || !uf || typeof nome !== 'string') throw new Error('Região inválida.');
        return { id: codigo, nome, uf };
      }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      catalogos.set(tipo, catalogo);
    }
    if (requisicaoAtual !== consulta) return;
    subregioes = catalogos.get(tipo);
    selecaoSubregioes.disabled = false;
    filtroSubregiao.disabled = false;
    atualizarSubregioes();
  } catch {
    if (requisicaoAtual !== consulta) return;
    estadoIbge.textContent = 'A lista do IBGE está indisponível neste navegador. Informe os códigos abaixo.';
    porId('rotulo-codigos').textContent = 'Códigos das regiões';
  }
}

function configurarRecorte() {
  const tipo = recorte.value;
  const subregional = tipo === 'imediatas' || tipo === 'intermediarias';
  consulta += 1;
  codigos.value = '';
  selecionadas = new Set();
  subregioes = [];
  selecaoSubregioes.replaceChildren();
  filtroSubregiao.value = '';
  porId('regiao-campos').hidden = tipo !== 'regiao';
  porId('ufs-campos').hidden = tipo !== 'ufs';
  porId('subregiao-campos').hidden = !subregional;
  porId('codigos-campos').hidden = !(tipo in TAMANHO_CODIGOS);
  if (tipo in TAMANHO_CODIGOS) guiarCodigos(tipo);
  if (subregional) carregarSubregioes(tipo, consulta);
}

function parametros() {
  const tipo = recorte.value;
  const titulo = porId('titulo').value.trim();
  if (!titulo) throw new Error('Informe o título.');
  let valores = [];
  if (tipo === 'regiao') valores = [porId('regiao').value];
  if (tipo === 'ufs') valores = new FormData(formulario).getAll('uf');
  if (tipo in TAMANHO_CODIGOS) {
    const informados = codigos.value.split(/[\s,;]+/).filter(Boolean);
    const tamanho = TAMANHO_CODIGOS[tipo];
    if (informados.some(id => !new RegExp(`^\\d{${tamanho}}$`).test(id))) {
      throw new Error(`Informe somente códigos de ${tamanho} dígitos.`);
    }
    valores = [...new Set([...selecionadas, ...informados])].sort();
  }
  if (tipo !== 'nacional' && !valores.length) throw new Error('Selecione ou informe pelo menos um recorte.');
  return { tipo, valores, titulo };
}

async function gerar(evento) {
  evento.preventDefault();
  const revisaoSolicitada = revisao;
  const botao = formulario.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const configuracao = parametros();
    estado.textContent = 'Gerando o código…';
    if (!modelo) {
      const resposta = await fetch('./criar_formulario.py');
      if (!resposta.ok) throw new Error('O arquivo Python do gerador está indisponível.');
      const conteudo = await resposta.text();
      if (!conteudo.split(/\r?\n/).includes(MARCADOR)) {
        throw new Error('O arquivo Python está incompleto.');
      }
      modelo = conteudo;
    }
    if (revisaoSolicitada !== revisao) return;
    codigoGerado.value = modelo.replace(MARCADOR, () => `RECORTE_PREDEFINIDO = ${JSON.stringify(configuracao)}`);
    resultado.hidden = false;
    estado.textContent = 'Código gerado.';
  } catch (erro) {
    if (revisaoSolicitada === revisao) estado.textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
}

function limparResultado() {
  revisao += 1;
  resultado.hidden = true;
  estado.textContent = '';
}

preencherUfs();
configurarRecorte();
recorte.addEventListener('change', configurarRecorte);
formulario.addEventListener('input', limparResultado);
formulario.addEventListener('change', limparResultado);
formulario.addEventListener('submit', gerar);
filtroSubregiao.addEventListener('change', atualizarSubregioes);
selecaoSubregioes.addEventListener('change', () => {
  for (const opcao of selecaoSubregioes.options) {
    if (opcao.selected) selecionadas.add(opcao.value);
    else selecionadas.delete(opcao.value);
  }
  estadoIbge.textContent = `${selecionadas.size} região(ões) selecionada(s), incluindo as de outras UFs.`;
});
porId('baixar').addEventListener('click', () => {
  const arquivo = new Blob([codigoGerado.value], { type: 'text/x-python;charset=utf-8' });
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'criar_formulario_tally.py';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
porId('copiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(codigoGerado.value);
    estado.textContent = 'Código copiado.';
  } catch {
    codigoGerado.select();
    estado.textContent = 'Use o comando de copiar do seu navegador.';
  }
});
