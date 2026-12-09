(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- toast + copiar ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /* ---------- fundo estrelado ---------- */
  const canvas = $('#stars');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    let stars = [], w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(160, Math.round(w * h / 9000));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.3 + .2,
        a: Math.random() * .6 + .2, s: Math.random() * .25 + .05, t: Math.random() * Math.PI * 2,
        c: Math.random() < .25 ? '178,138,255' : (Math.random() < .5 ? '128,231,255' : '245,242,255'),
      }));
    };
    let scrollY = 0;
    window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });
    const draw = (time) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = reduced ? 1 : (Math.sin(time / 900 + s.t) + 1) / 2;
        const y = ((s.y - scrollY * s.s) % h + h) % h;
        ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.c},${s.a * (.45 + tw * .55)})`; ctx.fill();
      }
      if (!reduced) requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(draw);
  }

  /* ---------- navegação ---------- */
  const topbar = $('#topbar');
  const onScroll = () => topbar && topbar.classList.toggle('scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const menuToggle = $('#menuToggle'), navLinks = $('#navLinks');
  const closeMenu = () => { navLinks.classList.remove('open'); menuToggle.setAttribute('aria-expanded', 'false'); };
  if (menuToggle) {
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = navLinks.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('click', (e) => { if (!e.target.closest('#navLinks')) closeMenu(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }

  // destaca a seção atual no menu
  const navMap = new Map($$('.nav-links a[href^="#"]').map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const secObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        navMap.forEach(a => a.classList.remove('current'));
        const link = navMap.get(en.target.id); if (link) link.classList.add('current');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => secObs.observe(s));
  }

  /* ---------- animação de entrada ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduced) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          const sibs = [...en.target.parentElement.children].filter(el => el.classList.contains('reveal'));
          en.target.style.transitionDelay = Math.min(sibs.indexOf(en.target), 6) * 70 + 'ms';
          en.target.classList.add('in'); obs.unobserve(en.target);
        }
      });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(el => obs.observe(el));
  } else reveals.forEach(el => el.classList.add('in'));

  /* ---------- efeito 3D nos cartões ---------- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) {
    $$('.tilt').forEach(card => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- glitch no título ---------- */
  const glitch = $('.glitch');
  if (glitch && !reduced) {
    setInterval(() => { glitch.classList.add('glitching'); setTimeout(() => glitch.classList.remove('glitching'), 500); }, 5200);
  }

  /* ---------- contadores ---------- */
  function countUp(el) {
    const target = Number(el.dataset.count || 0);
    if (!target || reduced) return;
    const start = performance.now(), dur = 1300;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur), v = Math.round(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = v.toLocaleString('pt-BR');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const cObs = new IntersectionObserver((entries) => entries.forEach(en => {
      if (en.isIntersecting) { countUp(en.target); cObs.unobserve(en.target); }
    }), { threshold: .6 });
    $$('[data-count]').forEach(el => cObs.observe(el));
  }

  /* ---------- personagens ---------- */
  const dataEl = $('#charData');
  const chars = dataEl ? JSON.parse(dataEl.textContent) : {};
  const order = $$('.avatar-button').map(b => b.dataset.character);
  const profile = $('#profile');
  let current = ($('.avatar-button.active') || {}).dataset?.character || order[0];

  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => { if (k === 'class') n.className = v; else if (v != null) n.setAttribute(k, v); });
    kids.flat().forEach(k => k != null && n.append(k));
    return n;
  }

  function renderSponsor(c) {
    const box = $('#profileSponsor'); if (!box) return;
    box.textContent = '';
    if (c.sponsor) {
      const sp = c.sponsor;
      box.append(el('a', { class: 'sponsor-card', href: sp.href, target: '_blank', rel: 'sponsored noopener' },
        sp.image ? el('img', { src: sp.image, alt: '' }) : null,
        el('span', {}, el('small', {}, 'Patrocinado por'), el('b', {}, sp.advertiser || sp.title), sp.description ? el('em', {}, sp.description) : null),
        el('i', {}, (sp.cta || 'Conhecer') + ' ↗')));
    } else {
      box.append(el('a', { class: 'sponsor-card empty', href: '#anuncie', 'data-sponsor-cta': '' },
        el('span', {}, el('small', {}, 'Espaço disponível'), el('b', {}, 'Patrocine ' + c.name), el('em', {}, 'Sua marca no perfil deste personagem.')),
        el('i', {}, 'Quero anunciar ↗')));
    }
  }

  function showCharacter(slug, push = true) {
    const c = chars[slug]; if (!c || !profile) return;
    current = slug;
    $$('.avatar-button').forEach(b => {
      const on = b.dataset.character === slug;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on));
    });
    profile.style.setProperty('--accent', c.accent || '#a46bff');
    const portrait = $('#profilePortrait');
    portrait.textContent = '';
    if (c.image_url) portrait.append(el('img', { src: c.image_url, alt: c.name })); else portrait.textContent = c.emoji;
    $('#profileRole').textContent = c.role || '';
    $('#profileName').textContent = c.name;
    $('#profileSpecies').textContent = c.species || '';
    $('#profileBio').textContent = c.bio || '';
    $('#profileSkill').textContent = c.skill || '';
    $('#profileStory').textContent = c.story || '';
    $('#profileNote').textContent = c.note || '';
    const stats = $('#profileStats'); stats.textContent = '';
    (c.stat_list || []).forEach(([label, v]) => {
      const bar = el('i'); bar.style.setProperty('--v', v + '%');
      stats.append(el('div', { class: 'stat' }, el('span', {}, label), el('div', { class: 'bar' }, bar), el('b', {}, String(v))));
    });
    renderSponsor(c);
    updateIndex();
    profile.classList.remove('swap'); void profile.offsetWidth; profile.classList.add('swap');
    if (push && history.pushState) {
      history.pushState({ slug }, '', c.url);
      document.title = `${c.name} — ${c.role} | NXV`;
    }
  }
  function updateIndex() {
    const i = $('#profileIndex'); if (i) i.textContent = `${order.indexOf(current) + 1} / ${order.length}`;
  }
  function step(dir) {
    const i = (order.indexOf(current) + dir + order.length) % order.length;
    showCharacter(order[i]);
  }
  updateIndex();

  $$('.avatar-button').forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault(); showCharacter(btn.dataset.character);
    if (window.innerWidth < 860) profile.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }));
  $('#prevChar')?.addEventListener('click', () => step(-1));
  $('#nextChar')?.addEventListener('click', () => step(1));
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    const sec = $('#personagens'); if (!sec) return;
    const r = sec.getBoundingClientRect();
    if (r.top > innerHeight * .6 || r.bottom < innerHeight * .3) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  window.addEventListener('popstate', () => {
    const m = location.pathname.match(/^\/personagem\/([^/]+)/);
    showCharacter(m ? m[1] : order[0], false);
  });
  // swipe no celular
  if (profile) {
    let sx = null;
    profile.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    profile.addEventListener('touchend', (e) => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 60 && !e.target.closest('a')) step(dx < 0 ? 1 : -1);
    });
  }
  $('#shareBtn')?.addEventListener('click', async () => {
    const c = chars[current]; const url = location.origin + c.url;
    if (navigator.share) {
      try { await navigator.share({ title: `${c.name} — NXV`, text: `Conheça ${c.name}, ${c.role}, do universo NXV!`, url }); return; } catch { /* cancelado */ }
    }
    toast(await copy(url) ? 'Link do personagem copiado!' : url);
  });
  // "Patrocine este personagem" → pré-preenche o formulário
  document.addEventListener('click', (e) => {
    const cta = e.target.closest('[data-sponsor-cta]'); if (!cta) return;
    const type = $('#adType'), ch = $('#adChar');
    if (type) { type.value = 'Patrocínio de personagem'; type.dispatchEvent(new Event('change')); }
    if (ch) ch.value = current;
  });
  // ao abrir /personagem/x, rola até o perfil
  if (/^\/personagem\//.test(location.pathname) && !location.hash) {
    setTimeout(() => $(window.innerWidth < 860 ? '#profile' : '#personagens')?.scrollIntoView({ behavior: 'auto' }), 60);
  }

  /* ---------- mapa interativo ---------- */
  const tip = $('#mapTip'), mapVisual = $('#mapVisual');
  function selectPoi(id, scrollToMap) {
    const card = $(`.poi[data-poi="${id}"]`), marker = $(`.map-marker[data-poi="${id}"]`);
    $$('.poi, .map-marker').forEach(n => n.classList.remove('active'));
    if (!card || !marker) return;
    card.classList.add('active'); marker.classList.add('active');
    tip.textContent = '';
    tip.append(el('b', {}, `${card.dataset.icon} ${card.dataset.name}`), card.dataset.desc);
    const x = parseFloat(marker.style.left), y = parseFloat(marker.style.top);
    tip.style.left = Math.min(Math.max(x, 18), 82) + '%';
    tip.style.top = y + '%';
    tip.style.transform = y < 30 ? 'translate(-50%, 22px)' : '';
    tip.hidden = false;
    if (scrollToMap) mapVisual.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  }
  $$('.map-marker').forEach(m => m.addEventListener('click', (e) => { e.stopPropagation(); selectPoi(m.dataset.poi, false); }));
  $$('.poi').forEach(p => p.addEventListener('click', () => selectPoi(p.dataset.poi, true)));
  mapVisual?.addEventListener('click', () => { tip.hidden = true; $$('.poi, .map-marker').forEach(n => n.classList.remove('active')); });

  /* ---------- AI Builder (demonstração) ---------- */
  const prompts = $$('.prompt[data-obj]');
  const bText = $('#builderText'), bObj = $('#builderObj'), bLabel = $('#builderLabel');
  let typing = null, autoIdx = 0, autoTimer = null;
  function runPrompt(p) {
    if (!bText) return;
    clearInterval(typing);
    prompts.forEach(x => x.classList.toggle('active', x === p));
    const text = p.textContent.trim(); let i = 0;
    bText.textContent = ''; bObj.style.opacity = '.15';
    typing = setInterval(() => {
      bText.textContent = text.slice(0, ++i);
      if (i >= text.length) {
        clearInterval(typing);
        bObj.textContent = p.dataset.obj; bLabel.textContent = p.dataset.label; bObj.style.opacity = '1';
        bObj.classList.remove('pop'); void bObj.offsetWidth; bObj.classList.add('pop');
      }
    }, reduced ? 0 : 38);
  }
  prompts.forEach(p => p.addEventListener('click', () => { clearInterval(autoTimer); runPrompt(p); }));
  if (prompts.length && 'IntersectionObserver' in window) {
    const bObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        clearInterval(autoTimer);
        if (en.isIntersecting) {
          runPrompt(prompts[autoIdx % prompts.length]);
          autoTimer = setInterval(() => runPrompt(prompts[++autoIdx % prompts.length]), 4200);
        }
      });
    }, { threshold: .4 });
    bObs.observe($('#builder'));
  }

  /* ---------- paleta de skins ---------- */
  $$('#swatches .swatch').forEach(sw => sw.addEventListener('click', () => {
    $$('#swatches .swatch').forEach(x => x.classList.remove('active'));
    sw.classList.add('active');
    $('#skinPreview').style.setProperty('--skin', sw.dataset.color);
  }));

  /* ---------- Pix ---------- */
  const amounts = $('#amounts');
  if (amounts) {
    const customWrap = $('#customAmountWrap'), custom = $('#customAmount');
    const genBtn = $('#pixGenerate'), result = $('#pixResult');
    let lastKey = '';
    const selectedAmount = () => {
      const chip = $('.chip.active', amounts);
      if (chip && chip.dataset.amount) return chip.dataset.amount;
      return (custom.value || '').replace(/[^\d,\.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.');
    };
    amounts.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (!chip) return;
      $$('.chip', amounts).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      customWrap.hidden = !!chip.dataset.amount;
      if (!chip.dataset.amount) custom.focus();
    });
    custom.addEventListener('input', () => { custom.value = custom.value.replace(/[^\d,]/g, '').replace(/(,.*),/g, '$1').replace(/(,\d{2}).+/, '$1'); });
    custom.addEventListener('keydown', (e) => { if (e.key === 'Enter') genBtn.click(); });
    genBtn.addEventListener('click', async () => {
      const value = selectedAmount();
      if (value && (isNaN(Number(value)) || Number(value) < 1)) { toast('Informe um valor a partir de R$ 1,00.'); custom.focus(); return; }
      genBtn.disabled = true; genBtn.textContent = 'Gerando…';
      try {
        const r = await fetch('/api/pix?valor=' + encodeURIComponent(value || ''));
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Erro ao gerar o Pix.');
        const qr = $('#pixQr');
        qr.innerHTML = data.svg; // SVG gerado pelo servidor
        const svg = qr.querySelector('svg'); if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR Code Pix'); }
        $('#pixAmount').textContent = data.amount ? 'R$ ' + data.amount : 'Valor livre';
        $('#pixPayload').value = data.payload;
        lastKey = data.key;
        result.hidden = false;
        result.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
      } catch (err) {
        toast(err.message || 'Não foi possível gerar o Pix agora.');
      } finally {
        genBtn.disabled = false; genBtn.textContent = 'Gerar QR Code Pix ✦';
      }
    });
    $('#pixCopy').addEventListener('click', async () => {
      const ok = await copy($('#pixPayload').value);
      toast(ok ? 'Código Pix copiado! Cole no app do seu banco. 💜' : 'Selecione o código e copie manualmente.');
      if (!ok) $('#pixPayload').select();
    });
    $('#pixCopyKey').addEventListener('click', async () => {
      toast(await copy(lastKey) ? 'Chave Pix copiada!' : lastKey);
    });
  }

  /* ---------- formulário de anúncio ---------- */
  const adForm = $('#adForm');
  if (adForm) {
    const type = $('#adType'), charWrap = $('#adCharWrap'), status = $('#adStatus'), submit = $('#adSubmit');
    const syncType = () => { charWrap.hidden = !type.selectedOptions[0].hasAttribute('data-char'); };
    type.addEventListener('change', syncType); syncType();
    adForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.className = 'form-status'; status.textContent = '';
      let bad = null;
      $$('input[required]', adForm).forEach(i => {
        const invalid = i.value.trim().length < Number(i.minLength || 1);
        i.classList.toggle('invalid', invalid); if (invalid && !bad) bad = i;
      });
      if (bad) { status.classList.add('err'); status.textContent = 'Preencha nome e contato.'; bad.focus(); return; }
      const payload = Object.fromEntries(new FormData(adForm).entries());
      payload.type = type.value;
      if (charWrap.hidden) delete payload.character;
      submit.disabled = true; submit.textContent = 'Enviando…';
      try {
        const r = await fetch('/api/ad-inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || 'Não foi possível enviar agora.');
        const done = el('div', { class: 'form-success' },
          el('div', { class: 'big' }, '🚀'), el('h4', {}, 'Solicitação enviada!'),
          el('p', {}, 'Recebemos seu pedido. A equipe NXV vai entrar em contato pelo dado informado.'));
        const again = el('button', { class: 'btn ghost', type: 'button' }, 'Enviar outra solicitação');
        again.addEventListener('click', () => { done.remove(); adForm.hidden = false; });
        done.append(again);
        adForm.reset(); syncType(); adForm.hidden = true; adForm.after(done);
      } catch (err) {
        status.classList.add('err'); status.textContent = err.message;
      } finally {
        submit.disabled = false; submit.textContent = 'Enviar solicitação ↗';
      }
    });
  }
})();
