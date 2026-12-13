# Modelo de pesquisa territorial

Modelo para coletar respostas por município, georreferenciá-las em uma planilha privada e publicar as contagens em um mapa interativo no GitHub Pages. O exemplo usa nomes de municípios reais, coordenadas aproximadas e contagens fictícias.

O [gerador de formulários](docs/gerador/index.html) permite escolher a cobertura e baixar um Python pronto para o Tally. Depois da publicação, abra a opção **Gerar um formulário para minha pesquisa** na página do mapa. Para usar o terminal diretamente, consulte os [comandos por recorte](tutoriais/02-tally.md#escolher-pelo-terminal).

| Etapa | Ferramenta | Entrega |
|---|---|---|
| 1. Definir a cobertura | CSV de municípios | [Guia do catálogo municipal](tutoriais/01-catalogo.md) |
| 2. Montar o formulário | Tally | [Script de criação com lista nacional do IBGE ou CSV](tally/criar_formulario.py) e [tutorial do Tally](tutoriais/02-tally.md) |
| 3. Processar as respostas | Google Sheets e Apps Script | [Código do georreferenciamento](google-sheets/Georreferenciamento.gs) e [tutorial da planilha](tutoriais/03-google-sheets.md) |
| 4. Publicar o mapa | Git e GitHub Pages | [Site em `docs/`](docs/index.html) e [tutorial de publicação](tutoriais/04-github-pages.md) |

## Abrir a demonstração

Na raiz deste projeto, execute o comando e abra [http://localhost:8000](http://localhost:8000). O mapa usa MapLibre GL JS e o mapa-base do OpenStreetMap, carregados pela internet.

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

A demonstração vem com um [catálogo de 4 municípios](exemplos/municipios.csv), [13 respostas fictícias](exemplos/respostas-ficticias.csv) e o [GeoJSON correspondente](docs/dados/municipios.geojson). São exibidas 10 respostas de 2 municípios. Dois municípios ficaram abaixo do mínimo de publicação e uma resposta ficou sem correspondência no catálogo.

## Como os dados chegam ao mapa

A integração do Tally acrescenta as respostas à planilha privada. O Apps Script usa a **UF selecionada** e a coluna **Município - UF** correspondente para encontrar o código IBGE e as coordenadas de referência. O georreferenciamento é refeito a cada execução. Um acionador de tempo é opcional para manter a aba privada atualizada.

O arquivo público contém um ponto por município com contagem acima ou igual ao mínimo configurado e apenas os atributos `codigo_ibge`, `municipio`, `uf` e `total_respostas`. As coordenadas são do ponto de referência do município. O painel soma somente as contagens publicadas. Cada atualização pública consiste em exportar e revisar o GeoJSON, substituir o arquivo em `docs/dados/` e enviar o commit.

A exportação aplica um mínimo inicial de três respostas por município. Defina o mínimo para o contexto da pesquisa e considere o que pode ser inferido pela comparação entre versões públicas, inclusive pelo histórico do Git.
