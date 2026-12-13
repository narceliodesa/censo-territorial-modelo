# 3. Georreferenciar no Google Sheets

Crie uma planilha para sua pesquisa e mantenha o acesso restrito. Basta ter a aba de respostas. O script baixa os dados municipais, cruza as fontes pelo código IBGE e gera o mesmo GeoJSON para download ou para consulta pelo aplicativo da Web.

## Conectar o formulário

1. No formulário publicado do Tally, abra **Integrations → Google Sheets → Connect**. Autorize a conexão, escolha uma planilha privada e identifique a aba que recebe as respostas.
2. Envie submissões de teste e confira a primeira linha da aba. Os nomes padrão são **Submission ID**, **UF** e **Município - XX** ou **Município (XX)**, em que **XX** é a sigla da UF. Para outros nomes, ajuste `colunaId`, `colunaUf` e `colunasMunicipio` no bloco `CONFIG`. Use `{UF}` no trecho do título que varia por UF. Se todas as respostas usam uma única coluna, informe o título completo, como `['Município']`. Quando mais de um modelo corresponder à mesma UF, o script usa o primeiro encontrado na lista.
3. Para testar sem Tally, importe [respostas-ficticias.csv](../exemplos/respostas-ficticias.csv) em uma aba chamada **Respostas**. Use uma planilha de teste separada da coleta.

[Integração do Tally com Google Sheets](https://tally.so/help/google-sheets-integration)

## Instalar e executar o script

1. Abra **Extensões → Apps Script** a partir da planilha. Cole [Georreferenciamento.gs](../google-sheets/Georreferenciamento.gs) no arquivo do editor e salve.
2. Em `CONFIG`, indique o nome exato da aba do Tally em `abaRespostas` e defina `minimoPublicavel` para a sua pesquisa.
3. Execute **georreferenciarRespostas** no editor e autorize o acesso à planilha e às fontes externas. Abra a aba **Georreferenciamento**, criada pelo script. A primeira coluna indica a linha original. `MUNICIPIO_FORA_DO_CATALOGO` indica que a combinação de UF e nome não foi encontrada na lista do IBGE. `SEM_COORDENADAS` indica que o município consta no IBGE e ainda está sem ponto válido na fonte de coordenadas. Se o mesmo **Submission ID** aparecer mais de uma vez, a primeira linha é usada e as demais são marcadas como duplicadas.
4. Para atualizar a aba automaticamente, execute **instalarAcionador** uma vez com a conta mantenedora. O acionador roda a cada 15 minutos. Use um acionador de tempo porque escritas feitas por integrações via API não acionam os eventos de edição do Apps Script.

[Scripts vinculados](https://developers.google.com/apps-script/guides/bound) · [Acionadores instaláveis](https://developers.google.com/apps-script/guides/triggers/installable?hl=pt-BR)

O script consulta os nomes e códigos na API de Localidades do IBGE e usa as coordenadas de referência publicadas pelo projeto Municípios Brasileiros. O catálogo combinado pode ficar em cache por até seis horas. Coordenadas ou totais do teste podem diferir do GeoJSON estático de demonstração conforme a cobertura e os valores da fonte consultada. [API de Localidades do IBGE](https://servicodados.ibge.gov.br/api/docs/localidades) · [Municípios Brasileiros](https://github.com/kelvins/municipios-brasileiros)

## Escolher os campos que serão agrupados

No trecho **INCLUA AQUI OS CAMPOS DAS RESPOSTAS QUE DESEJA AGRUPAR**, dentro de `CONFIG.agrupamentos`, inclua uma entrada para cada pergunta que deve aparecer no GeoJSON. O exemplo abaixo usa duas perguntas fictícias.

```javascript
agrupamentos: [
  { chave: 'setor', coluna: 'Em que setor atua?', opcoes: ['Público', 'Privado'] },
  { chave: 'ferramentas', coluna: 'Quais ferramentas usa?', multipla: true,
    opcoes: ['Ferramenta A', 'Ferramenta B'] },
],
```

- Em `chave`, use um identificador único começando com letra minúscula, com letras de `a` a `z`, números e sublinhado. Em `coluna`, copie o título da pergunta da primeira linha.
- Em `opcoes`, liste os rótulos das alternativas fechadas que podem ser publicadas. Use campos categóricos da pesquisa e mantenha nomes, e-mails e respostas em texto livre fora da configuração.
- Use `multipla: true` quando a pergunta permitir várias escolhas. O script lê as colunas marcadas no formato `Título da pergunta (Opção)` ou, na ausência de marcações, a coluna com as opções separadas por vírgula. Para rótulos com vírgula fora de parênteses, use as colunas de marcação.
- Confira o resultado em `metadata.agrupamentos`. As categorias somam as respostas dos municípios publicados e seguem o mesmo `minimoPublicavel`. Uma resposta de múltipla escolha pode contar em várias categorias. Deixe `agrupamentos: []` para publicar somente as contagens territoriais.

## Exportar o arquivo público

1. Remova as submissões de teste da base de produção antes da primeira publicação. Se elas tiverem sido sincronizadas, confira também as linhas na planilha.
2. Execute **exportarGeoJSON**. A função atualiza o cruzamento e cria um novo arquivo `municipios.geojson` no seu Google Drive, sem alterar as permissões de compartilhamento. Autorize o acesso ao Drive quando solicitado e abra o arquivo pelo link no **Registro de execução**.
3. Baixe e revise o GeoJSON. Verifique os pontos, as contagens territoriais e os agrupamentos habilitados. Substitua `docs/dados/municipios.geojson` pela versão revisada.
4. Para publicar outra atualização, repita a exportação, a revisão e a publicação do arquivo. Preserve a planilha, as respostas brutas e as chaves fora do repositório público.

[Criação de arquivos no Google Drive pelo Apps Script](https://developers.google.com/apps-script/reference/drive/drive-app?hl=pt-br)

## Servir o GeoJSON atualizado pelo Apps Script

1. Revise o GeoJSON de teste e remova as submissões fictícias antes de disponibilizar a base de produção.
2. Execute **configurarPlanilha** no editor do Apps Script e autorize o acesso. A função registra o ID da planilha vinculada nas propriedades do projeto. Repita esse passo ao instalar o script em outra planilha.
3. Selecione **Implantar → Nova implantação → Aplicativo da Web**. Para alimentar um mapa público, escolha **Executar como eu** e permita acesso a **Qualquer pessoa**, se a sua conta oferecer essa opção. Mantenha o compartilhamento da planilha restrito.
4. Abra o endereço terminado em `/exec` em uma janela anônima. Confira se aparece um JSON com `type: "FeatureCollection"`, `metadata` e `features`. A API lê a planilha em cada consulta e aplica o mínimo de publicação ao resultado.
5. Para usar a API no painel do modelo, informe a URL `/exec` em `fonteGeoJSON.urlAppsScript` no arquivo [docs/mapa.js](../docs/mapa.js) e teste o carregamento local. Após alterar o código ou as perguntas em `CONFIG`, edite a implantação e selecione uma nova versão para atualizar a URL existente.

[Aplicativos da Web no Apps Script](https://developers.google.com/apps-script/guides/web?hl=pt-BR)
