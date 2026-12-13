#!/usr/bin/env python3
"""Executa o mesmo gerador de formulários disponibilizado pelo site."""

from pathlib import Path
from runpy import run_path


if __name__ == "__main__":
    arquivo = Path(__file__).resolve().parents[1] / "docs" / "gerador" / "criar_formulario.py"
    run_path(str(arquivo), run_name="__main__")
