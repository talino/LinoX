"""LinoX: valida os 19 modelos ORM de forma isolada (sem conexao com banco)."""
import ast
from pathlib import Path
from sqlalchemy import String, Integer, Boolean, ForeignKey, Text, LargeBinary, UniqueConstraint, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

source = Path(__file__).resolve().parents[1] / 'app' / 'main.py'
module = ast.parse(source.read_text(encoding='utf-8-sig'))
classes = [n for n in module.body if isinstance(n, ast.ClassDef) and (
    n.name == 'Base' or any(
        isinstance(entry, ast.Assign) and
        any(isinstance(target, ast.Name) and target.id == '__tablename__' for target in entry.targets)
        for entry in n.body
    )
)]
ns = {'String': String, 'Integer': Integer, 'Boolean': Boolean,
      'ForeignKey': ForeignKey, 'Text': Text, 'LargeBinary': LargeBinary,
      'UniqueConstraint': UniqueConstraint, 'text': text,
      'DeclarativeBase': DeclarativeBase, 'Mapped': Mapped,
      'mapped_column': mapped_column}
code = compile(ast.fix_missing_locations(ast.Module(body=classes, type_ignores=[])), str(source), 'exec')
exec(code, ns)
Base = ns['Base']
assert len(Base.metadata.tables) == 19, f'Esperadas 19, encontradas {len(Base.metadata.tables)}'
for table in Base.metadata.sorted_tables:
    sql = str(CreateTable(table).compile(dialect=postgresql.dialect()))
    assert 'CREATE TABLE' in sql
    print('OK', table.name)
print('VALIDACAO POSTGRESQL CONCLUIDA: 19 TABELAS. Nenhum banco foi alterado.')
