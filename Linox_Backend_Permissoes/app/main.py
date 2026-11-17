"""Linox permission-backed proof of concept. Not production SSO integration."""
import os
import hashlib
import hmac
import secrets
import asyncio
from urllib.parse import quote
from fastapi.responses import StreamingResponse
from sqlalchemy import delete
from datetime import date, datetime, timedelta, timezone
from io import BytesIO
from zipfile import ZipFile, BadZipFile
from pathlib import PurePath
from typing import Literal

import jwt
from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Response, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, String, Integer, Boolean, ForeignKey, Text, LargeBinary, select, func, UniqueConstraint, inspect, text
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
class BrowserSession(Base):
    """Opaque browser session; only a SHA-256 digest is stored in SQLite."""
    __tablename__ = 'browser_sessions'
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
    token_digest: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[str] = mapped_column(String(40))

class Space(Base):
    __tablename__ = 'spaces'
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    requester_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    ticket: Mapped[str] = mapped_column(String(100))
    deleted_at: Mapped[str | None] = mapped_column(String(40), nullable=True, default=None)
    deleted_by: Mapped[int | None] = mapped_column(Integer, nullable=True, default=None)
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
    deleted_at: Mapped[str | None] = mapped_column(String(40), nullable=True, default=None)
    deleted_by: Mapped[int | None] = mapped_column(Integer, nullable=True, default=None)
class Page(Base):
    __tablename__ = 'pages'
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'))
    folder_id: Mapped[int] = mapped_column(ForeignKey('folders.id'))
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text, default='')
    restricted: Mapped[bool] = mapped_column(Boolean, default=False)
    deleted_at: Mapped[str | None] = mapped_column(String(40), nullable=True, default=None)
    deleted_by: Mapped[int | None] = mapped_column(Integer, nullable=True, default=None)
class PageVersion(Base):
    """Immutable page snapshot. Historical pages are not auto-migrated: first edit captures baseline."""
    __tablename__ = 'page_versions'
    __table_args__ = (UniqueConstraint('page_id', 'version_number'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    page_id: Mapped[int] = mapped_column(ForeignKey('pages.id'), index=True)
    version_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text)
    author_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    created_at: Mapped[str] = mapped_column(String(40))
    operation: Mapped[str] = mapped_column(String(20))

class RecentPage(Base):
    """Histórico individual de acessos; não armazena conteúdo das páginas."""
    __tablename__ = 'recent_pages'
    __table_args__ = (UniqueConstraint('user_id', 'page_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
    page_id: Mapped[int] = mapped_column(ForeignKey('pages.id'), index=True)
    viewed_at: Mapped[str] = mapped_column(String(40), index=True)

class PageAttachment(Base):
    __tablename__ = 'page_attachments'
    id: Mapped[int] = mapped_column(primary_key=True)
    page_id: Mapped[int] = mapped_column(ForeignKey('pages.id'), index=True)
    name: Mapped[str] = mapped_column(String(200))
    mime_type: Mapped[str] = mapped_column(String(100))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    size: Mapped[int] = mapped_column(Integer)
    uploaded_by: Mapped[int] = mapped_column(ForeignKey('users.id'))
    uploaded_at: Mapped[str] = mapped_column(String(40))

class AuditEvent(Base):
    __tablename__ = 'audit_events'
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[str] = mapped_column(String(40), index=True)
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    actor_email: Mapped[str] = mapped_column(String(255), default='sistema')
    action: Mapped[str] = mapped_column(String(80), index=True)
    resource: Mapped[str] = mapped_column(String(200))
    result: Mapped[str] = mapped_column(String(20))

class AuditSchedule(Base):
    __tablename__ = 'audit_schedule'
    id: Mapped[int] = mapped_column(primary_key=True)
    last_run_at: Mapped[str] = mapped_column(String(40))

class CalendarEvent(Base):
    __tablename__ = 'calendar_events'
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey('spaces.id'), index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default='')
    starts_at: Mapped[str] = mapped_column(String(40), index=True)
    ends_at: Mapped[str] = mapped_column(String(40))
    created_by: Mapped[int] = mapped_column(ForeignKey('users.id'))
    all_day: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text('false'))

class CustomTemplate(Base):
    """Corporate templates: only admins may create/change; drafts hidden from readers."""
    __tablename__ = 'custom_templates'
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(40))
    icon: Mapped[str] = mapped_column(String(20), default='📄')
    description: Mapped[str] = mapped_column(String(400), default='')
    html: Mapped[str] = mapped_column(Text, default='')
    published: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text('false'))
    created_by: Mapped[int] = mapped_column(ForeignKey('users.id'))
    updated_at: Mapped[str] = mapped_column(String(40))
    approval_status: Mapped[str] = mapped_column(String(20), default='draft', server_default='draft')
    submitted_by: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_by: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_at: Mapped[str | None] = mapped_column(String(40), nullable=True)
    review_note: Mapped[str] = mapped_column(Text, default='', server_default='')

class AppCatalogSetting(Base):
    """Admin-managed PoC catalog flags; no credentials or external connections."""
    __tablename__ = 'app_catalog_settings'
    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_by: Mapped[int | None] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[str | None] = mapped_column(String(40), nullable=True)

class PageGrant(Base):
    __tablename__ = 'page_grants'
    __table_args__ = (UniqueConstraint('page_id', 'user_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    page_id: Mapped[int] = mapped_column(ForeignKey('pages.id'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))

app = FastAPI(title='Linox - Backend de permissões (PoC)')

# Permite apenas origens HTTP(S) especificadas; nunca usar curinga com credenciais.
# O endereço do frontend Render deve ser adicionado no painel do backend
# em LINOX_ALLOWED_ORIGINS (ex.: https://linox-web-demo.onrender.com).
_linox_origins = ['http://localhost:5173', 'http://127.0.0.1:5173']
for _origin in os.environ.get('LINOX_ALLOWED_ORIGINS', '').split(','):
    _origin = _origin.strip().rstrip('/')
    if _origin.startswith('https://') and _origin not in _linox_origins:
        _linox_origins.append(_origin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_linox_origins,
    allow_credentials=True,
    allow_methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allow_headers=['Authorization', 'Content-Type'],
)

oauth = OAuth2PasswordBearer(tokenUrl='/auth/login')

# Política de retenção PoC: guarda por 90 dias e verifica vencimentos a cada 7 dias.
AUDIT_RETENTION_DAYS = 90
AUDIT_PURGE_EVERY_DAYS = 7

def audit_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec='seconds')

def audit_write(session: Session, actor_id: int | None, actor_email: str, action: str,
                resource: str, result: str = 'SUCESSO') -> None:
    session.add(AuditEvent(created_at=audit_now(), actor_id=actor_id, actor_email=actor_email[:255],
                           action=action[:80], resource=resource[:200], result=result[:20]))
    session.commit()

def purge_expired_events_if_due() -> None:
    now = datetime.now(timezone.utc)
    with SessionLocal() as session:
        schedule = session.get(AuditSchedule, 1)
        if schedule:
            previous = datetime.fromisoformat(schedule.last_run_at)
            if now - previous < timedelta(days=AUDIT_PURGE_EVERY_DAYS):
                return
        cutoff = (now - timedelta(days=AUDIT_RETENTION_DAYS)).isoformat(timespec='seconds')
        count = session.execute(delete(AuditEvent).where(AuditEvent.created_at < cutoff)).rowcount or 0
        if schedule:
            schedule.last_run_at = now.isoformat(timespec='seconds')
        else:
            session.add(AuditSchedule(id=1, last_run_at=now.isoformat(timespec='seconds')))
        session.commit()
        audit_write(session, None, 'sistema', 'RETENCAO_AUTOMATICA', f'eventos_expirados={count}')

async def audit_retention_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(purge_expired_events_if_due)
        except Exception:
            import logging
            logging.exception('Erro na limpeza periódica da auditoria do LinoX')
        await asyncio.sleep(3600)  # verifica periodicamente, elimina apenas quando completar 7 dias

@app.on_event('startup')
async def start_audit_retention() -> None:
    # Em produção: migrar agendamento para worker único / scheduler corporativo.
    app.state.audit_task = asyncio.create_task(audit_retention_loop())

@app.on_event('shutdown')
async def stop_audit_retention() -> None:
    task = getattr(app.state, 'audit_task', None)
    if task:
        task.cancel()
        try: await task
        except asyncio.CancelledError: pass

@app.middleware('http')
async def audit_mutations(request: Request, call_next):
    """Audita ações de mudança sem armazenar payload, senha, token ou conteúdo."""
    path = request.url.path
    method = request.method.upper()
    eligible = ((method in ('POST', 'PUT', 'PATCH', 'DELETE') and
                 path not in ('/auth/session', '/setup/first-admin') and
                 not path.endswith('/import-preview')) or
                (method == 'GET' and ((path.startswith('/pages/') and path.count('/') == 2) or
                                      (path.startswith('/attachments/') and path.endswith('/download')))))
    eligible = eligible and not path.startswith('/admin/audit')
    response = await call_next(request)
    if not eligible: return response
    actor_id = None; actor_email = 'desconhecido'
    auth = request.headers.get('authorization', '')
    if SECRET and auth.lower().startswith('bearer '):
        try:
            decoded = jwt.decode(auth.split(' ', 1)[1], SECRET, algorithms=['HS256'])
            actor_id = int(decoded['sub'])
        except (jwt.PyJWTError, KeyError, ValueError): pass
    if path == '/auth/login' and response.status_code < 400:
        actor_id = getattr(request.state, 'audit_user_id', None)
    if path == '/auth/logout' and actor_id is None:
        raw = request.cookies.get(SESSION_COOKIE)
        if raw:
            digest = hashlib.sha256(raw.encode()).hexdigest()
            with SessionLocal() as session:
                entry = session.scalar(select(BrowserSession).where(BrowserSession.token_digest == digest))
                if entry: actor_id = entry.user_id
    try:
        with SessionLocal() as session:
            if actor_id is not None:
                user_obj = session.get(User, actor_id)
                actor_email = user_obj.email if user_obj else 'usuario_inexistente'
            action = ('LOGIN' if path == '/auth/login' else 'LOGOUT' if path == '/auth/logout'
                      else f'{method} {request.scope.get("route").path if request.scope.get("route") else path}')
            result = 'SUCESSO' if response.status_code < 400 else 'NEGADO' if response.status_code in (401,403,404) else 'ERRO'
            audit_write(session, actor_id, actor_email, action, path, result)
    except Exception:
        import logging
        logging.exception('Falha ao registrar evento de auditoria')
    return response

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
    if not space or space.deleted_at: fail('Espaço inexistente', 404)
    if not is_member(session, user, space_id, edit): fail('Espaço não encontrado', 404)
    return space

def can_manage_restrictions(user, space): return user.admin or user.id == space.requester_id

def folder_available(session: Session, folder: Folder | None) -> bool:
    """A hidden folder hides its descendants; protects against parent cycles."""
    visited = set()
    while folder is not None:
        if folder.id in visited or folder.deleted_at:
            return False
        visited.add(folder.id)
        folder = session.get(Folder, folder.parent_id) if folder.parent_id is not None else None
    return True

def active_page(session: Session, page: Page | None) -> bool:
    return bool(page and not page.deleted_at and folder_available(session, session.get(Folder, page.folder_id)))

def admin_only(user: User):
    if not user.admin: fail('Somente administradores podem usar a lixeira', 403)


def page_access(session, user, page, edit=False):
    if not active_page(session, page): fail('Página inexistente', 404)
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
    if os.environ.get('LINOX_PUBLIC_DEMO', '').strip() == '1':
        fail('Cadastro inicial desabilitado na demonstração pública', 403)
    # Bootstrap only while there are no users; do not expose bootstrap after first account.
    if session.scalar(select(User.id).limit(1)) is not None: fail('Instalação já iniciada', 403)
    u = User(email=body.email.lower(), password_hash=hash_password(body.password), admin=True)
    session.add(u); session.commit(); session.refresh(u)
    return user_out(u)

# PoC local: the browser retains an opaque, HttpOnly session cookie (7 days).
# Short-lived access JWTs are still held ONLY in React memory.
SESSION_COOKIE = 'linox_poc_session'
SESSION_DAYS = 7

def issue_access_token(user: User) -> dict:
    access = jwt.encode({'sub': str(user.id), 'exp': datetime.now(timezone.utc) + timedelta(hours=2)}, SECRET, algorithm='HS256')
    return {'access_token': access, 'token_type': 'bearer'}

def issue_browser_cookie(response: Response, request: Request, session: Session, user: User):
    raw = secrets.token_urlsafe(48)
    digest = hashlib.sha256(raw.encode()).hexdigest()
    expires = datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)
    session.add(BrowserSession(user_id=user.id, token_digest=digest, expires_at=expires.isoformat()))
    session.commit()
    # SameSite=Lax works with Vite's same-origin /api proxy. For HTTPS deployment
    # explicitly set LINOX_COOKIE_SECURE=true behind any TLS reverse proxy.
    secure = os.environ.get('LINOX_COOKIE_SECURE', '').lower() in ('1', 'true', 'yes') or request.url.scheme == 'https'
    # Na hospedagem o frontend e a API ficam em dominios diferentes. Cookies
    # cross-site exigem Secure + SameSite=None; alguns navegadores os bloqueiam.
    public_demo = os.environ.get('LINOX_PUBLIC_DEMO', '').strip() == '1'
    response.set_cookie(key=SESSION_COOKIE, value=raw, httponly=True,
                        secure=True if public_demo else secure,
                        samesite='none' if public_demo else 'lax',
                        max_age=SESSION_DAYS * 86400,
                        path='/auth' if public_demo else '/api/auth')

def browser_session(request: Request, session: Session) -> BrowserSession:
    raw = request.cookies.get(SESSION_COOKIE)
    if not raw:
        fail('Sem sessão ativa', 401)
    digest = hashlib.sha256(raw.encode()).hexdigest()
    entry = session.scalar(select(BrowserSession).where(BrowserSession.token_digest == digest))
    if not entry or datetime.fromisoformat(entry.expires_at) <= datetime.now(timezone.utc):
        fail('Sessão expirada', 401)
    return entry

def verify_same_origin(request: Request):
    """Limit cookie-backed POST actions to trusted browser origins.

    The Vite development proxy forwards localhost:5173 -> localhost:8000, so
    comparing Origin to the backend Host incorrectly denies legitimate calls.
    A fixed allowlist keeps cross-site POST requests blocked. In deployment,
    set LINOX_ALLOWED_ORIGINS to the approved HTTPS frontend origin(s).
    """
    from urllib.parse import urlsplit

    allowed = {
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    }
    allowed.update(value.strip().rstrip('/') for value in
                   os.environ.get('LINOX_ALLOWED_ORIGINS', '').split(',') if value.strip())

    # Direct same-origin requests also remain permitted (e.g. Swagger UI).
    direct_origin = f'{request.url.scheme}://{request.headers.get("host", "")}'
    allowed.add(direct_origin.rstrip('/'))

    origin = request.headers.get('origin')
    if not origin:
        # Modern browsers send Origin on POST. If absent, require a safe
        # Fetch Metadata indicator or the API's own origin in Referer.
        site = request.headers.get('sec-fetch-site', '')
        referer = request.headers.get('referer', '')
        if site in ('same-origin', 'none'):
            return
        if referer:
            parsed = urlsplit(referer)
            if f'{parsed.scheme}://{parsed.netloc}' in allowed:
                return
        fail('Origem ausente ou não permitida', 403)

    parsed = urlsplit(origin)
    normalized = f'{parsed.scheme}://{parsed.netloc}'
    if origin.rstrip('/') not in allowed or normalized != origin.rstrip('/'):
        fail('Origem não permitida', 403)

@app.post('/auth/session')
def restore_browser_session(request: Request, session: Session = Depends(db)):
    if not SECRET: fail('Configure LINOX_JWT_SECRET no servidor', 503)
    verify_same_origin(request)
    entry = browser_session(request, session)
    user = session.get(User, entry.user_id)
    if not user: fail('Sessão inválida', 401)
    return issue_access_token(user)

@app.post('/auth/logout')
def logout_browser_session(request: Request, response: Response, session: Session = Depends(db)):
    verify_same_origin(request)
    raw = request.cookies.get(SESSION_COOKIE)
    if raw:
        digest = hashlib.sha256(raw.encode()).hexdigest()
        entry = session.scalar(select(BrowserSession).where(BrowserSession.token_digest == digest))
        if entry:
            session.delete(entry)
            session.commit()
    public_demo = os.environ.get('LINOX_PUBLIC_DEMO', '').strip() == '1'
    response.delete_cookie(key=SESSION_COOKIE,
                           path='/auth' if public_demo else '/api/auth',
                           samesite='none' if public_demo else 'lax',
                           secure=public_demo)
    return {'ok': True}

@app.post('/auth/login')
def login(request: Request, response: Response, form: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(db)):
    if not SECRET: fail('Configure LINOX_JWT_SECRET no servidor', 503)
    user = session.scalar(select(User).where(User.email == form.username.lower()))
    if not user or not verify_password(form.password, user.password_hash): fail('Credenciais incorretas', 401)
    issue_browser_cookie(response, request, session, user)
    request.state.audit_user_id = user.id
    return issue_access_token(user)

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
    if not session.get(Space, space_id) or session.get(Space, space_id).deleted_at: fail('Espaço inexistente', 404)
    members = session.scalars(select(Membership).where(Membership.space_id == space_id)).all()
    return [{'user_id': m.user_id, 'email': session.get(User, m.user_id).email, 'level': m.level,
             'ticket': m.ticket, 'manager_approved': m.manager_approved} for m in members]

@app.get('/admin/spaces/{space_id}/squads')
def admin_list_squads(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    if not user.admin: fail()
    if not session.get(Space, space_id) or session.get(Space, space_id).deleted_at: fail('Espaço inexistente', 404)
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

# LINOX_DIRECT_ASSIGN_POC_V1 — somente em laboratório; nunca habilitar sem aprovação corporativa.
# A rota NÃO consulta Helix, NÃO requer chamado e NÃO afirma aprovação gerencial.
# O esquema legado tem colunas ticket NOT NULL e manager_approved como filtro de ACL.
# Mantê-las com uma chave técnica POC e True significa apenas "vínculo ativo";
# nenhuma aprovação de gerente foi obtida, simulada ou registrada como fato.
from uuid import UUID as _LinoxUUID

class DirectSpaceAssignmentPoC(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    user_id: int = Field(ge=1)
    level: Literal['view', 'edit'] = 'edit'
    request_key: _LinoxUUID

@app.post('/admin/spaces/direct', status_code=201)
def create_direct_space_poc(body: DirectSpaceAssignmentPoC,
                            user: User = Depends(current_user),
                            session: Session = Depends(db)):
    admin_only(user)
    if os.environ.get('LINOX_ENABLE_DIRECT_ASSIGN_POC', '').strip() != '1':
        fail('Atribuição direta desabilitada neste ambiente (PoC)', 403)
    name = body.name.strip()
    if not name: fail('Nome obrigatório', 422)
    target = session.get(User, body.user_id)
    if target is None: fail('Usuário não cadastrado no LinoX', 404)
    technical_key = 'POC-DIRECT-' + str(body.request_key)
    try:
        existing = session.scalar(select(Space).where(Space.ticket == technical_key))
        if existing:
            member = session.scalar(select(Membership).where(
                Membership.user_id == body.user_id,
                Membership.space_id == existing.id))
            if (existing.deleted_at is not None or existing.requester_id != body.user_id
                    or existing.name != name or member is None or member.level != body.level):
                fail('Esta operação já foi utilizada com outros parâmetros', 409)
            return {'space': space_out(existing), 'assigned_to': target.email,
                    'level': member.level, 'created': False}
        space = Space(name=name, requester_id=target.id, ticket=technical_key)
        session.add(space)
        session.flush()  # Obtém ID na mesma transação; nada está persistido até commit.
        session.add(Membership(
            user_id=target.id, space_id=space.id, level=body.level,
            ticket=technical_key, manager_approved=True))
        session.add(AuditEvent(
            created_at=audit_now(), actor_id=user.id, actor_email=user.email[:255],
            action='ATRIBUICAO_DIRETA_POC',
            resource=f'space:{space.id};user:{target.id};level:{body.level}',
            result='SUCESSO'))
        session.commit()
        return {'space': space_out(space), 'assigned_to': target.email,
                'level': body.level, 'created': True}
    except Exception:
        session.rollback()
        raise

@app.get('/spaces')
def list_spaces(user: User = Depends(current_user), session: Session = Depends(db)):
    stmt = select(Space).where(Space.deleted_at.is_(None)) if user.admin else select(Space).join(Membership).where(Space.deleted_at.is_(None), Membership.user_id == user.id, Membership.manager_approved == True)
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
    if not space or space.deleted_at or not session.get(User, body.user_id): fail('Espaço ou usuário inexistente', 404)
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
    folders = [f for f in session.scalars(select(Folder).where(Folder.space_id == space_id)).all() if folder_available(session, f)]
    pages = session.scalars(select(Page).where(Page.space_id == space_id, Page.deleted_at.is_(None))).all()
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
        if not parent or parent.space_id != space_id or not folder_available(session, parent): fail('Pasta pai inválida', 400)
    folder = Folder(space_id=space_id, **body.model_dump())
    session.add(folder); session.commit(); session.refresh(folder)
    return folder_out(folder)

@app.post('/spaces/{space_id}/pages')
def create_page(space_id: int, body: PageIn, user: User = Depends(current_user), session: Session = Depends(db)):
    space_access(session, user, space_id, edit=True)
    folder = session.get(Folder, body.folder_id)
    if not folder or folder.space_id != space_id or not folder_available(session, folder): fail('Pasta inválida', 400)
    page = Page(space_id=space_id, **body.model_dump())
    session.add(page); session.flush()
    session.add(PageVersion(page_id=page.id, version_number=1, title=page.title,
                            content=page.content, author_id=user.id,
                            created_at=audit_now(), operation='created'))
    session.commit(); session.refresh(page)
    return page_out(page)

@app.get('/me/recent-pages')
def recent_pages(user: User = Depends(current_user), session: Session = Depends(db)):
    """Últimas 20 páginas acessíveis a este usuário. Sem vazamento entre espaços."""
    items = []
    records = session.scalars(
        select(RecentPage).where(RecentPage.user_id == user.id)
        .order_by(RecentPage.viewed_at.desc(), RecentPage.id.desc())
    ).all()
    for record in records:
        page = session.get(Page, record.page_id)
        if not page or not active_page(session, page):
            continue
        try:
            page_access(session, user, page)
        except HTTPException:
            continue
        space = session.get(Space, page.space_id)
        if not space or space.deleted_at:
            continue
        items.append({'page_id': page.id, 'title': page.title,
                      'space_id': space.id, 'space_name': space.name,
                      'folder_id': page.folder_id, 'viewed_at': record.viewed_at})
        if len(items) == 20:
            break
    return items

@app.get('/pages/{page_id}')
def get_page(page_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page)
    recent = session.scalar(select(RecentPage).where(RecentPage.user_id == user.id, RecentPage.page_id == page.id))
    if recent is None:
        recent = RecentPage(user_id=user.id, page_id=page.id, viewed_at=audit_now())
        session.add(recent)
    else:
        recent.viewed_at = audit_now()
    session.commit()
    return page_out(page)

@app.put('/pages/{page_id}')
def edit_page(page_id: int, body: PageUpdate, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page, edit=True)
    if page.title == body.title and page.content == body.content:
        return page_out(page)
    existing = session.scalars(select(PageVersion).where(PageVersion.page_id == page.id)
                               .order_by(PageVersion.version_number.desc())).first()
    if existing is None:
        # Legacy pages predate history. Preserve their existing content before any changes.
        session.add(PageVersion(page_id=page.id, version_number=1, title=page.title,
                                content=page.content, author_id=user.id,
                                created_at=audit_now(), operation='baseline'))
        next_number = 2
    else:
        next_number = existing.version_number + 1
    page.title, page.content = body.title, body.content
    session.add(PageVersion(page_id=page.id, version_number=next_number,
                            title=page.title, content=page.content,
                            author_id=user.id, created_at=audit_now(), operation='edited'))
    session.commit(); return page_out(page)

def page_version_out(item: PageVersion, session: Session, include_content: bool = False):
    author = session.get(User, item.author_id)
    data = {'id': item.id, 'page_id': item.page_id, 'version_number': item.version_number,
            'title': item.title, 'author': author.email if author else 'Usuário indisponível',
            'created_at': item.created_at, 'operation': item.operation}
    if include_content:
        data['content'] = item.content
    return data

@app.get('/pages/{page_id}/versions')
def list_page_versions(page_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page)
    versions = session.scalars(select(PageVersion).where(PageVersion.page_id == page_id)
                               .order_by(PageVersion.version_number.desc()).limit(200)).all()
    return [page_version_out(item, session) for item in versions]

@app.get('/pages/{page_id}/versions/{version_id}')
def get_page_version(page_id: int, version_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page)
    item = session.get(PageVersion, version_id)
    if not item or item.page_id != page_id: fail('Versão inexistente', 404)
    return page_version_out(item, session, include_content=True)

@app.post('/pages/{page_id}/versions/{version_id}/restore')
def restore_page_version(page_id: int, version_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    if not page: fail('Página inexistente', 404)
    page_access(session, user, page, edit=True)
    item = session.get(PageVersion, version_id)
    if not item or item.page_id != page_id: fail('Versão inexistente', 404)
    last = session.scalars(select(PageVersion).where(PageVersion.page_id == page_id)
                           .order_by(PageVersion.version_number.desc())).first()
    if last is None:
        session.add(PageVersion(page_id=page.id,version_number=1,title=page.title,
                                content=page.content,author_id=user.id,
                                created_at=audit_now(), operation='baseline'))
    page.title, page.content = item.title, item.content
    session.add(PageVersion(page_id=page.id, version_number=(last.version_number if last else 1) + 1,
                            title=item.title, content=item.content,
                            author_id=user.id, created_at=audit_now(), operation='restored'))
    audit_write(session,user.id,user.email,'RESTAURAR_VERSAO_PAGINA',f'pagina:{page_id};versao:{item.version_number}')
    session.commit()
    return page_out(page)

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


# Arquivos da PoC: armazenados no SQLite para preservar anexos na recuperação da lixeira.
# Produção: trocar por armazenamento privado de objetos, verificação de malware e auditoria.
FILE_LIMIT = 10 * 1024 * 1024
ALLOWED_ATTACHMENTS = {'.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.pdf': 'application/pdf', '.txt': 'text/plain',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}

def normalized_upload(filename: str | None, payload: bytes, for_import=False):
    name = (filename or 'arquivo').replace('\\', '/').split('/')[-1].strip()
    if not name or len(name) > 180 or any(ord(ch) < 32 for ch in name):
        fail('Nome de arquivo inválido', 400)
    suffix = PurePath(name).suffix.lower()
    allowed = {'.docx', '.xlsx', '.txt'} if for_import else set(ALLOWED_ATTACHMENTS)
    if suffix not in allowed: fail('Formato não permitido', 400)
    if len(payload) == 0 or len(payload) > FILE_LIMIT: fail('Arquivo vazio ou maior que 10 MB', 400)
    if suffix in ('.docx', '.xlsx'):
        try:
            with ZipFile(BytesIO(payload)) as z:
                entries = z.infolist()
                # limites extras contra decompression bomb; inclusive para importações de Office.
                if len(entries) > 2000 or sum(i.file_size for i in entries) > 40 * 1024 * 1024:
                    fail('Documento Office muito complexo ou grande', 400)
                names = {i.filename for i in entries}
                required = 'word/document.xml' if suffix == '.docx' else 'xl/workbook.xml'
                if required not in names: fail('Arquivo Office inválido', 400)
        except (BadZipFile, ValueError): fail('Arquivo Office inválido', 400)
    if suffix == '.pdf' and not payload.startswith(b'%PDF-'): fail('PDF inválido', 400)
    if suffix == '.png' and not payload.startswith(b'\x89PNG\r\n\x1a\n'): fail('Imagem PNG inválida', 400)
    if suffix in ('.jpg','.jpeg') and not payload.startswith(b'\xff\xd8\xff'): fail('Imagem JPEG inválida', 400)
    if suffix == '.txt':
        try: payload.decode('utf-8-sig')
        except UnicodeDecodeError: fail('Arquivo TXT deve estar em UTF-8', 400)
    return name, suffix

async def bounded_file(upload: UploadFile):
    content = await upload.read(FILE_LIMIT + 1)
    await upload.close()
    return content

def attachment_public(item: PageAttachment):
    return {'id': item.id, 'name': item.name, 'mime_type': item.mime_type,
            'size': item.size, 'uploaded_at': item.uploaded_at, 'uploaded_by': item.uploaded_by}

@app.get('/pages/{page_id}/attachments')
def attachments(page_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    page_access(session, user, page)
    rows = session.scalars(select(PageAttachment).where(PageAttachment.page_id == page_id).order_by(PageAttachment.id.desc())).all()
    return [attachment_public(row) for row in rows]

@app.post('/pages/{page_id}/attachments')
async def upload_attachment(page_id: int, file: UploadFile = File(...), user: User = Depends(current_user), session: Session = Depends(db)):
    page = session.get(Page, page_id)
    page_access(session, user, page, edit=True)
    content = await bounded_file(file)
    name, suffix = normalized_upload(file.filename, content)
    record = PageAttachment(page_id=page_id, name=name, mime_type=ALLOWED_ATTACHMENTS[suffix],
                            data=content, size=len(content), uploaded_by=user.id,
                            uploaded_at=datetime.now(timezone.utc).isoformat(timespec='seconds'))
    session.add(record); session.commit(); session.refresh(record)
    return attachment_public(record)

@app.get('/attachments/{attachment_id}/download')
def download_attachment(attachment_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    record = session.get(PageAttachment, attachment_id)
    if not record: fail('Anexo inexistente', 404)
    page_access(session, user, session.get(Page, record.page_id))
    # Não usar URL pública: o arquivo só sai após autorização baseada na página.
    from urllib.parse import quote
    headers = {'Content-Disposition': "attachment; filename*=UTF-8''" + quote(record.name),
               'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'}
    return Response(content=record.data, media_type='application/octet-stream', headers=headers)

def markdown_escape(value):
    return str(value if value is not None else '').replace('\r', ' ').replace('\n', '<br>').replace('|', '\\|').strip()

def table_to_markdown(rows):
    if not rows: return ''
    cells = [list(r) for r in rows]
    cols = max(len(r) for r in cells)
    cols = min(cols, 30)
    def line(row): return '| ' + ' | '.join(markdown_escape((row[i] if i < len(row) else '')) for i in range(cols)) + ' |'
    return '\n'.join([line(cells[0]), '| ' + ' | '.join(['---'] * cols) + ' |'] + [line(r) for r in cells[1:]])

def extract_office_markdown(name, suffix, data):
    if suffix == '.txt': return data.decode('utf-8-sig')
    if suffix == '.docx':
        from docx import Document
        try: document = Document(BytesIO(data))
        except Exception: fail('Não foi possível ler o Word', 400)
        lines = []
        for child in document.element.body:
            tag = child.tag.rsplit('}', 1)[-1]
            if tag == 'p':
                from docx.text.paragraph import Paragraph
                p = Paragraph(child, document)
                value = p.text.strip()
                if not value: continue
                style = p.style.name.lower() if p.style else ''
                if style.startswith('heading') or style.startswith('título'):
                    digits = ''.join(ch for ch in style if ch.isdigit())
                    level = max(1, min(int(digits or '2'), 6))
                    lines.append('#' * level + ' ' + value)
                else: lines.append(value)
            elif tag == 'tbl':
                from docx.table import Table
                table = Table(child, document)
                rows = [[cell.text for cell in row.cells] for row in table.rows[:500]]
                if rows: lines.append(table_to_markdown(rows))
        return '\n\n'.join(lines).strip()
    from openpyxl import load_workbook
    try: workbook = load_workbook(BytesIO(data), read_only=True, data_only=True)
    except Exception: fail('Não foi possível ler o Excel', 400)
    chunks = []
    try:
        for sheet in workbook.worksheets[:10]:
            rows = []
            for idx, row in enumerate(sheet.iter_rows(values_only=True)):
                if idx >= 500: break
                cells = list(row[:30]); rows.append(cells)
            while rows and all(c is None for c in rows[-1]): rows.pop()
            if rows: chunks.append('## ' + sheet.title + '\n\n' + table_to_markdown(rows))
    finally: workbook.close()
    return '\n\n'.join(chunks)

@app.post('/spaces/{space_id}/import-preview')
async def import_preview(space_id: int, file: UploadFile = File(...), user: User = Depends(current_user), session: Session = Depends(db)):
    space_access(session, user, space_id, edit=True)
    content = await bounded_file(file)
    name, suffix = normalized_upload(file.filename, content, for_import=True)
    try: markdown = extract_office_markdown(name, suffix, content)
    except HTTPException: raise
    except Exception: fail('Não foi possível importar este documento', 400)
    if len(markdown) > 400_000: fail('Documento excede o limite de texto da PoC', 400)
    return {'filename': name, 'markdown': markdown, 'characters': len(markdown)}

# Exclusão lógica: preserva os IDs, conteúdo, permissões e hierarquia no banco.
@app.delete('/admin/pages/{page_id}')
def trash_page(page_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    page = session.get(Page, page_id)
    if not page or page.deleted_at or not active_page(session, page): fail('Página não encontrada', 404)
    space_access(session, user, page.space_id)
    page.deleted_at = datetime.now(timezone.utc).isoformat(timespec='seconds')
    page.deleted_by = user.id
    session.commit()
    return {'ok': True, 'kind': 'page', 'id': page_id}

@app.delete('/admin/folders/{folder_id}')
def trash_folder(folder_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    folder = session.get(Folder, folder_id)
    if not folder or not folder_available(session, folder): fail('Pasta não encontrada', 404)
    space_access(session, user, folder.space_id)
    folder.deleted_at = datetime.now(timezone.utc).isoformat(timespec='seconds')
    folder.deleted_by = user.id
    session.commit()
    return {'ok': True, 'kind': 'folder', 'id': folder_id}

@app.delete('/admin/spaces/{space_id}')
def trash_space(space_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    space = space_access(session, user, space_id)
    space.deleted_at = datetime.now(timezone.utc).isoformat(timespec='seconds')
    space.deleted_by = user.id
    session.commit()
    return {'ok': True, 'kind': 'space', 'id': space_id}

@app.get('/admin/trash')
def admin_trash(user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    items = []
    for space in session.scalars(select(Space).where(Space.deleted_at.is_not(None))).all():
        items.append({'kind': 'space', 'id': space.id, 'name': space.name, 'space_id': space.id,
                      'deleted_at': space.deleted_at, 'deleted_by': space.deleted_by})
    for folder in session.scalars(select(Folder).where(Folder.deleted_at.is_not(None))).all():
        items.append({'kind': 'folder', 'id': folder.id, 'name': folder.name, 'space_id': folder.space_id,
                      'deleted_at': folder.deleted_at, 'deleted_by': folder.deleted_by})
    for page in session.scalars(select(Page).where(Page.deleted_at.is_not(None))).all():
        items.append({'kind': 'page', 'id': page.id, 'name': page.title, 'space_id': page.space_id,
                      'deleted_at': page.deleted_at, 'deleted_by': page.deleted_by})
    return sorted(items, key=lambda item: item['deleted_at'], reverse=True)

@app.post('/admin/trash/{kind}/{item_id}/restore')
def restore_from_trash(kind: Literal['space', 'folder', 'page'], item_id: int,
                       user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    model = {'space': Space, 'folder': Folder, 'page': Page}[kind]
    item = session.get(model, item_id)
    if not item or not item.deleted_at: fail('Item não encontrado na lixeira', 404)
    if kind == 'folder':
        parent = session.get(Folder, item.parent_id) if item.parent_id is not None else None
        if not folder_available(session, parent) or session.get(Space, item.space_id).deleted_at:
            fail('Restaure antes o espaço ou a pasta pai', 409)
    if kind == 'page':
        if session.get(Space, item.space_id).deleted_at or not folder_available(session, session.get(Folder, item.folder_id)):
            fail('Restaure antes o espaço ou a pasta da página', 409)
    item.deleted_at = None
    item.deleted_by = None
    session.commit()
    return {'ok': True, 'kind': kind, 'id': item_id}

# Auditoria: administradores apenas; listagem paginada, filtro e exportação xlsx.
def audit_filters(stmt, after: str | None, before: str | None, action: str | None,
                  actor: str | None, result: str | None):
    if after:
        try: datetime.fromisoformat(after)
        except ValueError: fail('Data inicial inválida', 422)
        stmt = stmt.where(AuditEvent.created_at >= after)
    if before:
        try: datetime.fromisoformat(before)
        except ValueError: fail('Data final inválida', 422)
        stmt = stmt.where(AuditEvent.created_at <= before + 'T23:59:59' if len(before)==10 else AuditEvent.created_at <= before)
    if action: stmt = stmt.where(AuditEvent.action.contains(action[:80]))
    if actor: stmt = stmt.where(AuditEvent.actor_email.contains(actor[:120]))
    if result: stmt = stmt.where(AuditEvent.result == result)
    return stmt

@app.get('/admin/audit/events')
def admin_audit_events(after: str | None = None, before: str | None = None,
                       action: str | None = None, actor: str | None = None,
                       result: str | None = None, limit: int = 100, offset: int = 0,
                       user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    if not 1 <= limit <= 200 or offset < 0: fail('Paginação inválida', 422)
    stmt = audit_filters(select(AuditEvent), after, before, action, actor, result)
    rows = session.scalars(stmt.order_by(AuditEvent.id.desc()).offset(offset).limit(limit)).all()
    total = session.scalar(audit_filters(select(func.count()).select_from(AuditEvent), after, before, action, actor, result)) or 0
    return {'total': total, 'items': [{'id':r.id, 'created_at':r.created_at, 'actor_email':r.actor_email,
                       'action':r.action, 'resource':r.resource, 'result':r.result} for r in rows],
            'limit': limit, 'offset': offset, 'retention_days': AUDIT_RETENTION_DAYS,
            'cleanup_every_days': AUDIT_PURGE_EVERY_DAYS}

def spreadsheet_safe(value):
    v = str(value if value is not None else '')
    return "'" + v if v.lstrip().startswith(('=', '+', '-', '@')) else v

@app.get('/admin/audit/export')
def admin_audit_export(after: str | None = None, before: str | None = None,
                       action: str | None = None, actor: str | None = None,
                       result: str | None = None,
                       user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    stmt = audit_filters(select(AuditEvent), after, before, action, actor, result)
    rows = session.scalars(stmt.order_by(AuditEvent.id.desc()).limit(10001)).all()
    if len(rows) > 10000: fail('Limite de exportação: 10 mil eventos. Refine os filtros.', 422)
    wb = Workbook(); sheet = wb.active; sheet.title = 'Auditoria LinoX'
    sheet.append(['ID', 'Data UTC', 'Usuário', 'Ação', 'Recurso', 'Resultado'])
    for cell in sheet[1]:
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor='123447')
    for event in rows:
        sheet.append([event.id, event.created_at, spreadsheet_safe(event.actor_email),
                      spreadsheet_safe(event.action), spreadsheet_safe(event.resource), event.result])
    sheet.freeze_panes = 'A2'; sheet.auto_filter.ref = sheet.dimensions
    for col,width in {'A':9,'B':27,'C':40,'D':43,'E':60,'F':16}.items(): sheet.column_dimensions[col].width = width
    buffer=BytesIO(); wb.save(buffer); buffer.seek(0)
    # Exporta apenas depois da consulta autorizada, sem anexar conteúdo secreto à planilha.
    audit_write(session, user.id, user.email, 'EXPORTACAO_EXCEL', 'auditoria', 'SUCESSO')
    return StreamingResponse(buffer, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
       headers={'Content-Disposition': "attachment; filename*=UTF-8''linox_auditoria.xlsx",
                'Cache-Control':'no-store'})

# Calendário: horários UTC, autorização no backend e registro das mutações na auditoria.
class CalendarEventInput(BaseModel):
    repeat: Literal['none', 'daily', 'weekly', 'monthly'] = 'none'
    repeat_until: date | None = None
    all_day: bool = False
    space_id: int
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default='',max_length=4000)
    starts_at: datetime
    ends_at: datetime

def calendar_times(data: CalendarEventInput):
    if data.starts_at.tzinfo is None or data.ends_at.tzinfo is None:
        fail('Fuso horário obrigatório', 422)
    start=data.starts_at.astimezone(timezone.utc)
    end=data.ends_at.astimezone(timezone.utc)
    if end<=start or end-start>timedelta(days=31):fail('Intervalo de evento inválido',422)
    return start.isoformat(timespec='seconds'),end.isoformat(timespec='seconds')

def calendar_json(row: CalendarEvent,name: str):
    return {'id':row.id,'space_id':row.space_id,'space_name':name,'title':row.title,
            'description':row.description,'starts_at':row.starts_at,'ends_at':row.ends_at,'created_by':row.created_by,'all_day':bool(row.all_day)}

@app.get('/calendar/events')
def list_calendar_events(from_at: datetime,to_at:datetime,space_id:int|None=None,user:User=Depends(current_user),session:Session=Depends(db)):
    if from_at.tzinfo is None or to_at.tzinfo is None:fail('Fuso horário obrigatório',422)
    start,end=from_at.astimezone(timezone.utc),to_at.astimezone(timezone.utc)
    if end<=start or end-start>timedelta(days=70):fail('Intervalo de consulta inválido',422)
    if space_id is not None:space_access(session,user,space_id)
    stmt=select(CalendarEvent,Space.name).join(Space,CalendarEvent.space_id==Space.id).where(
        Space.deleted_at.is_(None),CalendarEvent.starts_at<end.isoformat(timespec='seconds'),
        CalendarEvent.ends_at>start.isoformat(timespec='seconds'))
    if space_id is not None:stmt=stmt.where(CalendarEvent.space_id==space_id)
    if not user.admin:
        stmt=stmt.join(Membership,Membership.space_id==Space.id).where(
            Membership.user_id==user.id,Membership.manager_approved==True)
    return [calendar_json(event,name) for event,name in session.execute(stmt.order_by(CalendarEvent.starts_at)).all()]

@app.post('/calendar/events',status_code=201)
def create_calendar_event(body:CalendarEventInput,user:User=Depends(current_user),session:Session=Depends(db)):
    space=space_access(session,user,body.space_id,edit=True)
    start,end=calendar_times(body)
    name=body.title.strip()
    if not name:fail('Título obrigatório',422)
    # Cada ocorrência recorrente é independente nesta versão da PoC.
    # Limites evitam a criação acidental de milhares de eventos.
    first=body.starts_at
    finish=body.ends_at
    if body.repeat != 'none':
        if body.repeat_until is None:fail('Informe a data final da recorrência',422)
        if body.repeat_until < first.date():fail('Data final anterior ao início',422)
        if body.repeat_until > first.date() + timedelta(days=366):fail('Recorrência limitada a um ano',422)
    occurrences=[]
    index=0
    while True:
        if body.repeat == 'daily':
            new_start=first+timedelta(days=index)
        elif body.repeat == 'weekly':
            new_start=first+timedelta(weeks=index)
        elif body.repeat == 'monthly':
            import calendar as pycalendar
            m=(first.month-1)+index
            year=first.year+m//12
            month=m%12+1
            day=min(first.day,pycalendar.monthrange(year,month)[1])
            new_start=first.replace(year=year,month=month,day=day)
        else:
            new_start=first
        if body.repeat != 'none' and new_start.date() > body.repeat_until:break
        if len(occurrences)>=100:fail('Limite de 100 ocorrências por série',422)
        new_end=new_start+(finish-first)
        occurrences.append(CalendarEvent(space_id=space.id,title=name,description=body.description,
            starts_at=new_start.astimezone(timezone.utc).isoformat(timespec='seconds'),
            ends_at=new_end.astimezone(timezone.utc).isoformat(timespec='seconds'),
            created_by=user.id,all_day=body.all_day))
        index+=1
        if body.repeat == 'none':break
    session.add_all(occurrences);session.commit()
    session.refresh(occurrences[0])
    response=calendar_json(occurrences[0],space.name)
    response['occurrences_created']=len(occurrences)
    return response

@app.put('/calendar/events/{event_id}')
def update_calendar_event(event_id:int,body:CalendarEventInput,user:User=Depends(current_user),session:Session=Depends(db)):
    row=session.get(CalendarEvent,event_id)
    if row is None:fail('Evento não encontrado',404)
    space_access(session,user,row.space_id,edit=True)
    space=space_access(session,user,body.space_id,edit=True)
    start,end=calendar_times(body)
    name=body.title.strip()
    if not name:fail('Título obrigatório',422)
    row.space_id,row.title,row.description=space.id,name,body.description
    row.starts_at,row.ends_at=start,end
    row.all_day=body.all_day
    session.commit()
    return calendar_json(row,space.name)

@app.delete('/calendar/events/{event_id}')
def delete_calendar_event(event_id:int,user:User=Depends(current_user),session:Session=Depends(db)):
    row=session.get(CalendarEvent,event_id)
    if row is None:fail('Evento não encontrado',404)
    space_access(session,user,row.space_id,edit=True)
    session.delete(row);session.commit()
    return {'ok':True}


# Templates corporativos (PoC): persistência no SQLite, rascunho e publicação administrativa.
class CustomTemplateInput(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    category: Literal['Reuniões','Projetos','Tecnologia','Operações','Pessoas'] = 'Projetos'
    icon: str = Field(default='📄', min_length=1, max_length=20)
    description: str = Field(default='', max_length=400)
    html: str = Field(min_length=1, max_length=100_000)
    # Mantido apenas por compatibilidade com clientes anteriores; a API NÃO publica por este campo.
    published: bool = False

class TemplateReviewInput(BaseModel):
    note: str = Field(default='', max_length=1000)

def template_out(item: CustomTemplate) -> dict:
    return dict(id=item.id, title=item.title, category=item.category, icon=item.icon,
                description=item.description, html=item.html, published=item.published,
                approval_status=item.approval_status, created_by=item.created_by,
                submitted_by=item.submitted_by, reviewed_by=item.reviewed_by,
                reviewed_at=item.reviewed_at, review_note=item.review_note,
                updated_at=item.updated_at, custom=True)

@app.get('/templates/custom')
def list_custom_templates(user: User = Depends(current_user), session: Session = Depends(db)):
    stmt = select(CustomTemplate)
    if not user.admin: stmt = stmt.where(CustomTemplate.published.is_(True))
    return [template_out(item) for item in session.scalars(stmt.order_by(CustomTemplate.id.desc())).all()]

@app.post('/admin/templates/custom', status_code=201)
def create_custom_template(data: CustomTemplateInput, user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    content = data.model_dump(exclude={'published'})
    item = CustomTemplate(**content, created_by=user.id, published=False,
                          approval_status='draft', updated_at=audit_now())
    session.add(item); session.commit(); session.refresh(item)
    audit_write(session,user.id,user.email,'TEMPLATE_RASCUNHO',f'template:{item.id}')
    return template_out(item)

@app.put('/admin/templates/custom/{template_id}')
def update_custom_template(template_id: int, data: CustomTemplateInput,
                           user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    item = session.get(CustomTemplate, template_id)
    if not item: fail('Template não encontrado', 404)
    if item.approval_status == 'pending': fail('Template enviado para aprovação. Aguarde a revisão.',409)
    for field,value in data.model_dump(exclude={'published'}).items(): setattr(item,field,value)
    # Uma alteração invalida a aprovação existente e retira o conteúdo do catálogo público.
    item.published = False
    item.approval_status = 'draft'
    item.submitted_by = None
    item.reviewed_by = None
    item.reviewed_at = None
    item.review_note = ''
    item.updated_at = audit_now();session.commit()
    audit_write(session,user.id,user.email,'TEMPLATE_EDITADO',f'template:{item.id}')
    return template_out(item)

@app.post('/admin/templates/custom/{template_id}/submit')
def submit_custom_template(template_id: int, user: User = Depends(current_user),session: Session=Depends(db)):
    admin_only(user)
    item=session.get(CustomTemplate,template_id)
    if not item: fail('Template não encontrado',404)
    if item.approval_status not in ('draft','rejected'): fail('Template não está em rascunho',409)
    item.approval_status='pending';item.published=False;item.submitted_by=user.id
    item.reviewed_by=None;item.reviewed_at=None;item.review_note='';item.updated_at=audit_now()
    session.commit();audit_write(session,user.id,user.email,'TEMPLATE_ENVIADO_APROVACAO',f'template:{item.id}')
    return template_out(item)

@app.post('/admin/templates/custom/{template_id}/approve')
def approve_custom_template(template_id:int,data:TemplateReviewInput,user:User=Depends(current_user),session:Session=Depends(db)):
    admin_only(user)
    item=session.get(CustomTemplate,template_id)
    if not item:fail('Template não encontrado',404)
    if item.approval_status!='pending':fail('Template não está aguardando aprovação',409)
    if item.submitted_by==user.id or item.created_by==user.id:fail('A aprovação deve ser feita por outro administrador',403)
    item.approval_status='approved';item.published=True;item.reviewed_by=user.id
    item.reviewed_at=audit_now();item.review_note=data.note;item.updated_at=audit_now()
    session.commit();audit_write(session,user.id,user.email,'TEMPLATE_APROVADO',f'template:{item.id}')
    return template_out(item)

@app.post('/admin/templates/custom/{template_id}/reject')
def reject_custom_template(template_id:int,data:TemplateReviewInput,user:User=Depends(current_user),session:Session=Depends(db)):
    admin_only(user)
    item=session.get(CustomTemplate,template_id)
    if not item:fail('Template não encontrado',404)
    if item.approval_status!='pending':fail('Template não está aguardando aprovação',409)
    if item.submitted_by==user.id or item.created_by==user.id:fail('A revisão deve ser feita por outro administrador',403)
    if not data.note.strip():fail('Informe o motivo da devolução',422)
    item.approval_status='rejected';item.published=False;item.reviewed_by=user.id
    item.reviewed_at=audit_now();item.review_note=data.note.strip();item.updated_at=audit_now()
    session.commit();audit_write(session,user.id,user.email,'TEMPLATE_REPROVADO',f'template:{item.id}')
    return template_out(item)

@app.delete('/admin/templates/custom/{template_id}')
def delete_custom_template(template_id: int, user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    item = session.get(CustomTemplate, template_id)
    if not item: fail('Template não encontrado', 404)
    session.delete(item);session.commit()
    audit_write(session,user.id,user.email,'TEMPLATE_EXCLUIDO',f'template:{template_id}')
    return {'ok': True}


Base.metadata.create_all(engine)

# Apenas para demonstração pública descartável no Render.
# Exige credenciais privadas e desabilita cadastro inicial pela rede.
@app.on_event('startup')
def linox_public_demo_bootstrap():
    if os.environ.get('LINOX_PUBLIC_DEMO', '').strip() != '1':
        return
    demo_email = os.environ.get('LINOX_DEMO_ADMIN_EMAIL', '').strip().lower()
    demo_password = os.environ.get('LINOX_DEMO_ADMIN_PASSWORD', '')
    demo_jwt = os.environ.get('LINOX_JWT_SECRET', '')
    if '@' not in demo_email or len(demo_password) < 16 or len(demo_jwt) < 48:
        raise RuntimeError('Demo pública: configure email, senha (>=16 caracteres) e JWT secret (>=48 caracteres) no Render.')
    with SessionLocal() as session:
        if session.scalar(select(User.id).limit(1)) is None:
            session.add(User(email=demo_email, password_hash=hash_password(demo_password), admin=True))
            session.commit()


# Atualização aditiva para instalações que já possuem templates personalizados.
with engine.begin() as conn:
    existing = {c['name'] for c in inspect(conn).get_columns('custom_templates')}
    additions = {
        'approval_status': "VARCHAR(20) NOT NULL DEFAULT 'draft'",
        'submitted_by': 'INTEGER', 'reviewed_by': 'INTEGER',
        'reviewed_at': 'VARCHAR(40)', 'review_note': "TEXT NOT NULL DEFAULT ''",
    }
    for col, definition in additions.items():
        if col not in existing:
            conn.execute(text(f'ALTER TABLE custom_templates ADD COLUMN {col} {definition}'))
    # Modelos publicados antes da implantação continuam disponíveis no catálogo.
    conn.execute(text("UPDATE custom_templates SET approval_status='approved' WHERE published=TRUE AND approval_status='draft'"))


# Migração aditiva: eventos antigos são considerados eventos com horário.
with engine.begin() as conn:
    if 'all_day' not in {c['name'] for c in inspect(conn).get_columns('calendar_events')}:
        conn.execute(text("ALTER TABLE calendar_events ADD COLUMN all_day BOOLEAN NOT NULL DEFAULT FALSE"))

# Migração de esquema aditiva, sem recriar tabelas ou apagar conteúdo da PoC.
with engine.begin() as conn:
    for table_name in ('spaces', 'folders', 'pages'):
        existing_columns = {col['name'] for col in inspect(conn).get_columns(table_name)}
        if 'deleted_at' not in existing_columns:
            conn.execute(text(f'ALTER TABLE {table_name} ADD COLUMN deleted_at VARCHAR(40)'))
        if 'deleted_by' not in existing_columns:
            conn.execute(text(f'ALTER TABLE {table_name} ADD COLUMN deleted_by INTEGER'))



@app.get('/search')
def search_knowledge(q: str = '', user: User = Depends(current_user), session: Session = Depends(db)):
    """Busca autorizada em espaços, pastas e páginas visíveis (PoC)."""
    needle = ' '.join(q.casefold().split())
    if len(needle) < 2:
        return []
    if len(needle) > 120:
        fail('Pesquisa muito longa', 400)
    visible_spaces = session.scalars(select(Space).where(Space.deleted_at.is_(None))).all() if user.admin else session.scalars(
        select(Space).join(Membership).where(Space.deleted_at.is_(None), Membership.user_id == user.id, Membership.manager_approved == True)
    ).all()
    results = []
    for sp in visible_spaces:
        if needle in sp.name.casefold():
            results.append({'kind': 'space', 'id': sp.id, 'space_id': sp.id, 'space_name': sp.name, 'title': sp.name, 'folder_id': None, 'excerpt': ''})
        folders = session.scalars(select(Folder).where(Folder.space_id == sp.id)).all()
        for folder in folders:
            if folder_available(session, folder) and needle in folder.name.casefold():
                results.append({'kind': 'folder', 'id': folder.id, 'space_id': sp.id, 'space_name': sp.name, 'title': folder.name, 'folder_id': folder.id, 'excerpt': ''})
        pages = session.scalars(select(Page).where(Page.space_id == sp.id, Page.deleted_at.is_(None))).all()
        for page in pages:
            if not active_page(session, page):
                continue
            try:
                page_access(session, user, page)
            except HTTPException:
                continue
            # O conteúdo pode conter HTML; o termo ainda corresponde ao texto simples.
            from html import unescape
            import re
            readable = unescape(re.sub(r'<[^>]+>', ' ', page.content or ''))
            text_match = needle in readable.casefold()
            if needle in page.title.casefold() or text_match:
                clean = ' '.join(readable.split())
                results.append({'kind': 'page', 'id': page.id, 'space_id': sp.id, 'space_name': sp.name, 'title': page.title, 'folder_id': page.folder_id, 'excerpt': clean[:130] if text_match else ''})
        if len(results) >= 50:
            break
    return results[:50]


# Catálogo de Apps da PoC: nenhum conector externo é iniciado nesta versão.
APP_CATALOG = (
    {'key':'github', 'name':'GitHub', 'description':'Planejamento de referência a repositórios e pull requests.', 'category':'Desenvolvimento', 'icon':'💻'},
    {'key':'teams', 'name':'Microsoft Teams', 'description':'Planejamento de notificações e colaboração em equipes.', 'category':'Comunicação', 'icon':'💬'},
    {'key':'onedrive', 'name':'OneDrive', 'description':'Planejamento de acesso controlado a arquivos corporativos.', 'category':'Arquivos', 'icon':'☁️'},
    {'key':'powerbi', 'name':'Power BI', 'description':'Planejamento de painéis e indicadores incorporados.', 'category':'Dados', 'icon':'📊'},
)

class AppCatalogUpdate(BaseModel):
    enabled: bool

def catalog_out(item: dict, session: Session) -> dict:
    flag = session.get(AppCatalogSetting, item['key'])
    return {**item, 'enabled': bool(flag.enabled) if flag else False, 'ready': False}

@app.get('/apps/catalog')
def list_catalog_apps(user: User = Depends(current_user), session: Session = Depends(db)):
    return [catalog_out(item, session) for item in APP_CATALOG]

@app.put('/admin/apps/catalog/{app_key}')
def update_catalog_app(app_key: str, data: AppCatalogUpdate,
                       user: User = Depends(current_user), session: Session = Depends(db)):
    admin_only(user)
    item = next((a for a in APP_CATALOG if a['key'] == app_key), None)
    if item is None: fail('App não encontrado', 404)
    flag = session.get(AppCatalogSetting, app_key)
    if flag is None:
        flag = AppCatalogSetting(key=app_key)
        session.add(flag)
    flag.enabled = data.enabled
    flag.updated_by = user.id
    flag.updated_at = audit_now()
    session.commit()
    audit_write(session, user.id, user.email, 'APP_CATALOGO_ATUALIZADO', f'app:{app_key}:habilitado={data.enabled}')
    return catalog_out(item, session)

# LinoX AI v0.4 — pesquisa de páginas com correspondência aproximada.
# PoC local, sem LLM ou conexão externa. Todas as verificações de autorização
# são efetuadas ANTES de pesquisar/retornar o conteúdo de uma página.
import difflib
import re as _linox_re
import unicodedata as _linox_unicode
from html import unescape as _linox_unescape

_LINOX_STOPWORDS = frozenset({
    'a', 'as', 'o', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'da', 'do', 'das', 'dos',
    'em', 'no', 'na', 'nos', 'nas', 'para', 'por', 'com', 'sobre', 'que', 'qual',
    'quais', 'como', 'onde', 'quando', 'eu', 'me', 'minha', 'meu', 'tem', 'ha',
    'funciona', 'funcionam', 'encontro', 'encontrar', 'preciso', 'pode', 'posso',
    'documento', 'documentos', 'pagina', 'paginas', 'linox'
})

def _linox_fold(text: str) -> str:
    normalized = _linox_unicode.normalize('NFKD', (text or '').casefold())
    normalized = ''.join(ch for ch in normalized if not _linox_unicode.combining(ch))
    return ' '.join(_linox_re.findall(r'[a-z0-9]+', normalized))

def _linox_words(text: str) -> list[str]:
    return list(dict.fromkeys(word for word in _linox_fold(text).split()
                              if len(word) >= 2 and word not in _LINOX_STOPWORDS))[:12]

def _linox_content(html_text: str) -> str:
    # Extrai texto; scripts/styles jamais devem aparecer na resposta.
    no_script = _linox_re.sub(r'<(script|style)\b[^>]*>.*?</\1>', ' ', html_text or '', flags=_linox_re.I | _linox_re.S)
    return ' '.join(_linox_unescape(_linox_re.sub(r'<[^>]*>', ' ', no_script)).split())

def _linox_match_word(word: str, candidate_words: set[str]) -> float:
    if word in candidate_words:
        return 1.0
    if len(word) < 4:
        return 0.0
    # Pequenas diferenças como 'feria' vs. 'ferias', sem depender de bibliotecas externas.
    similar = difflib.get_close_matches(word, candidate_words, n=1, cutoff=0.83)
    return 0.75 if similar else 0.0

def _linox_scored_page(query: str, page: Page) -> dict | None:
    title = _linox_fold(page.title)
    # Limite de leitura por página nesta PoC: não é um índice de busca para produção.
    content = _linox_content((page.content or '')[:100000])
    content_folded = _linox_fold(content)
    words = _linox_words(query)
    if not words:
        return None
    title_words = set(title.split())
    content_words = set(content_folded.split())
    matched = 0
    score = 0.0
    for word in words:
        t = _linox_match_word(word, title_words)
        c = _linox_match_word(word, content_words)
        if t or c:
            matched += 1
            score += (5.0 * t) + (1.0 * c)
    # Evita resultados por um único termo solto em perguntas longas.
    required = 2 if len(words) >= 3 else 1
    if matched < required:
        return None
    query_folded = _linox_fold(query)
    if query_folded and query_folded in title:
        score += 12
    elif len(words) >= 2 and all(word in title_words for word in words):
        score += 6
    # Trecho legível e contextual mesmo quando apenas o título foi encontrado.
    excerpt = ''
    if content:
        first_position = None
        for word in words:
            match = _linox_re.search(r'\b' + _linox_re.escape(word) + r'\b', content_folded)
            if match:
                first_position = match.start()
                break
        # Posição aproximada: acentos removidos podem deslocar índices.
        start = max(0, (first_position or 0) - 65)
        if start > 0:
            start = content.rfind(' ', 0, start) + 1
        excerpt = ('…' if start else '') + content[start:start + 220]
        if start + 220 < len(content):
            excerpt += '…'
    return {'score': score, 'excerpt': excerpt}

class LinoXAIQuestion(BaseModel):
    question: str = Field(min_length=2, max_length=120)

@app.post('/ai/ask', tags=['LinoX AI'])
def linox_ai_ask(body: LinoXAIQuestion,
                 user: User = Depends(current_user),
                 session: Session = Depends(db)):
    question = ' '.join(body.question.split())
    if len(question) < 2:
        fail('Pergunta muito curta', 422)
    # Obtém somente espaços autorizados para o usuário autenticado.
    visible_spaces = (session.scalars(select(Space).where(Space.deleted_at.is_(None))).all()
                      if user.admin else
                      session.scalars(select(Space).join(Membership).where(
                          Space.deleted_at.is_(None), Membership.user_id == user.id,
                          Membership.manager_approved == True)).all())
    hits = []
    for space in visible_spaces:
        pages = session.scalars(select(Page).where(
            Page.space_id == space.id, Page.deleted_at.is_(None))).all()
        for page in pages:
            try:
                page_access(session, user, page)
            except HTTPException:
                continue
            match = _linox_scored_page(question, page)
            if match is not None:
                hits.append((match['score'], page.id, {
                    'page_id': page.id, 'space_id': page.space_id,
                    'title': page.title, 'excerpt': match['excerpt']
                }))
    hits.sort(key=lambda hit: (-hit[0], hit[1]))
    sources = [hit[2] for hit in hits[:5]]
    if not sources:
        return {
            'answer': 'Não encontrei páginas acessíveis relacionadas à pesquisa.',
            'sources': [], 'mode': 'authorized_search', 'generative_ai': False,
        }
    return {
        'answer': f'Encontrei {len(sources)} página(s) acessível(is) relacionadas à pesquisa. Consulte as fontes abaixo.',
        'sources': sources, 'mode': 'authorized_search', 'generative_ai': False,
    }
