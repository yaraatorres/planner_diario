"""Cria o arquivo .env com as senhas da versão local. Elas só valem neste computador.

    python banco/preparar.py
"""
import secrets
from pathlib import Path

arquivo = Path(__file__).resolve().parent.parent / ".env"
if arquivo.exists():
    print("O .env já existe; nada mudou.")
else:
    arquivo.write_text(f"POSTGRES_PASSWORD={secrets.token_hex(24)}\nJWT_SECRET={secrets.token_hex(32)}\n", encoding="utf-8")
    print("Criei o .env com senhas novas.")
