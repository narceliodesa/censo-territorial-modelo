# 2. Criar o formulário no Tally

O [script Python](../tally/criar_formulario.py) cria a pergunta obrigatória **UF** e acrescenta um seletor obrigatório **Município - XX** que só aparece quando a UF correspondente é escolhida. Use a consulta nacional ao IBGE ou um CSV para um recorte territorial. O script usa apenas a biblioteca padrão do Python 3.

## Gerar pelo site

No mapa publicado, abra **Gerar um formulário para minha pesquisa**. A página fica no endereço do GitHub Pages seguido de `/gerador/`. Escolha a cobertura, informe o título e baixe `criar_formulario_tally.py`. Para testar localmente, inicie o servidor do [README](../README.md) e abra [http://localhost:8000/gerador/](http://localhost:8000/gerador/).

O arquivo baixado incorpora o recorte escolhido e cria um rascunho quando executado com a variável `TALLY_API_KEY`. A página mostra os comandos e a opção de conferir o JSON com `--somente-json`. Digite a chave apenas no terminal. A seleção por nome das regiões geográficas depende da consulta ao IBGE no navegador. A entrada por códigos também está disponível.

## Escolher pelo terminal

Na raiz do repositório, use uma opção de recorte por execução. Acrescente `--criar-rascunho` para enviar ao Tally. Sem essa opção, o script do repositório emite o JSON.

| Cobertura | Exemplo |
|---|---|
| Brasil inteiro | `python3 tally/criar_formulario.py --ibge` |
| Nordeste | `python3 tally/criar_formulario.py --regiao NE` |
| Apenas Ceará | `python3 tally/criar_formulario.py --ufs CE` |
| Ceará e Piauí | `python3 tally/criar_formulario.py --ufs CE PI` |
| Região Geográfica Imediata de Fortaleza | `python3 tally/criar_formulario.py --imediatas 230001` |
| Região Geográfica Intermediária de Sobral | `python3 tally/criar_formulario.py --intermediarias 2306` |
| Fortaleza e Caucaia | `python3 tally/criar_formulario.py --municipios 2304400 2303709` |
| Recorte de um CSV próprio | `python3 tally/criar_formulario.py exemplos/municipios.csv` |

Use `N`, `NE`, `CO`, `SE` ou `S` nas Grandes Regiões. As opções de regiões geográficas e de municípios aceitam listas de códigos separados por espaço no terminal. Para um recorte próprio, como um consórcio ou uma região de planejamento estadual, use os códigos dos municípios que o compõem.

## Até onde vai o recorte

Grande Região, UF e regiões geográficas definem **quais municípios aparecem** no formulário. Cada resposta continua associada a um município. O IBGE também publica distritos e subdistritos na Divisão Territorial Brasileira e setores censitários em uma malha própria. Usar essas unidades no formulário exigiria um campo adicional, um catálogo de referência e a adaptação do georreferenciamento e do mapa. [Regiões Geográficas](https://www.ibge.gov.br/apps/regioes_geograficas/) · [Divisão Territorial Brasileira](https://www.ibge.gov.br/geociencias/organizacao-do-territorio/estrutura-territorial/23701-divisao-territorialbrasileira.html) · [Malha de Setores Censitários](https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/26565-malha-de-setores-censitarios-divisoes-intramunicipais.html)

## Gerar e criar um rascunho pela API

1. Na raiz deste projeto, gere o JSON localmente. Com `--ibge`, o script consulta a API de Localidades e agrupa os municípios pelo prefixo do código IBGE. O comando abaixo gera 27 seletores de município, um por UF.

   ```bash
   mkdir -p privado
   python3 tally/criar_formulario.py --ibge > privado/formulario.json
   ```

   Para testar com quatro municípios ou usar somente a cobertura da sua pesquisa, substitua `--ibge` por `exemplos/municipios.csv` ou pelo caminho do seu CSV. A lista nacional fornece nomes e códigos municipais. Para o georreferenciamento, prepare a [base com pontos de referência](01-catalogo.md) para a mesma cobertura do formulário.

2. Crie uma chave de API no Tally. No Bash, use estes comandos para informar a chave sem gravá-la no histórico do terminal. O script cria um novo **rascunho** a cada execução com `--criar-rascunho`.

   ```bash
   read -rsp 'Chave de API do Tally: ' TALLY_API_KEY
   printf '\n'
   export TALLY_API_KEY
   python3 tally/criar_formulario.py --ibge --criar-rascunho
   unset TALLY_API_KEY
   ```

3. Abra o rascunho no editor. No modo de prévia, confirme que os municípios começam ocultos, que a UF revela somente o seletor correspondente e que a resposta do município é exigida. Teste escolher um município, trocar de UF e verificar o seletor da nova UF. Adicione as demais perguntas da sua pesquisa e publique quando o fluxo estiver validado.

[API de Localidades do IBGE](https://servicodados.ibge.gov.br/api/docs/localidades) · [Códigos dos municípios](https://www.ibge.gov.br/explica/codigos-dos-municipios.php) · [Chaves de API do Tally](https://developers.tally.so/api-reference/api-keys) · [Criação de formulários pela API](https://developers.tally.so/api-reference/endpoint/forms/post)

## Configurar um formulário pelo editor do Tally

1. Insira um `/dropdown` chamado **UF**, marque-o como obrigatório e adicione as siglas do catálogo.
2. Para cada UF, insira um `/dropdown` chamado **Município - XX**, trocando `XX` pela sigla. Em **Bulk insert options**, cole os municípios daquela UF, um por linha. Oculte a pergunta e seu seletor na configuração do bloco.
3. Crie uma regra `/conditional` por UF. Quando **UF** for igual a **XX**, use **Show blocks** para mostrar a pergunta e o seletor correspondentes. Acrescente **Require answer** para exigir aquele seletor.
4. Teste na prévia, publique o formulário e siga para a integração com o Google Sheets.

[Criação de um formulário](https://tally.so/help/create-a-form) · [Dropdown e inserção em lote](https://tally.so/help/dropdown) · [Lógica condicional](https://tally.so/help/conditional-form-logic)
