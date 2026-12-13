# 3. Georreferenciar no Google Sheets

Mantenha a planilha de respostas com acesso restrito. O script vinculado à planilha executa o cruzamento por UF e município e grava uma aba privada de conferência.

## Conectar o formulário

1. No formulário publicado do Tally, abra **Integrations → Google Sheets → Connect**. Autorize a conexão, escolha uma planilha privada e identifique a aba que recebe as respostas.
2. Envie submissões de teste e confira a linha de cabeçalhos. Os nomes esperados são **Submission ID**, **UF** e **Município - XX** para cada UF incluída no formulário. Se o Tally mostrar cabeçalhos diferentes, ajuste `colunaId`, `colunaUf` e `prefixoMunicipio` no bloco `CONFIG` do script. Se uma coluna da pesquisa ainda não apareceu, faça uma submissão de teste naquela UF e confira a sincronização. A planilha pode usar um catálogo municipal com cobertura maior que a do formulário.
3. Para testar sem Tally, importe [respostas-ficticias.csv](../exemplos/respostas-ficticias.csv) em uma aba chamada **Respostas**. Use uma planilha de teste separada da coleta.

[Integração do Tally com Google Sheets](https://tally.so/help/google-sheets-integration)

## Instalar e executar o script

1. Importe o [CSV municipal](../exemplos/municipios.csv) como nova aba. Chame-a de **Municipios**. Confira os cabeçalhos e as coordenadas. O script aceita coordenadas numéricas ou texto decimal com ponto ou vírgula. Na importação, preserve a vírgula como separador de colunas.
2. Abra **Extensões → Apps Script** a partir da planilha. Cole [Georreferenciamento.gs](../google-sheets/Georreferenciamento.gs) no arquivo do editor e salve.
3. Em `CONFIG`, indique o nome exato da aba do Tally em `abaRespostas`. Mantenha `abaGeorreferenciada` dedicada ao resultado gerado pelo script. Defina `minimoPublicavel` para a sua pesquisa.
4. No seletor de funções, execute **georreferenciarRespostas** e autorize o acesso. Abra a aba **Georreferenciamento**. A primeira coluna indica o número da linha original. Revise os registros que não ficaram com situação `OK` na aba de respostas e no catálogo, corrija a origem e execute novamente. Se o mesmo **Submission ID** aparecer mais de uma vez, a primeira linha é usada e as demais são marcadas como duplicadas.
5. Para atualizar a aba automaticamente, execute **instalarAcionador** uma vez com a conta mantenedora. O acionador roda a cada 15 minutos. Use um acionador de tempo porque escritas feitas por integrações via API não acionam os eventos de edição do Apps Script.

[Scripts vinculados](https://developers.google.com/apps-script/guides/bound) · [Acionadores instaláveis](https://developers.google.com/apps-script/guides/triggers/installable?hl=pt-BR)

## Exportar o arquivo público

1. Remova as submissões de teste da base de produção antes da primeira publicação. Se elas tiverem sido sincronizadas, confira também as linhas na planilha.
2. Execute **exportarGeoJSON**. A função atualiza o cruzamento e cria um novo arquivo `municipios.geojson` no seu Google Drive, sem alterar as permissões de compartilhamento. Autorize o acesso ao Drive quando solicitado e abra o arquivo pelo link no **Registro de execução**.
3. Baixe e revise o GeoJSON. Ele contém coordenadas do catálogo e as contagens por município. Verifique os pontos e os totais. Substitua `docs/dados/municipios.geojson` pela versão revisada.
4. Para publicar outra atualização, repita a exportação, a revisão e a publicação do arquivo. Preserve a planilha, as respostas brutas e as chaves fora do repositório público.

[Criação de arquivos no Google Drive pelo Apps Script](https://developers.google.com/apps-script/reference/drive/drive-app?hl=pt-br)
