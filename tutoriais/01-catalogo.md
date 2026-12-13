# 1. Definir a cobertura municipal

Escolha os municípios que o formulário oferecerá. O [gerador de formulários](../docs/gerador/index.html) permite usar a lista do IBGE para o Brasil inteiro ou selecionar um recorte. Pelo terminal, o [tutorial do Tally](02-tally.md#escolher-pelo-terminal) traz comandos por Grande Região, UF, região geográfica e código municipal.

No [Google Sheets](03-google-sheets.md), o georreferenciamento consulta automaticamente o IBGE para obter os nomes e os códigos. O script cruza esses códigos com a base de coordenadas Municípios Brasileiros. Cada ponto representa o município informado na resposta. [API de Localidades do IBGE](https://servicodados.ibge.gov.br/api/docs/localidades) · [Municípios Brasileiros](https://github.com/kelvins/municipios-brasileiros)

## Usar uma lista própria para montar o formulário

Para montar o formulário pelo terminal com um recorte próprio, é possível usar um CSV opcional. O gerador lê as colunas abaixo e usa uma linha por município. Use os nomes oficiais do IBGE para que as respostas encontrem correspondência no Google Sheets.

| Coluna | Conteúdo | Exemplo |
|---|---|---|
| `uf` | Sigla de duas letras | `PA` |
| `municipio` | Nome oficial do município | `Belém` |
| `codigo_ibge` | Código do município com sete dígitos | `1501402` |

[Tabela de códigos do IBGE](https://www.ibge.gov.br/explica/codigos-dos-municipios.php)
