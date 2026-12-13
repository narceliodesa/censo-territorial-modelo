#!/usr/bin/env python3
"""Gera um formulário territorial e, opcionalmente, cria um rascunho no Tally."""

import argparse
import csv
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict
from html import escape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4


API_IBGE = "https://servicodados.ibge.gov.br/api/v1/localidades"
RECORTE_PREDEFINIDO = None
UF_POR_PREFIXO_IBGE = {
    "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
    "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL",
    "28": "SE", "29": "BA", "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR",
    "42": "SC", "43": "RS", "50": "MS", "51": "MT", "52": "GO", "53": "DF",
}
UFS_POR_REGIAO = {
    "N": "AC AM AP PA RO RR TO".split(),
    "NE": "AL BA CE MA PB PE PI RN SE".split(),
    "CO": "DF GO MS MT".split(),
    "SE": "ES MG RJ SP".split(),
    "S": "PR RS SC".split(),
}
SUBREGIOES = {"imediatas": 6, "intermediarias": 4}


def chave(nome):
    nome = unicodedata.normalize("NFD", nome.casefold())
    return "".join(c for c in nome if not unicodedata.combining(c))


def ler_municipios(caminho):
    municipios = defaultdict(list)
    codigos = set()
    nomes = set()
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        leitor = csv.DictReader(arquivo)
        if not {"uf", "municipio", "codigo_ibge"}.issubset(leitor.fieldnames or []):
            raise ValueError("Use um CSV com os cabeçalhos uf,municipio,codigo_ibge.")
        for linha in leitor:
            uf, nome, codigo = ((linha[campo] or "").strip() for campo in (
                "uf", "municipio", "codigo_ibge"
            ))
            uf = uf.upper()
            if not re.fullmatch(r"[A-Z]{2}", uf) or not nome or not re.fullmatch(r"[0-9]{7}", codigo):
                raise ValueError(f"Linha {leitor.line_num} do catálogo inválida.")
            identificador = (uf, chave(" ".join(nome.split())))
            if codigo in codigos or identificador in nomes:
                raise ValueError(f"Linha {leitor.line_num} do catálogo duplicada.")
            codigos.add(codigo)
            nomes.add(identificador)
            municipios[uf].append(nome)
    if not municipios:
        raise ValueError("O catálogo está vazio.")
    return {uf: sorted(municipios[uf], key=chave) for uf in sorted(municipios)}


def consultar_ibge(caminho):
    try:
        with urlopen(f"{API_IBGE}/{caminho}?orderBy=nome", timeout=60) as resposta:
            dados = json.load(resposta)
    except (OSError, ValueError) as erro:
        raise ValueError(f"Falha ao consultar a API de Localidades do IBGE: {erro}") from erro

    if not isinstance(dados, list) or not dados:
        raise ValueError(f"O IBGE retornou uma lista vazia ou inválida para {caminho}.")
    return dados


def indexar_municipios_ibge(dados):
    municipios = {}
    for item in dados:
        if not isinstance(item, dict):
            raise ValueError("Registro inválido na lista de municípios do IBGE.")
        codigo = str(item.get("id", ""))
        uf = UF_POR_PREFIXO_IBGE.get(codigo[:2])
        nome = item.get("nome")
        if not re.fullmatch(r"[0-9]{7}", codigo) or not uf or not isinstance(nome, str) or not nome.strip():
            raise ValueError(f"Município inválido no retorno do IBGE (código {codigo!r}).")
        if codigo in municipios:
            raise ValueError(f"Código duplicado no retorno do IBGE: {codigo}.")
        municipios[codigo] = (uf, nome.strip())
    return municipios


def validar_codigos(valores, tamanho):
    for valor in valores:
        if not re.fullmatch(rf"[0-9]{{{tamanho}}}", valor):
            raise ValueError(f"Código IBGE inválido: {valor!r}. Esperava {tamanho} dígitos.")


def baixar_municipios_ibge(tipo, valores):
    if tipo in SUBREGIOES:
        validar_codigos(valores, SUBREGIOES[tipo])
        imediatas = set(valores)
        if tipo == "intermediarias":
            imediatas = set()
            for codigo in sorted(set(valores)):
                regioes = consultar_ibge(f"regioes-intermediarias/{codigo}/regioes-imediatas")
                codigos = [str(regiao["id"]) for regiao in regioes]
                validar_codigos(codigos, 6)
                imediatas.update(codigos)
        registros = {}
        for codigo in sorted(imediatas):
            dados = consultar_ibge(f"regioes-imediatas/{codigo}/municipios")
            registros.update(indexar_municipios_ibge(dados))
    else:
        registros = indexar_municipios_ibge(consultar_ibge("municipios"))
        if tipo == "municipios":
            validar_codigos(valores, 7)
            ausentes = sorted(set(valores) - registros.keys())
            if ausentes:
                raise ValueError(f"Municípios ausentes no retorno do IBGE: {', '.join(ausentes)}.")
            registros = {codigo: registros[codigo] for codigo in set(valores)}
        else:
            ufs = set(valores) if tipo == "ufs" else set(UF_POR_PREFIXO_IBGE.values())
            if tipo == "regiao":
                ufs = set(UFS_POR_REGIAO[valores[0]])
            ausentes = sorted(ufs - {uf for uf, _ in registros.values()})
            if ausentes:
                raise ValueError(f"UFs inválidas ou ausentes no IBGE: {', '.join(ausentes)}.")
            registros = {codigo: local for codigo, local in registros.items() if local[0] in ufs}

    municipios = defaultdict(list)
    for uf, nome in registros.values():
        municipios[uf].append(nome)
    return {uf: sorted(municipios[uf], key=chave) for uf in sorted(municipios)}


def bloco(tipo, dados, grupo=None, tipo_grupo=None):
    identificador = str(uuid4())
    return {
        "uuid": identificador,
        "type": tipo,
        "groupUuid": grupo or identificador,
        "groupType": tipo_grupo or tipo,
        "payload": dados,
    }


def seletor(titulo, opcoes, oculto=False):
    blocos = [bloco("TITLE", {"html": escape(titulo), "isHidden": oculto}, tipo_grupo="QUESTION")]
    grupo = str(uuid4())
    for indice, texto in enumerate(opcoes):
        blocos.append(bloco("DROPDOWN_OPTION", {
            "text": texto,
            "index": indice,
            "isFirst": indice == 0,
            "isLast": indice == len(opcoes) - 1,
            "isHidden": oculto,
            "isRequired": True,
        }, grupo, "DROPDOWN"))
    return blocos


def regra_municipal(grupo_uf, uuid_opcao_uf, grupos_municipio):
    return bloco("CONDITIONAL_LOGIC", {
        "logicalOperator": "AND",
        "conditionals": [{
            "uuid": str(uuid4()),
            "type": "SINGLE",
            "payload": {
                "field": {
                    "uuid": grupo_uf,
                    "type": "INPUT_FIELD",
                    "questionType": "DROPDOWN",
                    "blockGroupUuid": grupo_uf,
                    "title": "UF",
                },
                "comparison": "IS",
                "value": uuid_opcao_uf,
            },
        }],
        "actions": [{
            "uuid": str(uuid4()),
            "type": "SHOW_BLOCKS",
            "payload": {"showBlocks": grupos_municipio},
        }],
    })


def montar_formulario(titulo, municipios):
    titulo_bloco = bloco("FORM_TITLE", {"title": titulo, "html": escape(titulo)}, tipo_grupo="TEXT")
    seletor_ufs = seletor("UF", list(municipios))
    blocos = [titulo_bloco, *seletor_ufs]
    for opcao in seletor_ufs[1:]:
        sigla = opcao["payload"]["text"]
        pergunta = seletor(f"Município - {sigla}", municipios[sigla], oculto=True)
        blocos.extend(pergunta)
        blocos.append(regra_municipal(
            opcao["groupUuid"], opcao["uuid"], [pergunta[0]["groupUuid"], pergunta[1]["groupUuid"]],
        ))
    return {
        "status": "DRAFT",
        "settings": {"language": "pt-BR"},
        "blocks": blocos,
    }


def obter_chave_tally():
    chave_api = os.environ.get("TALLY_API_KEY", "").strip()
    if not chave_api:
        raise ValueError("Defina a variável de ambiente TALLY_API_KEY.")
    return chave_api


def criar_rascunho(conteudo, chave_api):
    requisicao = Request(
        "https://api.tally.so/forms",
        data=conteudo.encode("utf-8"),
        headers={
            "Authorization": f"Bearer {chave_api}",
            "Content-Type": "application/json",
            "User-Agent": "censo-territorial-modelo",
        },
        method="POST",
    )
    with urlopen(requisicao, timeout=90) as resposta:
        return json.load(resposta)["id"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalogo", type=Path, nargs="?", help="CSV com um recorte de municípios.")
    origem = parser.add_mutually_exclusive_group()
    origem.add_argument("--ibge", action="store_const", const="nacional", dest="nacional",
                        help="Consulta a lista nacional do IBGE.")
    origem.add_argument("--regiao", type=str.upper, choices=UFS_POR_REGIAO,
                        help="Seleciona uma das cinco Grandes Regiões do IBGE.")
    origem.add_argument("--ufs", nargs="+", type=str.upper, choices=sorted(UF_POR_PREFIXO_IBGE.values()),
                        help="Seleciona uma ou mais UFs, por exemplo CE PI.")
    origem.add_argument("--imediatas", nargs="+", metavar="CODIGO",
                        help="Seleciona uma ou mais Regiões Geográficas Imediatas.")
    origem.add_argument("--intermediarias", nargs="+", metavar="CODIGO",
                        help="Seleciona uma ou mais Regiões Geográficas Intermediárias.")
    origem.add_argument("--municipios", nargs="+", metavar="CODIGO",
                        help="Seleciona municípios específicos pelo código IBGE.")
    parser.add_argument("--titulo")
    saida = parser.add_mutually_exclusive_group()
    saida.add_argument("--criar-rascunho", action="store_true",
                       help="Cria um novo rascunho no Tally usando TALLY_API_KEY.")
    saida.add_argument("--somente-json", action="store_true",
                       help="Exibe o JSON localmente, inclusive para um script baixado no site.")
    args = parser.parse_args()
    recortes = {
        "nacional": [] if args.nacional else None,
        "regiao": [args.regiao] if args.regiao else None,
        "ufs": args.ufs,
        "imediatas": args.imediatas,
        "intermediarias": args.intermediarias,
        "municipios": args.municipios,
    }
    recorte = next(((tipo, valores) for tipo, valores in recortes.items() if valores is not None), None)
    if args.catalogo and recorte:
        parser.error("Informe um catálogo CSV ou um recorte do IBGE.")
    if not args.catalogo and not recorte and not RECORTE_PREDEFINIDO:
        parser.error("Informe um catálogo CSV ou um recorte do IBGE.")
    criar = args.criar_rascunho or bool(RECORTE_PREDEFINIDO and not args.somente_json)
    titulo = args.titulo or (RECORTE_PREDEFINIDO or {}).get("titulo") or "Pesquisa territorial"
    try:
        chave_api = obter_chave_tally() if criar else None
        if args.catalogo:
            municipios = ler_municipios(args.catalogo)
        else:
            if recorte is None:
                recorte = (RECORTE_PREDEFINIDO["tipo"], RECORTE_PREDEFINIDO["valores"])
            municipios = baixar_municipios_ibge(*recorte)
        conteudo = json.dumps(
            montar_formulario(titulo, municipios),
            ensure_ascii=False, indent=2,
        )
        if criar:
            identificador = criar_rascunho(conteudo, chave_api)
            print(f"Rascunho criado: https://tally.so/forms/{identificador}/edit")
        else:
            print(conteudo)
    except HTTPError as erro:
        print(f"Tally retornou HTTP {erro.code}: {erro.read().decode('utf-8', errors='replace')}",
              file=sys.stderr)
        return 1
    except (OSError, ValueError, KeyError, URLError) as erro:
        print(f"Erro: {erro}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
