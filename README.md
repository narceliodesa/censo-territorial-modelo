# Modelo de pesquisa territorial

Modelo para coletar respostas por município, georreferenciá-las em uma planilha privada e publicar as contagens em um mapa interativo no GitHub Pages. O exemplo usa nomes de municípios reais, coordenadas aproximadas e contagens fictícias.

O [gerador de formulários](docs/gerador/index.html) permite escolher a cobertura e baixar um Python pronto para o Tally. Depois da publicação, abra a opção **Gerar um formulário para minha pesquisa** na página do mapa. Para usar o terminal diretamente, consulte os [comandos por recorte](tutoriais/02-tally.md#escolher-pelo-terminal).

| Etapa | Ferramenta | Entrega |
|---|---|---|
| 1. Definir a cobertura | API de Localidades do IBGE | [Guia de cobertura municipal](tutoriais/01-catalogo.md) |
| 2. Montar o formulário | Tally | [Script de criação](tally/criar_formulario.py) e [tutorial do Tally](tutoriais/02-tally.md) |
| 3. Processar as respostas | Google Sheets e Apps Script | [Código do georreferenciamento](google-sheets/Georreferenciamento.gs) e [tutorial da planilha](tutoriais/03-google-sheets.md) |
| 4. Publicar o mapa | Git e GitHub Pages | [Site em `docs/`](docs/index.html) e [tutorial de publicação](tutoriais/04-github-pages.md) |

## Exemplos de aplicação

### Censo de Usuários QGIS Brasil

O Censo é uma referência de aplicação do fluxo que orientou este modelo. O formulário coleta a UF, o município e informações sobre o uso do QGIS. O painel público mostra a distribuição das respostas por município e por UF e apresenta indicadores agregados, como os sistemas operacionais utilizados e as áreas temáticas de atuação. [Painel do Censo QGIS Brasil](https://qgisbr.github.io/censo_qgis/index.html) · [Repositório do Censo](https://github.com/qgisbr/censo_qgis)

### Planejamento de oficinas de QGIS

Uma equipe pode aplicar o modelo para mapear a demanda por oficinas no Ceará. No gerador, selecione a UF **CE** e, no Tally, acrescente perguntas fechadas sobre nível de experiência e modalidade preferida. Configure essas duas perguntas em `CONFIG.agrupamentos` no Apps Script. O mapa mostra em quais municípios houve maior participação, e os totais por categoria ajudam a decidir o nível e a modalidade das oficinas. [Configurar os agrupamentos](tutoriais/03-google-sheets.md#escolher-os-campos-que-serão-agrupados)

## Abrir a demonstração

Na raiz deste projeto, execute o comando e abra [http://localhost:8000](http://localhost:8000). O mapa usa MapLibre GL JS e o mapa-base do OpenStreetMap, carregados pela internet.

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

A demonstração vem com [13 respostas fictícias](exemplos/respostas-ficticias.csv) e um [GeoJSON estático de exemplo](docs/dados/municipios.geojson). São exibidas 10 respostas de 2 municípios. Dois municípios ficaram abaixo do mínimo de publicação e uma resposta ficou sem correspondência.

## Como os dados chegam ao mapa

A integração do Tally acrescenta as respostas à planilha privada. O Apps Script consulta a lista de municípios do IBGE, cruza os códigos com a base pública de coordenadas Municípios Brasileiros e usa a **UF selecionada** e a coluna **Município - UF** correspondente para localizar cada resposta. A instalação começa pela aba de respostas. O script cria a aba privada de conferência e pode atualizá-la por acionador.

O GeoJSON público contém um ponto por município com contagem acima ou igual ao mínimo configurado. Cada ponto traz `codigo_ibge`, `municipio`, `uf` e `total_respostas`. Os metadados incluem os totais publicados e as contagens por categoria das perguntas configuradas. O painel usa as contagens dos pontos.

O mapa abre com o arquivo estático de demonstração. Para publicar um arquivo revisado ou carregar os dados a cada abertura pela URL do Apps Script, veja [como configurar a fonte do mapa](tutoriais/04-github-pages.md#adaptar-e-atualizar-o-painel).

O mínimo inicial é de três respostas por município e por categoria publicada. Defina o mínimo para o contexto da pesquisa e considere o que pode ser inferido pela comparação entre resultados públicos, inclusive pelo histórico do Git e por consultas sucessivas à API.
