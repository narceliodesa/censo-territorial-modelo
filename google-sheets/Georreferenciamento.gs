// Cole este arquivo em Extensões → Apps Script na planilha privada.
const CONFIG = {
  abaRespostas: 'Respostas',
  abaMunicipios: 'Municipios',
  abaGeorreferenciada: 'Georreferenciamento',
  colunaId: 'Submission ID',
  colunaUf: 'UF',
  prefixoMunicipio: 'Município - ',
  minimoPublicavel: 3,
};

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
    const geojson = montarGeoJSON_(dados.contagens, CONFIG.minimoPublicavel);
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

function atualizarGeorreferenciamento_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const nomes = [CONFIG.abaRespostas, CONFIG.abaMunicipios, CONFIG.abaGeorreferenciada];
  if (new Set(nomes).size !== nomes.length) throw new Error('Use três nomes de aba distintos.');
  const entrada = lerAba_(planilha, CONFIG.abaRespostas);
  const catalogo = indexarMunicipios_(lerAba_(planilha, CONFIG.abaMunicipios));
  const dados = cruzarRespostas_(entrada, catalogo);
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

function indexarMunicipios_(tabela) {
  const cabecalhos = tabela[0];
  const [iUf, iNome, iCodigo, iLon, iLat] =
    ['uf', 'municipio', 'codigo_ibge', 'longitude', 'latitude']
      .map(nome => coluna_(cabecalhos, nome));
  const catalogo = new Map();
  const codigos = new Set();
  for (const [indice, linha] of tabela.slice(1).entries()) {
    if (linha.every(valor => texto_(valor) === '')) continue;
    const uf = texto_(linha[iUf]).toUpperCase();
    const municipio = texto_(linha[iNome]);
    const codigo_ibge = texto_(linha[iCodigo]);
    const longitude = coordenada_(linha[iLon], 180);
    const latitude = coordenada_(linha[iLat], 90);
    const chave = uf + '|' + normalizar_(municipio);
    if (!/^[A-Z]{2}$/.test(uf) || !municipio || !/^\d{7}$/.test(codigo_ibge) ||
        !Number.isFinite(longitude) || !Number.isFinite(latitude) ||
        catalogo.has(chave) || codigos.has(codigo_ibge)) {
      throw new Error('Município inválido ou duplicado na linha ' + (indice + 2) + ' do catálogo.');
    }
    catalogo.set(chave, { uf, municipio, codigo_ibge, longitude, latitude });
    codigos.add(codigo_ibge);
  }
  if (!catalogo.size) throw new Error('Catálogo de municípios vazio.');
  return catalogo;
}

function cruzarRespostas_(tabela, catalogo) {
  const cabecalhos = tabela[0];
  const iId = coluna_(cabecalhos, CONFIG.colunaId);
  const iUf = coluna_(cabecalhos, CONFIG.colunaUf);
  const colunasPorUf = new Map();
  const ufsCatalogo = new Set([...catalogo.values()].map(local => local.uf));
  for (const uf of ufsCatalogo) {
    const indice = coluna_(cabecalhos, CONFIG.prefixoMunicipio + uf, true);
    if (indice !== undefined) colunasPorUf.set(uf, indice);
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

    if (id) ids.add(id);
    if (situacao !== 'OK') {
      linhas.push([indice + 2, '', '', '', '', '', situacao]);
      continue;
    }
    linhas.push([indice + 2, local.uf, local.municipio, local.codigo_ibge,
      local.longitude, local.latitude, situacao]);
    if (!contagens.has(local.codigo_ibge)) {
      contagens.set(local.codigo_ibge, { ...local, total_respostas: 0 });
    }
    contagens.get(local.codigo_ibge).total_respostas += 1;
  }
  return { linhas, contagens };
}

function montarGeoJSON_(contagens, minimo) {
  if (!Number.isInteger(minimo) || minimo < 1) throw new Error('Mínimo de publicação inválido.');
  const features = [...contagens.values()]
    .filter(local => local.total_respostas >= minimo)
    .sort((a, b) => b.total_respostas - a.total_respostas ||
      a.codigo_ibge.localeCompare(b.codigo_ibge))
    .map(({ uf, municipio, codigo_ibge, longitude, latitude, total_respostas }) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [longitude, latitude] },
      properties: { uf, municipio, codigo_ibge, total_respostas },
    }));
  return { type: 'FeatureCollection', features };
}
