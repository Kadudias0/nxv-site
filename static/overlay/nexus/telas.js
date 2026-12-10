/* Telas Nexus Souls — textos, contagem, recados e créditos (tudo opcional pela URL)
   ?titulo=...&frase=...&kicker=...       troca os textos
   ?min=10 / ?seg=30                      contagem regressiva (começando; na pausa é opcional)
   ?fim=BORA!                             texto quando a contagem zera
   ?recado=Pega+o+lanche&recado=Segue+o+canal   mensagens que giram na caixinha da câmera
   ?insta=@x&twitch=x&yt=@x&tiktok=@x&discord=x  redes, também giram na caixinha
   ?agradece=Kadu,Luna,Pedro               créditos rolando (encerrando)
*/
(function () {
  const q = new URLSearchParams(location.search);
  const get = k => (q.get(k) || '').trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const titulo = document.querySelector('.titulo');
  if (get('titulo')) titulo.textContent = get('titulo');
  titulo.dataset.texto = titulo.textContent;
  // diminui o título até caber numa linha dentro do quadro
  const caber = () => {
    titulo.style.fontSize = ''; const max = 1340;
    const w = titulo.scrollWidth; if (w > max) titulo.style.fontSize = (132 * max / w) + 'px';
  };
  caber(); if (document.fonts) document.fonts.ready.then(caber);
  if (get('frase')) document.querySelector('.frase').textContent = get('frase');
  const k = document.querySelector('.kicker .txt'); if (k && get('kicker')) k.textContent = get('kicker');

  // ---------- contagem ----------
  const box = document.querySelector('.contagem'), barra = document.querySelector('.barra');
  const opcional = box && box.dataset.opcional !== undefined;
  if (box && opcional && !q.has('min') && !q.has('seg')) { box.remove(); barra && barra.remove(); }
  else if (box) {
    const total = (parseFloat(get('min') || box.dataset.min || '5') * 60) + (parseInt(get('seg'), 10) || 0);
    const t = box.querySelector('.t'), fill = barra && barra.firstElementChild;
    const fim = get('fim') || 'JÁ JÁ!', end = Date.now() + total * 1000;
    const draw = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      t.textContent = left > 0 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : fim;
      if (fill) fill.style.width = (total ? (1 - left / total) * 100 : 100) + '%';
      if (!left) clearInterval(timer);
    };
    const timer = setInterval(draw, 250); draw();
  }

  // ---------- recados na caixinha da câmera ----------
  const msg = document.querySelector('.recado .msg');
  if (msg) {
    const itens = q.getAll('recado').filter(Boolean).map(esc);
    [['insta', 'Instagram'], ['tiktok', 'TikTok'], ['twitch', 'Twitch'], ['yt', 'YouTube'], ['x', 'X'], ['discord', 'Discord']]
      .forEach(([key, nome]) => { if (get(key)) itens.push(`${nome}<br>${esc(get(key))}`); });
    if (!itens.length) itens.push(...JSON.parse(msg.dataset.padrao));
    msg.innerHTML = itens.map(h => `<span>${h}</span>`).join('');
    const els = [...msg.children]; let i = 0; els[0].classList.add('on');
    if (els.length > 1) setInterval(() => {
      const cur = els[i]; cur.classList.replace('on', 'off'); setTimeout(() => cur.classList.remove('off'), 700);
      i = (i + 1) % els.length; els[i].classList.add('on');
    }, 4500);
  }

  // ---------- créditos ----------
  const cred = document.querySelector('.creditos');
  if (cred) {
    const nomes = get('agradece').split(',').map(s => s.trim()).filter(Boolean);
    if (!nomes.length) cred.remove();
    else {
      const rolo = cred.querySelector('.rolo');
      rolo.innerHTML = '<h4>Valeu demais</h4>' + nomes.map(n => `<p>${esc(n)}</p>`).join('');
      rolo.style.animationDuration = Math.max(8, nomes.length * 2.2) + 's';
    }
  }
})();
