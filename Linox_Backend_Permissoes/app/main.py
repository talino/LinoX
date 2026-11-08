"""Linox permission-backed proof of concept. Not production SSO integration."""
import os
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal

import jwt
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, String, Integer, Boolean, ForeignKey, Text, select, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session, sessionmaker

DB_URL = os.environ.get('LINOX_DATABASE_URL', 'sqlite:///./linox_poc.db')
SECRET = os.environ.get('LINOX_JWT_SECRET', '')
engine = create_engine(DB_URL, connect_args={'check_same_thread': False} if DB_URL.startswith('sqlite') else {})
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase): pass
class User(Base):
    __tablename__ = 'users'
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    admin: Mapped[bool] = mapped_column(Boolean, default=False)
class Space(Base):
    __tablename__ = 'spaces'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    requester_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    ticket: Mapped[str] = mapped_column(String(100))
class Membership(Base):
    __tablename__ = 'memberships'
    __table_args__ = (UniqueConstraint('user_id', 'space_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'))
    level: Mapped[str] = mapped_column(String(20))
    ticket: Mapped[str] = mapped_column(String(100))
    manager_approved: Mapped[bool] = mapped_column(Boolean)
class Squad(Base):
    __tablename__ = 'squads'
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'))
    name: Mapped[str] = mapped_column(String(200))
class SquadMember(Base):
    __tablename__ = 'squad_members'
    __table_args__ = (UniqueConstraint('squad_id', 'user_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    squad_id: Mapped[int] = mapped_column(ForeignKey('squads.id'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    ticket: Mapped[str] = mapped_column(String(100))
class DirectorySquad(Base):
    """Snapshot of group identity from an external directory (mocked in local PoC)."""
    __tablename__ = 'directory_squads'
    id: Mapped[int] = mapped_column(primary_key=True)
    external_id: Mapped[str] = mapped_column(String(100), unique=True)
    display_name: Mapped[str] = mapped_column(String(200))
    source: Mapped[str] = mapped_column(String(40), default='DEMO')
    last_synced: Mapped[str] = mapped_column(String(40))

class DirectorySquadMember(Base):
    __tablename__ = 'directory_squad_members'
    __table_args__ = (UniqueConstraint('squad_id', 'email'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    squad_id: Mapped[int] = mapped_column(ForeignKey('directory_squads.id'))
    email: Mapped[str] = mapped_column(String(255))

class Folder(Base):
    __tablename__ = 'folders'
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey('folders.id'), nullable=True)
    name: Mapped[str] = mapped_column(String(200))
class Page(Base):
    __tablename__ = 'pages'
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'))
    folder_id: Mapped[int] = mapped_column(ForeignKey('folders.id'))
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text, default='')
    restricted: Mapped[bool] = mapped_column(Boolean, default=False)
class PageGrant(Base):
    __tablename__ = 'page_grants'
    __table_args__ = (UniqueConstraint('page_id', 'user_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    page_id: Mapped[int] = mapped_column(ForeignKey('pages.id'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))

app = FastAPI(title='Linox - Backend de permissões (PoC)')
oauth = OAuth2PasswordBearer(tokenUrl='/auth/login')

def db():
    with SessionLocal() as session: yield session

def fail(message='Acesso negado', code=403): raise HTTPException(code, message)

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    key = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 260_000)
    return salt.hex() + ':' + key.hex()

def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split(':')
        key = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 260_000)
        return hmac.compare_digest(key, bytes.fromhex(digest))
    except (ValueError, TypeError): return False

def current_user(token: str = Depends(oauth), session: Session = Depends(db)) -> User:
    try:
        if not SECRET: fail('Configure LINOX_JWT_SECRET no servidor', 503)
        data = jwt.decode(token, SECRET, algorithms=['HS256'])
        user = session.get(User, int(data['sub']))
        if user: return user
    except (jwt.PyJWTError, KeyError, ValueError): pass
    fail('Sessão inválida', 401)

def is_member(session, user, space_id, edit=False):
    if user.admin: return True
    m = session.scalar(select(Membership).where(Membership.user_id == user.id, Membership.space_id == space_id, Membership.manager_approved == True))
    return bool(m and (not edit or m.level == 'edit'))

def space_access(session, user, space_id, edit=False):
    space = session.get(Space, space_id)
    if not space: fail('Espaço inexistente', 404)
    if not is_member(session, user, space_id, edit): fail('Espaço não encontrado', 404)
    return space

def can_manage_restrictions(user, space): return user.admin or user.id == space.requester_id

def page_access(session, user, page, edit=False):
    space = space_access(session, user, page.space_id, edit)
    if page.restricted and not (can_manage_restrictions(user, space) or session.scalar(select(PageGrant).where(PageGrant.page_id == page.id, PageGrant.user_id == user.id))):
        fail('Página não encontrada', 404)

class UserIn(BaseModel):
    email: str
    password: str = Field(min_length=10)
    admin: bool = False
class SpaceIn(BaseModel):
    name: str
    requester_id: int
    ticket: str = Field(min_length=1)
class MembershipIn(BaseModel):
    user_id: int
    level: Literal['view','edit']
    ticket: str = Field(min_length=1)
    manager_approved: bool
class SquadIn(BaseModel): name: str
class SquadMemberIn(BaseModel):
    user_id: int
    ticket: str = Field(min_length=1)
class FolderIn(BaseModel):
    name: str
    parent_id: int | None = None
class PageIn(BaseModel):
    folder_id: int
    title: str
    content: str = ''
class PageUpdate(BaseModel):
    title: str
    content: str
class RestrictionIn(BaseModel):
    restricted: bool
    user_ids: list[int] = []
    ticket: str = Field(min_length=1)

def user_out(user): return {'id': user.id, 'email': user.email, 'admin': user.admin}
def space_out(space): return {'id': space.id, 'name': space.name, 'requester_id': space.requester_id}
def folder_out(folder): return {'id': folder.id, 'name': folder.name, 'parent_id': folder.parent_id}
def page_out(page): return {'id': page.id, 'folder_id': page.folder_id, 'title': page.title, 'content': page.content, 'restricted': page.restricted}

@app.post('/setup/first-admin')
def first_admin(body: UserIn, session: Session = Depends(db)):
    # Bootstrap only while there are no users; do not expose bootstrap after first account.
    if session.scalar(select(User.id).limit(1)) is not None: fail('Instalação já iniciada', 403)
    u = User(email=body.email.lower(), password_hash=hash_password(body.password), admin=True)
    session.add(u); session.commit(); session.refresh(u)
    return user_out(u)

@app.post('/auth/login')
def login(form: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(db)):
    if not SECRET: fail('Configure LINOX_JWT_SECRET no servidor', 503)
    user = session.scalar(select(User).where(User.email == form.username.lower()))
    if not user or not verify_password(form.password, user.password_hash): fail('Credenciais incorretas', 401)
    token = jwt.encode({'sub': str(user.id), 'exp': datetime.now(timezone.utc) + timedelta(hours=2)}, SECRET, algorithm='HS256')
    return {'access_token': token, 'token_type': 'bearer'}

@app.get('/auth/me')
def me(user: User = Depends(current_user)): return user_out(user)

@app.post('/admin/users')
def new_user(body: UserIn, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    if session.scalar(select(User).where(User.email == body.email.lower())): fail('E-mail já cadastrado', 409)
    new = User(email=body.email.lower(), password_hash=hash_password(body.password), admin=body.admin)
    session.add(new); session.commit(); session.refresh(new)
    return user_out(new)

@app.get('/admin/users')
def admin_list_users(user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    return [user_out(u) for u in session.scalars(select(User).order_by(User.id)).all()]

@app.get('/admin/spaces/{space_id}/members')
def admin_list_members(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    if not session.get(Space, space_id): fail('Espaço inexistente', 404)
    members = session.scalars(select(Membership).where(Membership.space_id == space_id)).all()
    return [{'user_id': m.user_id, 'email': session.get(User, m.user_id).email, 'level': m.level,
             'ticket': m.ticket, 'manager_approved': m.manager_approved} for m in members]

@app.get('/admin/spaces/{space_id}/squads')
def admin_list_squads(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    if not session.get(Space, space_id): fail('Espaço inexistente', 404)
    squads = session.scalars(select(Squad).where(Squad.space_id == space_id)).all()
    return [{'id': sq.id, 'name': sq.name, 'space_id': sq.space_id,
             'members': [{'user_id': sm.user_id, 'email': session.get(User, sm.user_id).email, 'ticket': sm.ticket}
                         for sm in session.scalars(select(SquadMember).where(SquadMember.squad_id == sq.id)).all()]}
            for sq in squads]

@app.post('/admin/spaces')
def new_space(body: SpaceIn, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    if not session.get(User, body.requester_id): fail('Solicitante não encontrado', 404)
    sp = Space(**body.model_dump()); session.add(sp); session.flush()
    # The space requester is linked but membership must still be authorized by ticket/manager.
    session.commit(); session.refresh(sp)
    return space_out(sp)

@app.get('/spaces')
def list_spaces(user: User = Depends(current_user), session: Session = Depends(db)):
    stmt = select(Space) if user.admin else select(Space).join(Membership).where(Membership.user_id == user.id, Membership.manager_approved == True)
    return [space_out(s) for s in session.scalars(stmt).all()]

@app.get('/spaces/{space_id}/permissions')
def space_permissions(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    space = space_access(session, user, space_id)
    return {
        'space_id': space_id,
        'can_view': True,
        'can_edit': is_member(session, user, space_id, edit=True),
        'can_manage_restrictions': can_manage_restrictions(user, space),
        'admin': user.admin
    }

@app.post('/admin/spaces/{space_id}/members')
def add_member(space_id: int, body: MembershipIn, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    space = session.get(Space, space_id)
    if not space or not session.get(User, body.user_id): fail('Espaço ou usuário inexistente', 404)
    if not body.manager_approved: fail('Aprovação gerencial obrigatória', 400)
    m = session.scalar(select(Membership).where(Membership.user_id == body.user_id, Membership.space_id == space_id))
    if m:
        m.level, m.ticket, m.manager_approved = body.level, body.ticket, True
    else: session.add(Membership(space_id=space_id, **body.model_dump()))
    session.commit()
    return {'ok': True}

# The legacy manual squad endpoints are permanently blocked in this PoC.
# No administrator may edit identity-provider memberships inside Linox.
@app.post('/admin/spaces/{space_id}/squads')
def new_squad(space_id: int, body: SquadIn, user: User = Depends(current_user)):
    if not user.admin: fail()
    fail('Squads são administradas no diretório corporativo, não no Linox', 403)

@app.post('/admin/squads/{squad_id}/members')
def join_squad(squad_id: int, body: SquadMemberIn, user: User = Depends(current_user)):
    if not user.admin: fail()
    fail('Integrantes são administrados no diretório corporativo, não no Linox', 403)

# Synthetic fixture, not a Microsoft Graph connection. Never use actual company data here.
DEMO_DIRECTORY = (
    ('00000000-0000-4000-8000-000000000101', 'Squad Engenharia (Demonstração)', ('ana@companhia.exemplo', 'bruno@companhia.exemplo')),
    ('00000000-0000-4000-8000-000000000102', 'Squad Produtos (Demonstração)', ('carla@companhia.exemplo',)),
    ('00000000-0000-4000-8000-000000000103', 'Squad Operações (Demonstração)', ('diego@companhia.exemplo', 'elisa@companhia.exemplo')),
)

def directory_out(session: Session, squad: DirectorySquad):
    emails = session.scalars(select(DirectorySquadMember.email).where(DirectorySquadMember.squad_id == squad.id).order_by(DirectorySquadMember.email)).all()
    return {'id': squad.id, 'external_id': squad.external_id, 'name': squad.display_name,
            'source': squad.source, 'last_synced': squad.last_synced, 'members': list(emails)}

@app.get('/admin/identity/squads')
def directory_squads(user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    rows = session.scalars(select(DirectorySquad).order_by(DirectorySquad.display_name)).all()
    return [directory_out(session, sq) for sq in rows]

@app.post('/admin/identity/sync-demo')
def sync_directory_demo(user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    for external_id, name, emails in DEMO_DIRECTORY:
        squad = session.scalar(select(DirectorySquad).where(DirectorySquad.external_id == external_id))
        if squad is None:
            squad = DirectorySquad(external_id=external_id, display_name=name, source='DEMO', last_synced=now)
            session.add(squad); session.flush()
        else:
            squad.display_name = name
            squad.source = 'DEMO'
            squad.last_synced = now
        existing = session.scalars(select(DirectorySquadMember).where(DirectorySquadMember.squad_id == squad.id)).all()
        for entry in existing:
            if entry.email not in emails: session.delete(entry)
        current = {entry.email for entry in existing}
        for email in emails:
            if email not in current: session.add(DirectorySquadMember(squad_id=squad.id, email=email))
    session.commit()
    return {'ok': True, 'count': len(DEMO_DIRECTORY), 'source': 'DEMO', 'synced_at': now}

@app.get('/spaces/{space_id}/tree')
def tree(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    space_access(session, user, space_id)
    folders = session.scalars(select(Folder).where(Folder.space_id == space_id)).all()
    pages = session.scalars(select(Page).where(Page.space_id == space_id)).all()
    visible = []
    for p in pages:
        try: page_access(session, user, p)
        except HTTPException: continue
        visible.append(page_out(p))
    return {'space_id': space_id, 'folders': [folder_out(f) for f in folders], 'pages': visible}

@app.post('/spaces/{space_id}/folders')
def create_folder(space_id: int, body: FolderIn, user: User = Depends(current_user), session: Session = Depends(db)):
    space_access(session, user, space_id, edit=True)
    if body.parent_id:
        parent = session.get(Folder, body.parent_id)
        if not parent or parent.space_id != space_id: fail('Pasta pai inválida', 400)
    folder = Folder(space_id=space_id, **body.model_dump())
    session.add(folder); session.commit(); session.refresh(folder)
    return folder_out(folder)

@app.post('/spaces/{space_id}/pages')
def create_page(space_id: int, body: PageIn, user: User = Depends(current_user), session: Session = Depends(db)):
    space_access(session, user, space_id, edit=True)
    folder = session.get(Folder, body.folder_id)
    if not folder or folder.space_id != space_id: fail('Pasta inválida', 400)
    page = Page(space_id=space_id, **body.model_dump())
    session.add(page); session.commit(); session.refresh(page)
    return page_out(page)

@app.get('/pages/{page_id}')
def get_page(page_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page)
    return page_out(page)

@app.put('/pages/{page_id}')
def edit_page(page_id: int, body: PageUpdate, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page, edit=True)
    page.title, page.content = body.title, body.content
    session.commit(); return page_out(page)

@app.put('/pages/{page_id}/restrictions')
def restrict_page(page_id: int, body: RestrictionIn, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    space = space_access(session, user, page.space_id)
    if not can_manage_restrictions(user, space): fail('Apenas solicitante ou administrador pode restringir páginas')
    for target in body.user_ids:
        if not session.get(User, target) or not is_member(session, session.get(User, target), page.space_id):
            fail('Usuário não autorizado ao espaço', 400)
    page.restricted = body.restricted
    for grant in session.scalars(select(PageGrant).where(PageGrant.page_id == page_id)).all(): session.delete(grant)
    if body.restricted:
        for target in set(body.user_ids): session.add(PageGrant(page_id=page_id, user_id=target))
    session.commit(); return {'ok': True, 'restricted': page.restricted}

Base.metadata.create_all(engine)
