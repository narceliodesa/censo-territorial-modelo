const filtro = document.querySelector('#uf');
const resumo = document.querySelector('#resumo');
const tabela = document.querySelector('#municipios');
const formato = new Intl.NumberFormat('pt-BR');
const fonteGeoJSON = {
  urlAppsScript: '', // Cole aqui a URL /exec da pesquisa para usar a API.
  arquivoEstaticoDeDemonstracao: true, // Use false ao substituir o arquivo estático.
};

function criarMapa() {
  const mapa = new maplibregl.Map({
    container: 'mapa',
    center: [-53, -14],
    zoom: 3,
    style: {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        },
      },
      layers: [{ id: 'base', type: 'raster', source: 'base' }],
    },
    scrollZoom: false,
  });
  mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }));
  const popup = new maplibregl.Popup({ closeButton: true });
  mapa.on('click', 'respostas', evento => {
    const feicao = evento.features[0];
    const ponto = feicao.geometry.coordinates.slice();
    while (ponto[0] - evento.lngLat.lng > 180) ponto[0] -= 360;
    while (evento.lngLat.lng - ponto[0] > 180) ponto[0] += 360;
    const { municipio, uf, total_respostas } = feicao.properties;
    const texto = document.createElement('div');
    texto.textContent = `${municipio} (${uf}) · ${formato.format(total_respostas)} respostas`;
    popup.setLngLat(ponto).setDOMContent(texto).addTo(mapa);
  });
  mapa.on('mouseenter', 'respostas', () => { mapa.getCanvas().style.cursor = 'pointer'; });
  mapa.on('mouseleave', 'respostas', () => { mapa.getCanvas().style.cursor = ''; });
  return { mapa, popup };
}

function mostrarMapa(contexto, feicoes) {
  const { mapa, popup } = contexto;
  popup.remove();
  const dados = { type: 'FeatureCollection', features: feicoes };
  const fonte = mapa.getSource('respostas');
  if (fonte) {
    fonte.setData(dados);
  } else {
    mapa.addSource('respostas', { type: 'geojson', data: dados });
    mapa.addLayer({
      id: 'respostas',
      source: 'respostas',
      type: 'circle',
      paint: {
        'circle-radius': ['min', 38, ['max', 5, ['*', 5, ['sqrt', ['get', 'total_respostas']]]]],
        'circle-color': '#d57615',
        'circle-opacity': .78,
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#60380a',
      },
    });
  }

  if (!feicoes.length) {
    mapa.jumpTo({ center: [-53, -14], zoom: 3 });
    return;
  }
  const limites = new maplibregl.LngLatBounds();
  feicoes.forEach(feicao => limites.extend(feicao.geometry.coordinates));
  mapa.fitBounds(limites, { padding: 54, maxZoom: 8, duration: 0 });
}

function preencherPainel(feicoes) {
  const linhas = document.createDocumentFragment();
  let total = 0;
  for (const { properties } of feicoes) {
    const { municipio, uf, total_respostas } = properties;
    total += total_respostas;
    const linha = document.createElement('tr');
    for (const valor of [municipio, uf, formato.format(total_respostas)]) {
      linha.insertCell().textContent = valor;
    }
    linhas.append(linha);
  }
  if (!feicoes.length) {
    const linha = document.createElement('tr');
    const celula = linha.insertCell();
    celula.colSpan = 3;
    celula.textContent = 'Nenhum município publicado para esta seleção.';
    linhas.append(linha);
  }
  tabela.replaceChildren(linhas);
  resumo.textContent = `${formato.format(total)} respostas exibidas · ${formato.format(feicoes.length)} municípios`;
}

async function iniciar() {
  const caminhoGeoJSON = fonteGeoJSON.urlAppsScript || './dados/municipios.geojson';
  const resposta = await fetch(caminhoGeoJSON);
  if (!resposta.ok) throw new Error(`GeoJSON retornou HTTP ${resposta.status}.`);
  const dados = await resposta.json();
  if (dados?.erro) throw new Error(dados.erro);
  if (dados?.type !== 'FeatureCollection' || !Array.isArray(dados.features)) {
    throw new Error('Esperava uma FeatureCollection.');
  }
  const feicoes = dados.features.filter(({ geometry, properties }) => {
    const ponto = geometry?.coordinates;
    return geometry?.type === 'Point' && ponto?.length === 2 &&
      ponto.every(Number.isFinite) && Math.abs(ponto[0]) <= 180 && Math.abs(ponto[1]) <= 90 &&
      typeof properties?.municipio === 'string' && /^[A-Z]{2}$/.test(properties.uf) &&
      Number.isInteger(properties.total_respostas) && properties.total_respostas > 0;
  }).sort((a, b) => b.properties.total_respostas - a.properties.total_respostas ||
    a.properties.municipio.localeCompare(b.properties.municipio, 'pt-BR'));
  const ufs = [...new Set(feicoes.map(feicao => feicao.properties.uf))].sort();
  ufs.forEach(uf => filtro.add(new Option(uf, uf)));
  filtro.disabled = !ufs.length;
  document.querySelector('#aviso-demonstracao').hidden = Boolean(fonteGeoJSON.urlAppsScript) ||
    !fonteGeoJSON.arquivoEstaticoDeDemonstracao;

  let contexto;
  let pronto = false;
  let visiveis;
  function atualizar() {
    visiveis = feicoes.filter(feicao => !filtro.value || feicao.properties.uf === filtro.value);
    preencherPainel(visiveis);
    if (pronto) mostrarMapa(contexto, visiveis);
  }
  filtro.addEventListener('change', atualizar);
  atualizar();

  try {
    contexto = criarMapa();
    contexto.mapa.once('load', () => {
      pronto = true;
      mostrarMapa(contexto, visiveis);
    });
  } catch (erro) {
    document.querySelector('#mapa').hidden = true;
    const aviso = document.querySelector('#aviso-mapa');
    aviso.prepend('Mapa indisponível. Consulte a tabela abaixo. ');
    console.error(erro);
  }
}

iniciar().catch(erro => {
  resumo.textContent = 'Não foi possível carregar os dados. Confira a fonte do GeoJSON.';
  console.error(erro);
});
