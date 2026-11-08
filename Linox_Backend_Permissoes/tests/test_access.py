import os
import tempfile
from pathlib import Path

# Separate database is configured before module import.
_db_dir = tempfile.TemporaryDirectory()
os.environ['LINOX_DATABASE_URL'] = 'sqlite:///' + str(Path(_db_dir.name) / 'test.db')
os.environ['LINOX_JWT_SECRET'] = 'test-secret-key-of-at-least-32-bytes-for-hs256'
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def post(path, payload, token=None):
    return client.post(path, json=payload, headers={'Authorization': f'Bearer {token}'} if token else {})
def login(email, password):
    r = client.post('/auth/login', data={'username': email, 'password': password})
    assert r.status_code == 200, r.text
    return r.json()['access_token']
def auth(token): return {'Authorization': 'Bearer ' + token}

def test_space_and_page_acl():
    assert post('/setup/first-admin', {'email':'admin@local', 'password':'long-password1'}).status_code == 200
    a = login('admin@local', 'long-password1')
    e = post('/admin/users', {'email':'editor@local', 'password':'long-password2'}, a).json()['id']
    v = post('/admin/users', {'email':'viewer@local', 'password':'long-password3'}, a).json()['id']
    outsider = post('/admin/users', {'email':'outside@local', 'password':'long-password4'}, a).json()['id']
    sp = post('/admin/spaces', {'name':'Sinacor', 'requester_id':e, 'ticket':'REQ-1'}, a).json()['id']
    editor = login('editor@local', 'long-password2')
    viewer = login('viewer@local', 'long-password3')
    other = login('outside@local', 'long-password4')
    assert client.get('/spaces', headers=auth(editor)).json() == []
    assert post(f'/admin/spaces/{sp}/members', {'user_id':e, 'level':'edit','ticket':'REQ-2','manager_approved':False}, a).status_code == 400
    for ident, level in [(e,'edit'), (v,'view')]:
        assert post(f'/admin/spaces/{sp}/members', {'user_id':ident,'level':level,'ticket':'REQ-3','manager_approved':True}, a).status_code == 200
    assert len(client.get('/spaces', headers=auth(editor)).json()) == 1
    assert client.get(f'/spaces/{sp}/tree', headers=auth(other)).status_code == 404
    assert client.get('/spaces', headers=auth(other)).json() == []
    assert post(f'/spaces/{sp}/folders', {'name':'Documentação'}, viewer).status_code == 404
    folder = post(f'/spaces/{sp}/folders', {'name':'Documentação'}, editor).json()['id']
    page = post(f'/spaces/{sp}/pages', {'folder_id':folder,'title':'Segredo'}, editor).json()['id']
    assert client.get(f'/pages/{page}', headers=auth(viewer)).status_code == 200
    assert client.put(f'/pages/{page}/restrictions', json={'restricted':True, 'user_ids':[e], 'ticket':'REQ-4'}, headers=auth(viewer)).status_code == 403
    assert client.put(f'/pages/{page}/restrictions', json={'restricted':True, 'user_ids':[e], 'ticket':'REQ-4'}, headers=auth(editor)).status_code == 200
    assert client.get(f'/pages/{page}', headers=auth(viewer)).status_code == 404
    assert client.get(f'/spaces/{sp}/tree', headers=auth(viewer)).json()['pages'] == []
    assert client.get(f'/pages/{page}', headers=auth(editor)).status_code == 200
    assert client.put(f'/pages/{page}', json={'title':'Alterado','content':'novo'}, headers=auth(viewer)).status_code == 404
    assert client.put(f'/pages/{page}', json={'title':'Alterado','content':'novo'}, headers=auth(editor)).status_code == 200
