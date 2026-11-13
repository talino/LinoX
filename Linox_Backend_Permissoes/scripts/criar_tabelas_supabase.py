"""LinoX PoC — criação controlada das 19 tabelas em PostgreSQL.

Lê somente as classes ORM do main.py. NÃO importa o app FastAPI e NÃO abre o SQLite local.
Uso: python scripts/criar_tabelas_supabase.py [--apply]
Senha recebida apenas por LINOX_DB_PASSWORD; não imprime credenciais.
"""
import argparse
import ast
import os
from pathlib import Path

from sqlalchemy import (
    Boolean, ForeignKey, Integer, LargeBinary, String, Text,
    UniqueConstraint, create_engine, inspect, text,
)
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.schema import CreateTable
from sqlalchemy.engine import URL

PROJECT_USER = 'postgres.jrqsksfzdyfdrlsgfwuw'
PROJECT_HOST = 'aws-0-us-east-1.pooler.supabase.com'
EXPECTED_TABLES = 19


def load_models():
    backend = Path(__file__).resolve().parents[1]
    main_file = backend / 'app' / 'main.py'
    tree = ast.parse(main_file.read_text(encoding='utf-8-sig'))
    class_nodes = [node for node in tree.body if isinstance(node, ast.ClassDef)
                   and (node.name == 'Base' or any(
                       isinstance(base, ast.Name) and base.id == 'Base' for base in node.bases))]
    # Recria exclusivamente as declarações de classe; ignora rotas, startup e create_all do app.
    module = ast.fix_missing_locations(ast.Module(body=class_nodes, type_ignores=[]))
    names = dict(DeclarativeBase=DeclarativeBase, Mapped=Mapped, mapped_column=mapped_column,
                 Boolean=Boolean, ForeignKey=ForeignKey, Integer=Integer,
                 LargeBinary=LargeBinary, String=String, Text=Text,
                 UniqueConstraint=UniqueConstraint, text=text)
    exec(compile(module, str(main_file), 'exec'), names)
    metadata = names['Base'].metadata
    if len(metadata.tables) != EXPECTED_TABLES:
        raise RuntimeError(f'Esperadas {EXPECTED_TABLES} tabelas; encontradas {len(metadata.tables)}. Cancelado.')
    for table in metadata.sorted_tables:
        str(CreateTable(table).compile(dialect=postgresql.dialect()))
    return metadata


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--apply', action='store_true', help='criar tabelas APENAS se public estiver vazio')
    args = parser.parse_args()
    metadata = load_models()
    print(f'OK: {len(metadata.tables)} modelos SQLAlchemy compilados para PostgreSQL.')
    if not args.apply:
        print('MODO LEITURA: nenhum banco foi acessado ou alterado.')
        print('Para conectar e criar tabelas em banco vazio: execute com --apply.')
        return

    password = os.environ.get('LINOX_DB_PASSWORD')
    if not password:
        raise SystemExit('ERRO: informe LINOX_DB_PASSWORD temporariamente no PowerShell.')
    url = URL.create('postgresql+psycopg', username=PROJECT_USER, password=password,
                     host=PROJECT_HOST, port=5432, database='postgres')
    engine = create_engine(url, connect_args={'sslmode': 'require', 'connect_timeout': 12},
                           pool_pre_ping=True)
    try:
        with engine.connect() as conn:
            print('CONEXAO OK:', conn.execute(text('SELECT 1')).scalar())
            existing = inspect(conn).get_table_names(schema='public')
            if existing:
                print('CANCELADO: ja existem tabelas no schema public:', ', '.join(existing))
                print('Nenhuma tabela foi criada. Precisamos avaliar o banco antes de continuar.')
                return
        confirm = input('Schema public vazio. Para CRIAR as 19 tabelas digite CRIAR: ').strip()
        if confirm != 'CRIAR':
            print('Cancelado pelo usuario. Nenhuma tabela foi criada.')
            return
        with engine.begin() as conn:
            existing = inspect(conn).get_table_names(schema='public')
            if existing:
                raise RuntimeError('Schema public deixou de estar vazio; operacao cancelada.')
            metadata.create_all(bind=conn, checkfirst=True)
        with engine.connect() as conn:
            created = set(inspect(conn).get_table_names(schema='public'))
        expected = set(metadata.tables)
        missing = expected - created
        if missing:
            raise RuntimeError('Tabelas ausentes: ' + ', '.join(sorted(missing)))
        print(f'SUCESSO: {len(expected)} tabelas do LinoX verificadas no Supabase.')
        print('Nenhum usuario, pagina ou espaco foi inserido. Render e SQLite local intactos.')
    finally:
        engine.dispose()


if __name__ == '__main__':
    main()
