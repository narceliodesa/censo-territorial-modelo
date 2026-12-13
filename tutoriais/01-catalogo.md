# 1. Preparar o catálogo municipal

Comece pelo [CSV de exemplo](../exemplos/municipios.csv). Use o mesmo catálogo para montar o formulário e georreferenciar as respostas. O arquivo deve usar UTF-8, separador vírgula e coordenadas em WGS 84 (EPSG:4326), em graus decimais com ponto no CSV.

| Coluna | Conteúdo | Exemplo |
|---|---|---|
| `uf` | Sigla de duas letras | `PA` |
| `municipio` | Nome oficial do município | `Belém` |
| `codigo_ibge` | Código do município com sete dígitos | `1501402` |
| `longitude` | Coordenada X do ponto municipal | `-48.50` |
| `latitude` | Coordenada Y do ponto municipal | `-1.45` |

Use uma linha por município. Confira a unicidade do código e da combinação **UF + município**. Ao gerar o formulário a partir do CSV, as UFs e os municípios do arquivo determinam as opções disponíveis. Se o formulário vier do IBGE com um recorte, o catálogo de georreferenciamento pode ser mais amplo, desde que inclua todos os municípios oferecidos no formulário.

## Montar um catálogo a partir de dados oficiais

1. Obtenha os nomes e códigos na tabela de municípios do IBGE ou na API de Localidades. Confira a edição e a cobertura desejada. [Códigos dos municípios](https://www.ibge.gov.br/explica/codigos-dos-municipios.php) · [API de Localidades](https://servicodados.ibge.gov.br/api/docs/localidades)
2. Para obter pontos de referência, baixe o GeoPackage de Localidades do Brasil e abra-o no QGIS. Use as classes de sede municipal e capital previstas na edição e confira municípios ausentes e casos especiais do recorte. A camada de Localidades também contém povoados, vilas e outras categorias. [Localidades do Brasil — IBGE](https://www.ibge.gov.br/geociencias/organizacao-do-territorio/estrutura-territorial/27385-localidades.html)
3. Relacione os pontos à lista oficial pelo código do município. Resolva duplicidades e lacunas antes de exportar. Para eventuais municípios sem sede no arquivo, revise um ponto de referência em outra fonte territorial adequada.
4. Reprojete a camada de pontos para EPSG:4326. Exporte em CSV, usando a opção de geometria `AS_XY` do QGIS. Renomeie `X` para `longitude` e `Y` para `latitude`, ajuste os demais cabeçalhos e confira a ordem e os sinais das coordenadas com alguns pontos de controle.

Guarde versões de trabalho em `privado/`, que o Git ignora. Registre a fonte e a data do catálogo que for usar.
