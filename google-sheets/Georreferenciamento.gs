// Cole este arquivo em Extensões → Apps Script na planilha privada.
const CONFIG = {
  abaRespostas: 'Respostas',
  abaGeorreferenciada: 'Georreferenciamento',
  colunaId: 'Submission ID',
  colunaUf: 'UF',
  colunasMunicipio: ['Município - {UF}', 'Município ({UF})'],
  minimoPublicavel: 3,
  agrupamentos: [
    // INCLUA AQUI OS CAMPOS DAS RESPOSTAS QUE DESEJA AGRUPAR.
    // Use o título da primeira linha e liste apenas opções fechadas para publicação.
    // { chave: 'setor', coluna: 'Em que setor atua?', opcoes: ['Público', 'Privado'] },
    // { chave: 'ferramentas', coluna: 'Quais ferramentas usa?', multipla: true,
    //   opcoes: ['Ferramenta A', 'Ferramenta B'] },
  ],
};

const URL_MUNICIPIOS_IBGE = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios';
const URL_COORDENADAS = 'https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json';
const UF_POR_PREFIXO_IBGE = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL',
  '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR',
  '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
};

// Execute no editor vinculado à nova planilha antes de implantar o aplicativo da Web.
function configurarPlanilha() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  validarAbas_();
  lerDados_(planilha);
  PropertiesService.getScriptProperties().setProperty('PLANILHA_ID', planilha.getId());
}

function doGet() {
  let dados;
  try {
    const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
    if (!id) throw new Error('Execute configurarPlanilha antes de implantar.');
    validarAbas_();
    dados = montarGeoJSON_(lerDados_(SpreadsheetApp.openById(id)), CONFIG.minimoPublicavel);
  } catch (erro) {
    console.error(erro.message);
    dados = { erro: 'Não foi possível gerar o GeoJSON. Consulte as execuções do Apps Script.' };
  }
  return ContentService.createTextOutput(JSON.stringify(dados)).setMimeType(ContentService.MimeType.JSON);
}

function instalarAcionador() {
  if (ScriptApp.getProjectTriggers().some(
    acionador => acionador.getHandlerFunction() === 'georreferenciarRespostas'
  )) return;
  ScriptApp.newTrigger('georreferenciarRespostas').timeBased().everyMinutes(15).create();
}

function georreferenciarRespostas() {
  executarComBloqueio_(() => atualizarGeorreferenciamento_());
}

function exportarGeoJSON() {
  executarComBloqueio_(() => {
    const dados = atualizarGeorreferenciamento_();
    const geojson = montarGeoJSON_(dados, CONFIG.minimoPublicavel);
    const arquivo = DriveApp.createFile('municipios.geojson', JSON.stringify(geojson, null, 2));
    console.info('Arquivo gerado no Drive: ' + arquivo.getUrl());
  });
}

function executarComBloqueio_(operacao) {
  const bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(30000);
  try {
    operacao();
    SpreadsheetApp.flush();
  } finally {
    bloqueio.releaseLock();
  }
}

function validarAbas_() {
  if (CONFIG.abaRespostas === CONFIG.abaGeorreferenciada) {
    throw new Error('Use abas distintas para as respostas e para a conferência.');
  }
}

function lerDados_(planilha) {
  const entrada = lerAba_(planilha, CONFIG.abaRespostas);
  return cruzarRespostas_(entrada, obterCoordenadasIBGE_());
}

function atualizarGeorreferenciamento_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  validarAbas_();
  const dados = lerDados_(planilha);
  const destino = planilha.getSheetByName(CONFIG.abaGeorreferenciada) ||
    planilha.insertSheet(CONFIG.abaGeorreferenciada);
  const linhasAnteriores = destino.getLastRow();
  const linhasFaltantes = dados.linhas.length - destino.getMaxRows();
  if (linhasFaltantes > 0) destino.insertRowsAfter(destino.getMaxRows(), linhasFaltantes);
  destino.getRange(1, 1, dados.linhas.length, dados.linhas[0].length).setValues(dados.linhas);
  if (linhasAnteriores > dados.linhas.length) {
    destino.getRange(dados.linhas.length + 1, 1,
      linhasAnteriores - dados.linhas.length, dados.linhas[0].length).clearContent();
  }
  return dados;
}

function lerAba_(planilha, nome) {
  const aba = planilha.getSheetByName(nome);
  if (!aba) throw new Error('Aba ausente: ' + nome);
  return aba.getDataRange().getValues();
}

function texto_(valor) {
  return String(valor ?? '').trim();
}

function normalizar_(valor) {
  return texto_(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').toLowerCase();
}

function coluna_(cabecalhos, nome, opcional = false) {
  const posicoes = cabecalhos.reduce((lista, valor, indice) => {
    if (normalizar_(valor) === normalizar_(nome)) lista.push(indice);
    return lista;
  }, []);
  if (opcional && !posicoes.length) return undefined;
  if (posicoes.length !== 1) throw new Error('Esperava uma coluna com o título "' + nome + '".');
  return posicoes[0];
}

function coordenada_(valor, limite) {
  const texto = texto_(valor).replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(texto)) return NaN;
  const numero = Number(texto);
  return Math.abs(numero) <= limite ? numero : NaN;
}

function consultarLista_(url, fonte) {
  const resposta = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const status = resposta.getResponseCode();
  if (status !== 200) throw new Error(fonte + ' retornou HTTP ' + status + '.');
  const lista = JSON.parse(resposta.getContentText());
  if (!Array.isArray(lista) || !lista.length) throw new Error('Lista inválida de ' + fonte + '.');
  return lista;
}

function baixarMunicipiosPorUf_() {
  const municipios = consultarLista_(URL_MUNICIPIOS_IBGE, 'API de Localidades do IBGE');
  const coordenadas = consultarLista_(URL_COORDENADAS, 'base Municípios Brasileiros');
  const porCodigo = new Map();
  for (const item of coordenadas) {
    const codigo = texto_(item.codigo_ibge);
    const longitude = coordenada_(item.longitude, 180);
    const latitude = coordenada_(item.latitude, 90);
    if (/^\d{7}$/.test(codigo) && Number.isFinite(longitude) && Number.isFinite(latitude)) {
      porCodigo.set(codigo, [longitude, latitude]);
    }
  }

  const porUf = Object.fromEntries(Object.values(UF_POR_PREFIXO_IBGE).map(uf => [uf, []]));
  let totalComCoordenadas = 0;
  for (const item of municipios) {
    const codigo = texto_(item.id);
    const uf = UF_POR_PREFIXO_IBGE[codigo.slice(0, 2)];
    const municipio = texto_(item.nome);
    if (!/^\d{7}$/.test(codigo) || !uf || !municipio) {
      throw new Error('Registro municipal inválido na API do IBGE.');
    }
    const ponto = porCodigo.get(codigo);
    if (ponto) totalComCoordenadas += 1;
    porUf[uf].push([municipio, codigo, ...(ponto || [null, null])]);
  }
  if (!totalComCoordenadas) throw new Error('As fontes municipais não têm códigos IBGE em comum com coordenadas válidas.');
  return porUf;
}

function obterCoordenadasIBGE_() {
  // O catálogo nacional é dividido por UF para respeitar o limite de cada entrada do cache.
  const ufs = Object.values(UF_POR_PREFIXO_IBGE);
  const chaveCache = uf => 'municipios_v1_' + uf;
  const cache = CacheService.getScriptCache();
  const entradas = cache.getAll(ufs.map(chaveCache));
  let porUf;
  if (ufs.every(uf => entradas[chaveCache(uf)])) {
    porUf = Object.fromEntries(ufs.map(uf => [uf, JSON.parse(entradas[chaveCache(uf)])]));
  } else {
    porUf = baixarMunicipiosPorUf_();
    const valores = Object.fromEntries(ufs.map(uf => [chaveCache(uf), JSON.stringify(porUf[uf])]));
    const valoresDentroDoLimite = Object.entries(valores)
      .filter(([, dados]) => encodeURIComponent(dados).length < 100000);
    cache.putAll(Object.fromEntries(valoresDentroDoLimite), 21600);
  }
  const catalogo = new Map();
  for (const uf of ufs) {
    for (const [municipio, codigo_ibge, longitude, latitude] of porUf[uf]) {
      const chave = uf + '|' + normalizar_(municipio);
      catalogo.set(chave, { uf, municipio, codigo_ibge, longitude, latitude });
    }
  }
  return catalogo;
}

function cruzarRespostas_(tabela, catalogo) {
  const cabecalhos = tabela[0];
  const iId = coluna_(cabecalhos, CONFIG.colunaId);
  const iUf = coluna_(cabecalhos, CONFIG.colunaUf);
  const agrupamentos = prepararAgrupamentos_(cabecalhos);
  const colunasPorUf = new Map();
  const ufsCatalogo = new Set([...catalogo.values()].map(local => local.uf));
  for (const uf of ufsCatalogo) {
    for (const modelo of CONFIG.colunasMunicipio) {
      const indice = coluna_(cabecalhos, modelo.replace('{UF}', uf), true);
      if (indice === undefined) continue;
      colunasPorUf.set(uf, indice);
      break;
    }
  }
  if (!colunasPorUf.size) throw new Error('Nenhuma coluna municipal corresponde às UFs do catálogo.');
  const linhas = [['linha_respostas', 'uf', 'municipio', 'codigo_ibge',
    'longitude', 'latitude', 'situacao']];
  const contagens = new Map();
  const ids = new Set();
  for (const [indice, linha] of tabela.slice(1).entries()) {
    if (linha.every(valor => texto_(valor) === '')) continue;
    const id = texto_(linha[iId]);
    const uf = texto_(linha[iUf]).toUpperCase();
    const municipio = texto_(linha[colunasPorUf.get(uf)]);
    const local = catalogo.get(uf + '|' + normalizar_(municipio));
    let situacao = 'OK';
    if (!id) situacao = 'SEM_SUBMISSAO';
    else if (ids.has(id)) situacao = 'SUBMISSAO_DUPLICADA';
    else if (!ufsCatalogo.has(uf)) situacao = 'UF_FORA_DO_CATALOGO';
    else if (!colunasPorUf.has(uf)) situacao = 'COLUNA_MUNICIPIO_AUSENTE';
    else if (!municipio) situacao = 'SEM_MUNICIPIO';
    else if (!local) situacao = 'MUNICIPIO_FORA_DO_CATALOGO';
    else if (local.longitude === null) situacao = 'SEM_COORDENADAS';

    if (id) ids.add(id);
    if (situacao !== 'OK') {
      linhas.push([indice + 2, '', '', '', '', '', situacao]);
      continue;
    }
    linhas.push([indice + 2, local.uf, local.municipio, local.codigo_ibge,
      local.longitude, local.latitude, situacao]);
    if (!contagens.has(local.codigo_ibge)) {
      const respostasPorOpcao = new Map(agrupamentos.map(({ chave }) => [chave, new Map()]));
      contagens.set(local.codigo_ibge, { ...local, total_respostas: 0, respostasPorOpcao });
    }
    const contagem = contagens.get(local.codigo_ibge);
    contagem.total_respostas += 1;
    for (const grupo of agrupamentos) {
      const opcoes = contagem.respostasPorOpcao.get(grupo.chave);
      for (const opcao of extrairOpcoes_(linha, grupo)) {
        opcoes.set(opcao, (opcoes.get(opcao) || 0) + 1);
      }
    }
  }
  return { linhas, contagens, agrupamentos };
}

function prepararAgrupamentos_(cabecalhos) {
  const chaves = new Set();
  return CONFIG.agrupamentos.map(({ chave, coluna, opcoes, multipla }) => {
    if (!/^[a-z][a-z0-9_]*$/.test(chave) || chaves.has(chave) || !texto_(coluna) ||
        !Array.isArray(opcoes) || !opcoes.length) {
      throw new Error('Revise a configuração dos agrupamentos.');
    }
    chaves.add(chave);
    const permitidas = new Map(opcoes.map(opcao => [normalizar_(opcao), texto_(opcao)]));
    if (permitidas.has('') || permitidas.size !== opcoes.length) {
      throw new Error('Use opções preenchidas e distintas no agrupamento ' + chave + '.');
    }
    const resumo = coluna_(cabecalhos, coluna, true);
    const prefixo = normalizar_(coluna) + ' (';
    const selecoes = [];
    if (multipla) {
      cabecalhos.forEach((cabecalho, indice) => {
        const nome = normalizar_(cabecalho);
        if (nome.startsWith(prefixo) && nome.endsWith(')')) {
          selecoes.push({ indice, opcao: nome.slice(prefixo.length, -1) });
        }
      });
    }
    if (resumo === undefined && !selecoes.length) {
      throw new Error('Nenhuma coluna encontrada para o agrupamento ' + chave + '.');
    }
    return { chave, resumo, selecoes, permitidas, multipla };
  });
}

function extrairOpcoes_(linha, grupo) {
  const selecionadas = grupo.selecoes
    .filter(({ indice }) => linha[indice] === true || ['true', 'verdadeiro'].includes(normalizar_(linha[indice])))
    .map(({ opcao }) => opcao);
  if (!selecionadas.length) {
    const resumo = texto_(linha[grupo.resumo]);
    const opcoes = grupo.multipla ? resumo.split(/,(?![^()]*\))/) : [resumo];
    selecionadas.push(...opcoes.map(normalizar_));
  }
  return new Set(selecionadas.map(opcao => grupo.permitidas.get(opcao)).filter(Boolean));
}

function ordenarContagens_(contagens, minimo = 1) {
  return Object.fromEntries([...contagens].filter(([, total]) => total >= minimo)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')));
}

function montarGeoJSON_({ contagens, agrupamentos }, minimo) {
  if (!Number.isInteger(minimo) || minimo < 1) throw new Error('Mínimo de publicação inválido.');
  const locais = [...contagens.values()]
    .filter(local => local.total_respostas >= minimo)
    .sort((a, b) => b.total_respostas - a.total_respostas ||
      a.codigo_ibge.localeCompare(b.codigo_ibge));
  const porUf = new Map();
  const totalPorGrupo = new Map(agrupamentos.map(({ chave }) => [chave, new Map()]));
  let totalRespostas = 0;
  const features = locais.map(({ uf, municipio, codigo_ibge, longitude, latitude, total_respostas, respostasPorOpcao }) => {
    totalRespostas += total_respostas;
    porUf.set(uf, (porUf.get(uf) || 0) + total_respostas);
    for (const [chave, opcoes] of respostasPorOpcao) {
      const totais = totalPorGrupo.get(chave);
      for (const [opcao, total] of opcoes) totais.set(opcao, (totais.get(opcao) || 0) + total);
    }
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [longitude, latitude] },
      properties: { uf, municipio, codigo_ibge, total_respostas },
    };
  });
  const metadata = {
    total_respostas: totalRespostas,
    total_municipios: features.length,
    total_ufs: porUf.size,
    por_uf: ordenarContagens_(porUf),
    agrupamentos: Object.fromEntries([...totalPorGrupo]
      .map(([chave, opcoes]) => [chave, ordenarContagens_(opcoes, minimo)])),
    atualizado_em: new Date().toISOString(),
  };
  return { type: 'FeatureCollection', metadata, features };
}
