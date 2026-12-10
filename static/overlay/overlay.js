/* NXV — lógica dos overlays. Tudo configurável pela URL, ex.:
   gameplay.html?nome=Kadu&insta=@kadu&twitch=kadu&yt=@kadu&msg=Apoie+no+Pix
   comecando.html?min=10&titulo=Live+de+hoje
*/
(function () {
  const q = new URLSearchParams(location.search);
  const get = (k, d) => (q.get(k) || d || '').trim();
  if (q.has('preview')) document.body.classList.add('preview');

  const set = (sel, val) => document.querySelectorAll(sel).forEach(el => { if (val) el.textContent = val; });
  set('[data-nome]', get('nome'));
  set('[data-sub]', get('sub'));
  set('[data-titulo]', get('titulo'));
  set('[data-texto]', get('texto'));
  set('[data-cam]', get('cam'));

  // tamanho da moldura da câmera: ?camw=480&camh=270
  const cam = document.querySelector('.cam');
  if (cam) {
    if (q.get('camw')) cam.style.setProperty('--cam-w', parseInt(q.get('camw'), 10) + 'px');
    if (q.get('camh')) cam.style.setProperty('--cam-h', parseInt(q.get('camh'), 10) + 'px');
    if (q.get('semcam') !== null) cam.remove();
  }

  // ---------- relógio ----------
  const clocks = document.querySelectorAll('.clock');
  if (clocks.length) {
    const tick = () => {
      const d = new Date();
      const t = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      clocks.forEach(c => (c.textContent = t));
    };
    tick(); setInterval(tick, 1000);
  }

  // ---------- redes sociais ----------
  const socials = [];
  const add = (k, label) => { const v = get(k); if (v) socials.push({ label, v }); };
  add('insta', 'Instagram'); add('tiktok', 'TikTok'); add('twitch', 'Twitch');
  add('yt', 'YouTube'); add('x', 'X'); add('discord', 'Discord'); add('site', 'Site');

  // ---------- barra inferior rotativa ----------
  const rot = document.querySelector('.rotator');
  if (rot) {
    const msgs = q.getAll('msg').filter(Boolean);
    const items = [];
    socials.forEach(s => items.push(`${s.label} <b>${esc(s.v)}</b>`));
    msgs.forEach(m => items.push(esc(m)));
    if (!items.length) {
      items.push('Bem-vindo ao <b>universo NXV</b>');
      items.push('Curtiu a live? Apoie com <b>Pix</b> pelo site');
      items.push('Segue o canal pra não perder a <b>próxima live</b>');
    }
    rot.innerHTML = items.map(h => `<div class="item">${h}</div>`).join('');
    const els = [...rot.children]; let i = 0;
    els[0].classList.add('on');
    const secs = Math.max(3, parseInt(get('tempo', '7'), 10) || 7);
    if (els.length > 1) setInterval(() => {
      const cur = els[i]; cur.classList.remove('on'); cur.classList.add('off');
      setTimeout(() => cur.classList.remove('off'), 700);
      i = (i + 1) % els.length; els[i].classList.add('on');
    }, secs * 1000);
  }

  // ---------- chips de redes nas telas cheias ----------
  const footer = document.querySelector('.screen-footer');
  if (footer && socials.length) {
    footer.innerHTML = socials.slice(0, 4).map(s => `<div class="chip glass">${s.label} <b>${esc(s.v)}</b></div>`).join('');
  } else if (footer) footer.remove();

  // ---------- contagem regressiva (?min=5 ou ?seg=90) ----------
  const cd = document.querySelector('.countdown .t');
  if (cd) {
    const total = (parseFloat(get('min', '5')) * 60) + (parseInt(get('seg', '0'), 10) || 0);
    const bar = document.querySelector('.progress div');
    const end = Date.now() + total * 1000;
    const done = get('fim', 'Já já!');
    const draw = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      cd.textContent = left > 0
        ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
        : done;
      if (bar) bar.style.width = (total ? (1 - left / total) * 100 : 100) + '%';
      if (left <= 0) clearInterval(timer);
    };
    const timer = setInterval(draw, 250); draw();
  }

  // ---------- lower third (aparece, fica ?dura=8 s, some, repete a cada ?repete=60 s) ----------
  const lt = document.querySelector('.lt');
  if (lt) {
    const dura = (parseFloat(get('dura', '8')) || 8) * 1000;
    const repete = (parseFloat(get('repete', '0')) || 0) * 1000;
    const run = () => {
      lt.classList.remove('hide'); void lt.offsetWidth; lt.classList.add('show');
      setTimeout(() => { lt.classList.remove('show'); lt.classList.add('hide'); }, dura);
    };
    setTimeout(run, 400);
    if (repete) setInterval(run, Math.max(repete, dura + 2000));
  }

  // ---------- estrelas ----------
  const cv = document.getElementById('stars');
  if (cv) {
    const ctx = cv.getContext('2d');
    cv.width = 1920; cv.height = 1080;
    const stars = Array.from({ length: 220 }, () => ({
      x: Math.random() * 1920, y: Math.random() * 1080,
      r: Math.random() * 1.6 + .3, s: Math.random() * .25 + .05,
      p: Math.random() * Math.PI * 2, c: Math.random() < .3 ? '128,231,255' : Math.random() < .5 ? '163,107,255' : '245,242,255'
    }));
    const frame = t => {
      ctx.clearRect(0, 0, 1920, 1080);
      for (const st of stars) {
        st.y -= st.s; if (st.y < -4) { st.y = 1084; st.x = Math.random() * 1920; }
        const a = .35 + .65 * Math.abs(Math.sin(t / 1400 + st.p));
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${st.c},${a})`; ctx.fill();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
})();
