# 4. Publicar no GitHub

## Enviar a pasta como repositório pessoal

1. Entre no GitHub e abra [New repository](https://github.com/new). Em **Owner**, selecione sua conta pessoal. Use **censo-territorial-modelo** ou outro nome e selecione **Public** para usar o GitHub Pages em um repositório público. Crie o repositório vazio, com README, licença e `.gitignore` desmarcados na tela.
2. Abra o terminal **na pasta `censo-territorial-modelo`**, que deve ser a raiz do próprio repositório Git. A primeira linha abaixo precisa mostrar o caminho que termina em `/censo-territorial-modelo`. Se copiou a pasta sem os metadados do Git, use `git init -b main` nessa pasta antes de começar.
3. Troque `SEU_USUARIO` e, se for o caso, o nome do repositório no endereço. Revise com `git status --short` os arquivos selecionados para o commit e envie a branch.

   ```bash
   git rev-parse --show-toplevel
   git add .gitignore README.md tally/ google-sheets/ exemplos/ docs/ tutoriais/
   git status --short
   git commit -m "Adiciona modelo de pesquisa territorial"
   git remote add origin https://github.com/SEU_USUARIO/censo-territorial-modelo.git
   git push -u origin main
   ```

   Se o Git pedir autenticação em HTTPS, use sua sessão do GitHub CLI (`gh auth login` e `gh auth setup-git`) ou o método de autenticação já configurado no seu computador.

[Adicionar código local ao GitHub](https://docs.github.com/pt/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

## Ativar o GitHub Pages

1. No novo repositório, abra **Settings → Pages**.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Em **Branch**, selecione **main** e **/docs**. Clique em **Save**.
4. Aguarde o deploy indicado em **Actions** e abra o endereço mostrado em **Settings → Pages**. Ele costuma ter o formato `https://SEU_USUARIO.github.io/censo-territorial-modelo/`.
5. Abra **Gerar um formulário para minha pesquisa** no mapa ou acrescente `gerador/` ao endereço do site. Essa página usa apenas os arquivos já contidos em `docs/gerador/`.

[Configurar a origem de publicação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Adaptar e atualizar o painel

- Em `docs/index.html`, altere o título, o subtítulo e a descrição para identificar a sua pesquisa.
- **GeoJSON exportado.** Substitua `docs/dados/municipios.geojson` pelo arquivo agregado e revisado. Em `docs/mapa.js`, deixe `fonteGeoJSON.urlAppsScript` vazia e defina `fonteGeoJSON.arquivoEstaticoDeDemonstracao` como `false`.
- **GeoJSON do Apps Script.** Cole a URL `/exec` do [aplicativo da Web](03-google-sheets.md#servir-o-geojson-atualizado-pelo-apps-script) em `fonteGeoJSON.urlAppsScript` no arquivo `docs/mapa.js`. O mapa consulta essa URL ao abrir e oculta o aviso de demonstração.
- Teste a configuração localmente com o comando do [README](../README.md). Depois de publicar as alterações, confira a implantação em **Actions** e abra o mapa publicado.
- O mapa-base do exemplo depende dos mosaicos públicos do OpenStreetMap. Para uma implantação com tráfego maior, verifique a política de uso e configure um provedor adequado em `docs/mapa.js`, com a atribuição correspondente. [Política de uso de mosaicos](https://operations.osmfoundation.org/policies/tiles/)
