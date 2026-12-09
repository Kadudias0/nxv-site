"""NXV — site oficial do universo NXV.

Servidor Flask com:
  * página pública (personagens, lore, mapa, sistemas, Pix e anúncios)
  * Pix com QR Code e "copia e cola" de verdade (BR Code do Banco Central)
  * anúncios clicáveis (banner, parceiros e patrocínio de personagem) com contagem de cliques
  * formulário de pedido de anúncio
  * contador de visitas
  * painel de administração em /admin
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import sqlite3
import threading
import time
from datetime import date, datetime, timedelta
from email.message import EmailMessage
from functools import wraps
from pathlib import Path
from urllib.parse import urlparse

from flask import (Flask, abort, flash, g, jsonify, redirect, render_template, request,
                   send_from_directory, session, url_for, Response)
from markupsafe import Markup
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.utils import secure_filename

import pix

BASE = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get('NXV_DATA_DIR', BASE / 'data')).resolve()
UPLOAD_DIR = DATA_DIR / 'uploads'
DB_PATH = DATA_DIR / 'nxv.sqlite3'
DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _secret_key() -> str:
    env = os.environ.get('NXV_SECRET_KEY', '').strip()
    if env:
        return env
    f = DATA_DIR / '.secret_key'
    try:  # criação atômica: vários workers podem iniciar ao mesmo tempo
        fd = os.open(f, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w') as fh:
            fh.write(secrets.token_hex(32))
    except FileExistsError:
        pass
    for _ in range(50):
        key = f.read_text().strip()
        if key:
            return key
        time.sleep(0.05)
    raise RuntimeError('Não foi possível ler a chave secreta.')


app = Flask(__name__)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
app.secret_key = _secret_key()
IS_PROD = os.environ.get('NXV_ENV', 'production') != 'development'
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_SECURE=IS_PROD and os.environ.get('NXV_INSECURE_COOKIES') != '1',
    PERMANENT_SESSION_LIFETIME=timedelta(days=1),
    MAX_CONTENT_LENGTH=4 * 1024 * 1024,
    SEND_FILE_MAX_AGE_DEFAULT=60 * 60 * 24 * 7,
)
ADMIN_PASSWORD = os.environ.get('NXV_ADMIN_PASSWORD', '').strip()
SITE_URL = os.environ.get('NXV_SITE_URL', '').rstrip('/')
ALLOWED_IMAGES = {'png': b'\x89PNG', 'jpg': b'\xff\xd8\xff', 'jpeg': b'\xff\xd8\xff', 'gif': b'GIF8', 'webp': b'RIFF'}

PLACEMENTS = {
    'banner': 'Banner em destaque (entre seções)',
    'partner': 'Logo na faixa de parceiros',
    'character': 'Patrocínio de personagem',
}
INQUIRY_STATUS = {'novo': 'Novo', 'contato': 'Em contato', 'fechado': 'Fechado', 'recusado': 'Recusado'}
AD_TYPES = ['Banner no site', 'Patrocínio de personagem', 'Logotipo de parceiro',
            'Divulgação de produto / serviço', 'Patrocínio de uma seção']

DEFAULT_SETTINGS = {
    'pix_key': os.environ.get('NXV_PIX_KEY', ''),
    'pix_key_type': os.environ.get('NXV_PIX_KEY_TYPE', 'email'),
    'pix_name': os.environ.get('NXV_PIX_NAME', ''),
    'pix_city': os.environ.get('NXV_PIX_CITY', ''),
    'pix_description': 'Apoio ao projeto NXV',
    'pix_amounts': '5,10,25,50,100',
    'contact_email': os.environ.get('NXV_CONTACT_EMAIL', ''),
    'ad_prices': 'Banner em destaque — a combinar\nPatrocínio de personagem — a combinar\nLogo de parceiro — a combinar',
    'announcement': '',
}

SEED_CHARACTERS = [
    dict(slug='kaduzar', emoji='🐆', name='Kaduzar', tag='Guepardo', accent='#a46bff',
         role='Guepardo da Marca Feroz', species='Guepardo antropomórfico · Personagem de mobilidade',
         bio='Kaduzar é o guepardo conhecido como “Guepardo da Marca Feroz”. Sua identidade visual é marcada por velocidade, deslocamento instantâneo e rastros de energia escura.',
         skill='Teleporte com efeitos roxo-escuros e rastros pelo corpo.',
         story='Ligado ao núcleo de personagens do universo Revanko/Nexus. A biografia detalhada ainda está em desenvolvimento.',
         note='Kaduzar é guepardo. O roxo-escuro acompanha seus efeitos de teleporte.',
         stats='Mobilidade:95,Ataque:70,Defesa:45,Controle:55'),
    dict(slug='sinistra', emoji='🐼', name='Sinistra', tag='Panda humanoide', accent='#5dcfff',
         role='A copiadora de habilidades', species='Panda humanoide · Conceito de nível 300',
         bio='Sinistra é uma personagem antropomórfica de panda com um conceito de poder baseado em adaptação e cópia de habilidades de outros jogadores.',
         skill='Pode copiar até 3 habilidades de outros jogadores, uma única vez por partida.',
         story='Sua história individual ainda não foi fechada. O conceito atual já define seu visual de panda humanoide e sua mecânica de cópia.',
         note='Regra confirmada: limite de 3 habilidades e uso uma vez por partida.',
         stats='Mobilidade:60,Ataque:75,Defesa:55,Controle:90'),
    dict(slug='baruk', emoji='🐻', name='Baruk', tag='Urso', accent='#ffbf7a',
         role='O urso da proteção', species='Urso antropomórfico · Arquétipo de proteção',
         bio='Baruk é representado como um urso e está associado à proteção. Seu nome também aparece no Covil do Baruk, localizado na região montanhosa do mapa.',
         skill='Proteção / defesa. A mecânica exata, duração e efeitos ainda estão sendo definidos.',
         story='Possui um ponto de interesse próprio no mundo: o Covil do Baruk, situado na montanha.',
         note='A função de proteção está registrada; detalhes numéricos ainda serão especificados.',
         stats='Mobilidade:40,Ataque:60,Defesa:95,Controle:60'),
    dict(slug='laika', emoji='🦊', name='Laika', tag='Raposa', accent='#ff9ecb',
         role='A raposa das iscas', species='Raposa antropomórfica · Arquétipo de engano',
         bio='Laika é uma raposa ligada à criação de distrações. Sua identidade de jogo gira em torno de confundir adversários e criar oportunidades de reposicionamento.',
         skill='Iscas / chamarizes. O funcionamento detalhado ainda está em desenvolvimento.',
         story='Seu nome também identifica a Vila de Laika, um dos pontos de interesse do mapa.',
         note='Quantidade, duração e comportamento das iscas ainda não foram fechados.',
         stats='Mobilidade:80,Ataque:55,Defesa:50,Controle:85'),
    dict(slug='lyria', emoji='🐺', name='Lyria', tag='Lobo', accent='#8fffd1',
         role='A personagem lobo', species='Lobo antropomórfico',
         bio='Lyria faz parte do elenco atual e possui identidade visual de lobo. Os detalhes de personalidade e participação na trama ainda estão abertos.',
         skill='Habilidade em definição.',
         story='História individual em desenvolvimento.',
         note='Perfil do elenco atual — novidades em breve.',
         stats=''),
    dict(slug='echo', emoji='🧑', name='Echo', tag='Humano', accent='#74c3ff',
         role='A presença humana', species='Humano · Personagem ligado à origem da trama',
         bio='Echo é um personagem humano ligado ao núcleo da história inicial, que envolve os cientistas da Nexus Black, o surto, o míssil e o portal.',
         skill='Habilidade em definição.',
         story='Echo está conectado ao começo da narrativa em Klep 22b. Seu papel exato nos acontecimentos será revelado no roteiro oficial.',
         note='Personagem humano ligado à origem da história.',
         stats=''),
]


# --------------------------------------------------------------------------- banco

def db() -> sqlite3.Connection:
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH, timeout=10)
        g.db.row_factory = sqlite3.Row
        g.db.execute('PRAGMA journal_mode=WAL')
    return g.db


@app.teardown_appcontext
def _close_db(_exc):
    conn = g.pop('db', None)
    if conn is not None:
        conn.close()


def init_db():
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.executescript('''
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS characters (
        slug TEXT PRIMARY KEY, emoji TEXT, name TEXT NOT NULL, tag TEXT, accent TEXT,
        role TEXT, species TEXT, bio TEXT, skill TEXT, story TEXT, note TEXT, stats TEXT,
        image TEXT, sort INTEGER NOT NULL DEFAULT 0, visible INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS ad_inquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contact TEXT NOT NULL,
        ad_type TEXT NOT NULL, character_slug TEXT, link TEXT, message TEXT,
        status TEXT NOT NULL DEFAULT 'novo', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS ads (
        id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, advertiser TEXT,
        placement TEXT NOT NULL, character_slug TEXT, image TEXT, link TEXT NOT NULL,
        cta TEXT, description TEXT, starts_on TEXT, ends_on TEXT,
        active INTEGER NOT NULL DEFAULT 1, impressions INTEGER NOT NULL DEFAULT 0,
        clicks INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS hits (bucket TEXT NOT NULL, ts REAL NOT NULL);
    CREATE INDEX IF NOT EXISTS hits_bucket ON hits(bucket, ts);
    ''')
    for k, v in DEFAULT_SETTINGS.items():
        conn.execute('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)', (k, v))
    # Variáveis de ambiente da chave Pix sempre têm prioridade se estiverem definidas.
    for env, k in (('NXV_PIX_KEY', 'pix_key'), ('NXV_PIX_KEY_TYPE', 'pix_key_type'),
                   ('NXV_PIX_NAME', 'pix_name'), ('NXV_PIX_CITY', 'pix_city')):
        if os.environ.get(env, '').strip():
            conn.execute('UPDATE settings SET value=? WHERE key=?', (os.environ[env].strip(), k))
    if conn.execute('SELECT COUNT(*) FROM characters').fetchone()[0] == 0:
        for i, c in enumerate(SEED_CHARACTERS):
            conn.execute('''INSERT OR IGNORE INTO characters(slug, emoji, name, tag, accent, role, species, bio, skill,
                            story, note, stats, sort) VALUES (:slug,:emoji,:name,:tag,:accent,:role,:species,
                            :bio,:skill,:story,:note,:stats,:sort)''', {**c, 'sort': i})
    conn.commit()
    conn.close()


def get_settings() -> dict:
    return {r['key']: r['value'] for r in db().execute('SELECT key, value FROM settings')}


def set_setting(key: str, value: str):
    db().execute('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
                 (key, value))


def list_characters(only_visible=True):
    q = 'SELECT * FROM characters'
    if only_visible:
        q += ' WHERE visible=1'
    return [dict(r) for r in db().execute(q + ' ORDER BY sort, name')]


def active_ads():
    today = date.today().isoformat()
    rows = db().execute('''SELECT * FROM ads WHERE active=1
                           AND (starts_on IS NULL OR starts_on='' OR starts_on<=?)
                           AND (ends_on IS NULL OR ends_on='' OR ends_on>=?)
                           ORDER BY id DESC''', (today, today)).fetchall()
    return [dict(r) for r in rows]


def total_visits() -> int:
    return db().execute('SELECT COALESCE(SUM(count), 0) FROM visits').fetchone()[0]


# --------------------------------------------------------------------------- utilidades

def client_ip() -> str:
    return request.remote_addr or '0.0.0.0'


def rate_limited(bucket: str, limit: int, window: int) -> bool:
    """True se o IP excedeu `limit` ações em `window` segundos."""
    key = bucket + ':' + hashlib.sha256((client_ip() + app.secret_key).encode()).hexdigest()[:24]
    now = time.time()
    conn = db()
    conn.execute('DELETE FROM hits WHERE ts < ?', (now - 86400,))
    n = conn.execute('SELECT COUNT(*) FROM hits WHERE bucket=? AND ts>?', (key, now - window)).fetchone()[0]
    if n >= limit:
        conn.commit()
        return True
    conn.execute('INSERT INTO hits(bucket, ts) VALUES (?, ?)', (key, now))
    conn.commit()
    return False


def safe_link(url: str) -> str | None:
    url = (url or '').strip()
    if not url:
        return None
    if not url.startswith(('http://', 'https://')):
        url = 'https://' + url
    p = urlparse(url)
    if p.scheme not in ('http', 'https') or ' ' in url or \
            not re.fullmatch(r'[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:\d{1,5})?', p.netloc or ''):
        return None
    return url[:500]


def save_upload(file_storage) -> str | None:
    if not file_storage or not file_storage.filename:
        return None
    ext = file_storage.filename.rsplit('.', 1)[-1].lower() if '.' in file_storage.filename else ''
    if ext not in ALLOWED_IMAGES:
        raise ValueError('Formato de imagem não suportado (use PNG, JPG, WEBP ou GIF).')
    head = file_storage.stream.read(12)
    file_storage.stream.seek(0)
    if not head.startswith(ALLOWED_IMAGES[ext]) or (ext == 'webp' and head[8:12] != b'WEBP'):
        raise ValueError('O arquivo não parece ser uma imagem válida.')
    name = secure_filename(f'{int(time.time())}_{secrets.token_hex(4)}.{ext}')
    file_storage.save(UPLOAD_DIR / name)
    return name


def csrf_token() -> str:
    if '_csrf' not in session:
        session['_csrf'] = secrets.token_urlsafe(32)
    return session['_csrf']


def check_csrf():
    sent = request.form.get('_csrf') or request.headers.get('X-CSRF-Token', '')
    if not sent or not hmac.compare_digest(sent, session.get('_csrf', '')):
        abort(400, 'Sessão expirada. Recarregue a página e tente novamente.')


def notify(subject: str, body: str):
    """Envia e-mail opcional (configure NXV_SMTP_* para ativar)."""
    host, to = os.environ.get('NXV_SMTP_HOST'), os.environ.get('NXV_NOTIFY_EMAIL')
    if not host or not to:
        return

    def _send():
        try:
            msg = EmailMessage()
            msg['Subject'], msg['To'] = subject, to
            msg['From'] = os.environ.get('NXV_SMTP_FROM') or os.environ.get('NXV_SMTP_USER') or to
            msg.set_content(body)
            with smtplib.SMTP(host, int(os.environ.get('NXV_SMTP_PORT', '587')), timeout=15) as s:
                s.starttls()
                if os.environ.get('NXV_SMTP_USER'):
                    s.login(os.environ['NXV_SMTP_USER'], os.environ.get('NXV_SMTP_PASSWORD', ''))
                s.send_message(msg)
        except Exception as exc:  # noqa: BLE001 — notificação nunca deve derrubar o site
            app.logger.warning('Falha ao enviar e-mail: %s', exc)
    threading.Thread(target=_send, daemon=True).start()


def pix_ready(s: dict) -> bool:
    return bool(s.get('pix_key') and s.get('pix_name') and s.get('pix_city')) and \
        pix.validate_key(s['pix_key'], s.get('pix_key_type', 'email')) is None


def site_url() -> str:
    return SITE_URL or request.url_root.rstrip('/')


@app.context_processor
def _inject():
    return dict(csrf_token=csrf_token, year=date.today().year, site_url=site_url,
                PLACEMENTS=PLACEMENTS, INQUIRY_STATUS=INQUIRY_STATUS, KEY_TYPES=pix.KEY_TYPES)


@app.template_filter('br_date')
def _br_date(value):
    if not value:
        return '—'
    try:
        return datetime.fromisoformat(str(value).replace(' ', 'T')).strftime('%d/%m/%Y %H:%M').replace(' 00:00', '')
    except ValueError:
        return value


@app.template_filter('nl2br')
def _nl2br(value):
    from markupsafe import escape
    return Markup('<br>'.join(escape(value or '').split('\n')))


@app.after_request
def _security_headers(resp):
    resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
    resp.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
    resp.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
    resp.headers.setdefault('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    resp.headers.setdefault(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; "
        "frame-ancestors 'self'; base-uri 'self'; form-action 'self'")
    if request.is_secure:
        resp.headers.setdefault('Strict-Transport-Security', 'max-age=31536000')
    return resp


# --------------------------------------------------------------------------- páginas públicas

def count_visit():
    today = date.today().isoformat()
    if session.get('visit_day') != today and not session.get('admin'):
        db().execute('INSERT INTO visits(day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count=count+1',
                     (today,))
        db().commit()
        session.permanent = True
        session['visit_day'] = today


def render_home(selected_slug: str | None = None):
    count_visit()
    s = get_settings()
    chars = list_characters()
    if not chars:
        abort(500)
    selected = next((c for c in chars if c['slug'] == selected_slug), None)
    if selected_slug and not selected:
        abort(404)
    ads = active_ads()
    by_place = {p: [a for a in ads if a['placement'] == p] for p in PLACEMENTS}
    char_ads = {}
    for a in by_place['character']:
        char_ads.setdefault(a['character_slug'], a)
    shown = by_place['banner'][:2] + by_place['partner'] + list(char_ads.values())
    if shown:
        db().executemany('UPDATE ads SET impressions=impressions+1 WHERE id=?', [(a['id'],) for a in shown])
        db().commit()

    def ad_public(a):
        if not a:
            return None
        return dict(id=a['id'], title=a['title'], advertiser=a['advertiser'] or '', cta=a['cta'] or 'Conhecer',
                    description=a['description'] or '', href=url_for('ad_click', ad_id=a['id']),
                    image=url_for('uploads', name=a['image']) if a['image'] else '')

    for c in chars:
        c['image_url'] = url_for('uploads', name=c['image']) if c['image'] else ''
        c['stat_list'] = [(p.split(':')[0].strip(), max(0, min(100, int(p.split(':')[1]))))
                          for p in (c['stats'] or '').split(',') if ':' in p and p.split(':')[1].strip().isdigit()]
        c['sponsor'] = ad_public(char_ads.get(c['slug']))
        c['url'] = url_for('character_page', slug=c['slug'])
    current = selected or chars[0]
    amounts = [a.strip() for a in s.get('pix_amounts', '').split(',') if a.strip().replace(',', '').replace('.', '').isdigit()]
    return render_template(
        'index.html', s=s, characters=chars, current=current, selected=selected,
        chars_json=json.dumps({c['slug']: {k: c[k] for k in ('slug', 'emoji', 'name', 'tag', 'accent', 'role', 'species', 'bio', 'skill', 'story', 'note', 'image_url', 'stat_list', 'sponsor', 'url')} for c in chars}, ensure_ascii=False).replace('</', '<\\/'),
        banners=[ad_public(a) for a in by_place['banner'][:2]], partners=[ad_public(a) for a in by_place['partner']],
        pix_enabled=pix_ready(s), pix_amounts=amounts, visits=total_visits(), ad_types=AD_TYPES,
        ad_prices=[l.strip() for l in s.get('ad_prices', '').splitlines() if l.strip()])


@app.get('/')
def home():
    return render_home()


@app.get('/personagem/<slug>')
def character_page(slug):
    return render_home(slug)


@app.get('/go/<int:ad_id>')
def ad_click(ad_id):
    row = db().execute('SELECT link FROM ads WHERE id=?', (ad_id,)).fetchone()
    if not row:
        abort(404)
    if not rate_limited(f'click{ad_id}', 3, 3600):
        db().execute('UPDATE ads SET clicks=clicks+1 WHERE id=?', (ad_id,))
        db().commit()
    return redirect(row['link'], code=302)


@app.get('/uploads/<path:name>')
def uploads(name):
    return send_from_directory(UPLOAD_DIR, name)


@app.get('/api/pix')
def api_pix():
    s = get_settings()
    if not pix_ready(s):
        return jsonify(error='A chave Pix ainda não foi configurada pelo administrador.'), 503
    try:
        amount = pix.parse_amount(request.args.get('valor'))
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    payload = pix.build_payload(s['pix_key'], s['pix_key_type'], s['pix_name'], s['pix_city'],
                                amount=amount, description=s.get('pix_description', ''), txid='NXV')
    return jsonify(payload=payload, svg=pix.qr_svg(payload),
                   amount=f'{amount:.2f}'.replace('.', ',') if amount else None,
                   key=pix.normalize_key(s['pix_key'], s['pix_key_type']),
                   key_type=pix.KEY_TYPES.get(s['pix_key_type'], ''), name=s['pix_name'])


@app.get('/api/visits')
def api_visits():
    return jsonify(unique_visits=total_visits())


@app.post('/api/ad-inquiries')
def api_ad_inquiries():
    data = request.get_json(silent=True) or request.form.to_dict()
    if data.get('website'):  # honeypot anti-robô
        return jsonify(ok=True), 201
    name = str(data.get('name', '')).strip()[:90]
    contact = str(data.get('contact', '')).strip()[:120]
    ad_type = str(data.get('type', AD_TYPES[0])).strip()[:80]
    character = str(data.get('character', '')).strip()[:40] or None
    link = str(data.get('link', '')).strip()[:300]
    message = str(data.get('message', '')).strip()[:1500]
    if len(name) < 2 or len(contact) < 5:
        return jsonify(error='Informe seu nome e um contato válido (e-mail, WhatsApp ou rede social).'), 400
    if ad_type not in AD_TYPES:
        ad_type = AD_TYPES[0]
    if rate_limited('inquiry', 5, 3600):
        return jsonify(error='Muitas solicitações em pouco tempo. Tente novamente mais tarde.'), 429
    db().execute('INSERT INTO ad_inquiries(name, contact, ad_type, character_slug, link, message) VALUES (?,?,?,?,?,?)',
                 (name, contact, ad_type, character, link, message))
    db().commit()
    notify(f'[NXV] Novo pedido de anúncio — {name}',
           f'Nome: {name}\nContato: {contact}\nTipo: {ad_type}\nPersonagem: {character or "-"}\n'
           f'Link: {link or "-"}\n\n{message}\n\nVeja no painel: {site_url()}/admin')
    return jsonify(ok=True), 201


@app.get('/robots.txt')
def robots():
    return Response(f'User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: {site_url()}/sitemap.xml\n',
                    mimetype='text/plain')


@app.get('/sitemap.xml')
def sitemap():
    base = site_url()
    urls = [base + '/'] + [base + url_for('character_page', slug=c['slug']) for c in list_characters()]
    body = ''.join(f'<url><loc>{u}</loc></url>' for u in urls)
    return Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
                    + body + '</urlset>', mimetype='application/xml')


@app.get('/healthz')
def healthz():
    db().execute('SELECT 1')
    return 'ok'


@app.errorhandler(404)
def not_found(_e):
    return render_template('404.html'), 404


@app.errorhandler(413)
def too_large(_e):
    flash('Arquivo muito grande (máximo 4 MB).', 'error')
    return redirect(request.referrer or url_for('admin_dashboard'))


# --------------------------------------------------------------------------- painel admin

def admin_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if not session.get('admin'):
            return redirect(url_for('admin_login', next=request.path))
        if request.method == 'POST':
            check_csrf()
        return view(*args, **kwargs)
    return wrapper


@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login():
    error = None
    if request.method == 'POST':
        check_csrf()
        if not ADMIN_PASSWORD:
            error = 'Defina a variável de ambiente NXV_ADMIN_PASSWORD no servidor para ativar o painel.'
        elif rate_limited('login', 8, 900):
            error = 'Muitas tentativas. Aguarde 15 minutos.'
        elif hmac.compare_digest(request.form.get('password', '').encode(), ADMIN_PASSWORD.encode()):
            session.clear()
            session.permanent = True
            session['admin'] = True
            nxt = request.args.get('next', '')
            return redirect(nxt if nxt.startswith('/admin') else url_for('admin_dashboard'))
        else:
            error = 'Senha incorreta.'
    return render_template('admin/login.html', error=error, configured=bool(ADMIN_PASSWORD))


@app.post('/admin/logout')
@admin_required
def admin_logout():
    session.clear()
    return redirect(url_for('home'))


@app.get('/admin')
@admin_required
def admin_dashboard():
    conn = db()
    days = [(date.today() - timedelta(days=i)).isoformat() for i in range(13, -1, -1)]
    vmap = {r['day']: r['count'] for r in conn.execute('SELECT day, count FROM visits WHERE day>=?', (days[0],))}
    series = [(d, vmap.get(d, 0)) for d in days]
    totals = conn.execute('SELECT COALESCE(SUM(clicks),0) c, COALESCE(SUM(impressions),0) i FROM ads').fetchone()
    s = get_settings()
    return render_template(
        'admin/dashboard.html', series=series, peak=max([v for _, v in series] + [1]),
        visits=total_visits(), today=vmap.get(days[-1], 0),
        new_inquiries=conn.execute("SELECT COUNT(*) FROM ad_inquiries WHERE status='novo'").fetchone()[0],
        live_ads=len(active_ads()), clicks=totals['c'], impressions=totals['i'], pix_ok=pix_ready(s),
        recent=conn.execute('SELECT * FROM ad_inquiries ORDER BY id DESC LIMIT 5').fetchall())


@app.route('/admin/pedidos', methods=['GET', 'POST'])
@admin_required
def admin_inquiries():
    conn = db()
    if request.method == 'POST':
        iid = request.form.get('id', type=int)
        if request.form.get('action') == 'delete':
            conn.execute('DELETE FROM ad_inquiries WHERE id=?', (iid,))
            flash('Pedido excluído.', 'ok')
        elif request.form.get('status') in INQUIRY_STATUS:
            conn.execute('UPDATE ad_inquiries SET status=? WHERE id=?', (request.form['status'], iid))
            flash('Status atualizado.', 'ok')
        conn.commit()
        return redirect(url_for('admin_inquiries', status=request.args.get('status', '')))
    status = request.args.get('status', '')
    q, args = 'SELECT * FROM ad_inquiries', ()
    if status in INQUIRY_STATUS:
        q, args = q + ' WHERE status=?', (status,)
    rows = conn.execute(q + ' ORDER BY id DESC', args).fetchall()
    names = {c['slug']: c['name'] for c in list_characters(False)}
    return render_template('admin/inquiries.html', rows=rows, status=status, names=names)


@app.get('/admin/anuncios')
@admin_required
def admin_ads():
    rows = db().execute('SELECT * FROM ads ORDER BY active DESC, id DESC').fetchall()
    live = {a['id'] for a in active_ads()}
    names = {c['slug']: c['name'] for c in list_characters(False)}
    return render_template('admin/ads.html', rows=rows, live=live, names=names)


@app.route('/admin/anuncios/novo', methods=['GET', 'POST'])
@app.route('/admin/anuncios/<int:ad_id>', methods=['GET', 'POST'])
@admin_required
def admin_ad_form(ad_id=None):
    conn = db()
    ad = dict(conn.execute('SELECT * FROM ads WHERE id=?', (ad_id,)).fetchone() or {}) if ad_id else {}
    if ad_id and not ad:
        abort(404)
    if not ad_id and request.method == 'GET':
        inq = request.args.get('pedido', type=int)
        if inq and (r := conn.execute('SELECT * FROM ad_inquiries WHERE id=?', (inq,)).fetchone()):
            ad = dict(advertiser=r['name'], title=r['name'], link=r['link'] or '', description=r['message'] or '',
                      character_slug=r['character_slug'],
                      placement='character' if 'personagem' in r['ad_type'].lower() else
                      ('partner' if 'logo' in r['ad_type'].lower() else 'banner'))
    if request.method == 'POST':
        f = request.form
        if f.get('action') == 'delete' and ad_id:
            conn.execute('DELETE FROM ads WHERE id=?', (ad_id,))
            conn.commit()
            flash('Anúncio excluído.', 'ok')
            return redirect(url_for('admin_ads'))
        form = dict(title=f.get('title', '').strip()[:80], advertiser=f.get('advertiser', '').strip()[:80],
                    placement=f.get('placement', 'banner'), character_slug=f.get('character_slug') or None,
                    link=f.get('link', ''), cta=f.get('cta', '').strip()[:30],
                    description=f.get('description', '').strip()[:300],
                    starts_on=f.get('starts_on') or None, ends_on=f.get('ends_on') or None,
                    active=1 if f.get('active') else 0, image=ad.get('image'))
        errors = []
        if not form['title']:
            errors.append('Informe o título.')
        if form['placement'] not in PLACEMENTS:
            errors.append('Posição inválida.')
        if form['placement'] == 'character' and not form['character_slug']:
            errors.append('Escolha o personagem patrocinado.')
        if form['placement'] != 'character':
            form['character_slug'] = None
        link = safe_link(form['link'])
        if not link:
            errors.append('Informe um link válido (ex.: https://sualoja.com.br).')
        form['link'] = link or form['link']
        try:
            up = save_upload(request.files.get('image'))
            if up:
                form['image'] = up
        except ValueError as exc:
            errors.append(str(exc))
        if f.get('remove_image'):
            form['image'] = None
        if form['placement'] in ('banner', 'partner') and not form['image']:
            errors.append('Envie a imagem do anúncio (banner ou logo).')
        if errors:
            for e in errors:
                flash(e, 'error')
            ad.update(form)
        else:
            cols = ['title', 'advertiser', 'placement', 'character_slug', 'link', 'cta', 'description',
                    'starts_on', 'ends_on', 'active', 'image']
            if ad_id:
                conn.execute(f'UPDATE ads SET {", ".join(c + "=?" for c in cols)} WHERE id=?',
                             [form[c] for c in cols] + [ad_id])
            else:
                conn.execute(f'INSERT INTO ads({", ".join(cols)}) VALUES ({", ".join("?" * len(cols))})',
                             [form[c] for c in cols])
            conn.commit()
            flash('Anúncio salvo e publicado!' if form['active'] else 'Anúncio salvo (pausado).', 'ok')
            return redirect(url_for('admin_ads'))
    return render_template('admin/ad_form.html', ad=ad, characters=list_characters(False))


@app.get('/admin/personagens')
@admin_required
def admin_characters():
    return render_template('admin/characters.html', rows=list_characters(False))


@app.route('/admin/personagens/<slug>', methods=['GET', 'POST'])
@admin_required
def admin_character_form(slug):
    conn = db()
    row = conn.execute('SELECT * FROM characters WHERE slug=?', (slug,)).fetchone()
    if not row:
        abort(404)
    c = dict(row)
    if request.method == 'POST':
        f = request.form
        fields = ['emoji', 'name', 'tag', 'accent', 'role', 'species', 'bio', 'skill', 'story', 'note', 'stats']
        for k in fields:
            c[k] = f.get(k, '').strip()[:1200]
        c['sort'] = f.get('sort', type=int) or 0
        c['visible'] = 1 if f.get('visible') else 0
        if not c['accent'].startswith('#') or len(c['accent']) not in (4, 7):
            c['accent'] = '#a46bff'
        try:
            up = save_upload(request.files.get('image'))
            if up:
                c['image'] = up
        except ValueError as exc:
            flash(str(exc), 'error')
            return render_template('admin/character_form.html', c=c)
        if f.get('remove_image'):
            c['image'] = None
        if not c['name']:
            flash('Informe o nome.', 'error')
            return render_template('admin/character_form.html', c=c)
        conn.execute(f'UPDATE characters SET {", ".join(k + "=?" for k in fields + ["sort", "visible", "image"])} WHERE slug=?',
                     [c[k] for k in fields + ['sort', 'visible', 'image']] + [slug])
        conn.commit()
        flash(f'{c["name"]} atualizado.', 'ok')
        return redirect(url_for('admin_characters'))
    return render_template('admin/character_form.html', c=c)


@app.route('/admin/configuracoes', methods=['GET', 'POST'])
@admin_required
def admin_settings():
    s = get_settings()
    preview = None
    if request.method == 'POST':
        f = request.form
        new = {k: f.get(k, '').strip() for k in ('pix_key', 'pix_key_type', 'pix_name', 'pix_city',
                                                   'pix_description', 'pix_amounts', 'contact_email',
                                                   'ad_prices', 'announcement')}
        if new['pix_key_type'] not in pix.KEY_TYPES:
            new['pix_key_type'] = 'email'
        err = pix.validate_key(new['pix_key'], new['pix_key_type']) if new['pix_key'] else None
        if err:
            flash('Chave Pix: ' + err, 'error')
        else:
            if new['pix_key']:
                new['pix_key'] = pix.normalize_key(new['pix_key'], new['pix_key_type'])
            for k, v in new.items():
                set_setting(k, v)
            db().commit()
            flash('Configurações salvas.', 'ok')
            return redirect(url_for('admin_settings'))
        s.update(new)
    if pix_ready(s):
        payload = pix.build_payload(s['pix_key'], s['pix_key_type'], s['pix_name'], s['pix_city'],
                                    amount=None, description=s.get('pix_description', ''), txid='NXV')
        preview = dict(payload=payload, svg=Markup(pix.qr_svg(payload)))
    return render_template('admin/settings.html', s=s, preview=preview)


init_db()

if __name__ == '__main__':
    app.config['SESSION_COOKIE_SECURE'] = False
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', '5000')), debug=os.environ.get('NXV_ENV') == 'development')
