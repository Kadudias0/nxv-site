/* Nexus Souls — efeitos vivos do overlay.
   Opções pela URL:
     ?fumaca=1.5     intensidade da fumaça (0 desliga, padrão 1)
     ?faiscas=1      quantidade de faíscas (0 desliga, padrão 1)
     ?raios=0        desliga os relâmpagos
     ?brilho=0       desliga o reflexo de luz
     ?fps=30         limita os quadros por segundo (economiza PC; padrão 60)
     ?seguidor=Nome&inscrito=Nome&doacao=Nome+R$10   preenche os campos de baixo
     ?preview=1      fundo xadrez para testar no navegador (não use no OBS)
*/
(function () {
  const q = new URLSearchParams(location.search);
  const num = (k, d) => { const v = parseFloat(q.get(k)); return isNaN(v) ? d : v; };
  if (q.has('preview')) document.body.classList.add('preview');

  const W = 1920, H = 1080;
  // buracos (onde ficam o jogo e a câmera) — nada é desenhado por cima deles
  // nas telas cheias (começando/pausa/encerrando) a fumaça também passa por dentro do quadro
  const TELA = document.body.dataset.modo === 'tela';
  const HOLES = TELA ? [] : [[339, 137, 1455, 806], [29, 709, 437, 240]];
  const FUMACA = num('fumaca', 1), FAISCAS = num('faiscas', 1);
  const RAIOS = q.get('raios') !== '0', BRILHO = q.get('brilho') !== '0';
  const FPS = Math.min(60, Math.max(15, num('fps', 60)));

  // ---------- campos de último seguidor / inscrito / doação ----------
  ['seguidor', 'inscrito', 'doacao'].forEach(k => {
    const v = (q.get(k) || '').trim(); const el = document.getElementById(k);
    if (v && el) { el.textContent = v; el.classList.add('on'); }
  });

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];

  // ---------- sprites de fumaça (nuvens suaves geradas na hora) ----------
  const CORES = [[120, 40, 255], [150, 70, 255], [90, 25, 200], [175, 110, 255]];
  function puff(c) {
    const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
    const g = cv.getContext('2d'); g.filter = 'blur(10px)';
    for (let i = 0; i < 26; i++) {
      const r = rand(30, 80), x = s / 2 + rand(-55, 55), y = s / 2 + rand(-55, 55);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},.3)`);
      gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    return cv;
  }
  const PUFFS = [];
  for (let i = 0; i < 8; i++) PUFFS.push(puff(CORES[i % CORES.length]));

  // sprite de brilho para as faíscas
  const spark = (() => {
    const s = 32, cv = document.createElement('canvas'); cv.width = cv.height = s;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(200,150,255,.9)');
    gr.addColorStop(1, 'rgba(120,40,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); return cv;
  })();

  // ---------- de onde a fumaça sai ----------
  // [x0, y0, x1, y1, peso]  — chão, personagem à esquerda, torres à direita, céu
  const ZONAS = [
    [0, 980, 1920, 1110, 5],
    [0, 300, 340, 1080, 3],
    [1795, 150, 1920, 1080, 2],
    [700, 0, 1700, 150, 1.2],
  ];
  if (TELA) ZONAS.push([340, 700, 1800, 1000, 4], [340, 140, 1800, 700, 1.5]);
  const pesoTotal = ZONAS.reduce((s, z) => s + z[4], 0);
  function zona() { let r = Math.random() * pesoTotal; for (const z of ZONAS) { if ((r -= z[4]) <= 0) return z; } return ZONAS[0]; }

  function novaFumaca(inicio) {
    const z = zona(), life = rand(7, 14);
    return {
      x: rand(z[0], z[2]), y: rand(z[1], z[3]),
      vx: rand(-14, 14), vy: rand(-38, -14),
      size: rand(180, 440), grow: rand(14, 40),
      rot: rand(0, 6.28), vr: rand(-.25, .25),
      a: rand(.35, .8), img: pick(PUFFS),
      life, t: inicio ? rand(0, life) : 0,
    };
  }
  function novaFaisca(inicio) {
    const z = Math.random() < .55 ? ZONAS[0] : Math.random() < .6 ? ZONAS[1] : ZONAS[2];
    const life = rand(2.5, 6);
    return {
      x: rand(z[0], z[2]), y: rand(Math.max(z[1], 300), z[3]),
      vx: rand(-15, 15), vy: rand(-110, -40), sway: rand(.5, 2), ph: rand(0, 6.28),
      size: rand(4, 13), life, t: inicio ? rand(0, life) : 0, hue: Math.random() < .2,
    };
  }

  const fumaca = Array.from({ length: Math.round(65 * FUMACA) }, () => novaFumaca(true));
  const faiscas = Array.from({ length: Math.round(80 * FAISCAS) }, () => novaFaisca(true));

  const fx = document.getElementById('fx'), c = fx.getContext('2d');
  // fumaça é desfocada: meia resolução fica igual e pesa 4x menos (?qualidade=alta para tela cheia)
  if (q.get('qualidade') === 'alta') { fx.width = W; fx.height = H; }
  const ESC = fx.width / W;

  // ---------- relâmpagos ----------
  let flash = 0, proxRaio = performance.now() + rand(4000, 9000), raio = null;
  function geraRaio() {
    const pts = []; let x = rand(780, 1700), y = 0;
    while (y < 135) { pts.push([x, y]); x += rand(-35, 35); y += rand(12, 26); }
    pts.push([x, 135]); return pts;
  }

  // ---------- reflexo de luz ----------
  const br = document.getElementById('brilho'), bc = br.getContext('2d');
  const mapa = new Image(); mapa.src = 'brilho.png';
  let proxBrilho = performance.now() + 1500;

  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    acc += now - last; last = now;
    if (acc < 1000 / FPS - 1) return;
    const dt = Math.min(acc / 1000, .1); acc = 0;
    const t = now / 1000;

    c.setTransform(ESC, 0, 0, ESC, 0, 0);
    c.clearRect(0, 0, W, H);

    // lua pulsando
    const lua = .22 + .14 * Math.sin(t * .8);
    let g = c.createRadialGradient(1265, 120, 30, 1265, 120, 330);
    g.addColorStop(0, `rgba(170,110,255,${lua})`); g.addColorStop(1, 'rgba(120,40,255,0)');
    c.fillStyle = g; c.fillRect(900, 0, 740, 460);

    // olho do personagem brilhando (com piscada forte de vez em quando)
    const forte = Math.max(0, Math.sin(t * .9) ** 24);
    const olho = .45 + .25 * Math.sin(t * 2.3) + .6 * forte;
    g = c.createRadialGradient(227, 331, 0, 227, 331, 46 + 40 * forte);
    g.addColorStop(0, `rgba(235,210,255,${Math.min(1, olho)})`);
    g.addColorStop(.3, `rgba(160,80,255,${olho * .6})`);
    g.addColorStop(1, 'rgba(120,40,255,0)');
    c.fillStyle = g; c.fillRect(140, 245, 175, 175);

    // fumaça (empilha normal, sem estourar; o modo "screen" da página faz ela brilhar)
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < fumaca.length; i++) {
      const p = fumaca[i]; p.t += dt;
      if (p.t > p.life) { fumaca[i] = novaFumaca(false); continue; }
      p.x += (p.vx + Math.sin(t * .4 + i) * 8) * dt; p.y += p.vy * dt;
      p.size += p.grow * dt; p.rot += p.vr * dt;
      const k = p.t / p.life, a = p.a * Math.sin(Math.PI * k) * .8;
      c.globalAlpha = a;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      c.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
      c.restore();
    }

    // faíscas subindo
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < faiscas.length; i++) {
      const p = faiscas[i]; p.t += dt;
      if (p.t > p.life || p.y < -20) { faiscas[i] = novaFaisca(false); continue; }
      p.x += (p.vx + Math.sin(t * p.sway + p.ph) * 30) * dt; p.y += p.vy * dt;
      const k = p.t / p.life;
      c.globalAlpha = Math.sin(Math.PI * k) * (.6 + .4 * Math.sin(t * 9 + p.ph));
      const s = p.size * (p.hue ? 1.6 : 1);
      c.drawImage(spark, p.x - s / 2, p.y - s / 2, s, s);
    }
    c.globalAlpha = 1;

    // relâmpago
    if (RAIOS && now > proxRaio) { flash = 1; raio = geraRaio(); proxRaio = now + rand(7000, 16000); }
    if (flash > 0) {
      const f = flash * (Math.random() < .3 ? .3 : 1);
      c.fillStyle = `rgba(150,90,255,${.35 * f})`; c.fillRect(0, 0, W, H);
      if (raio && flash > .5) {
        c.strokeStyle = `rgba(235,220,255,${f})`; c.lineWidth = 3; c.shadowColor = '#b27bff'; c.shadowBlur = 25;
        c.beginPath(); raio.forEach(([x, y], j) => j ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
        c.shadowBlur = 0;
      }
      flash -= dt * 2.2;
    }
    c.globalCompositeOperation = 'source-over';

    // limpa os buracos: o jogo e a câmera ficam sempre limpos
    for (const h of HOLES) c.clearRect(h[0], h[1], h[2], h[3]);

    // reflexo de luz atravessando a arte a cada ~8 s
    if (BRILHO && mapa.complete && mapa.naturalWidth) {
      const dur = 2.6, d = (now - proxBrilho) / 1000;
      if (d >= 0 && d <= dur) {
        const pos = -600 + (W + 1200) * (d / dur);
        bc.clearRect(0, 0, W, H);
        bc.globalCompositeOperation = 'source-over'; bc.drawImage(mapa, 0, 0, W, H);
        bc.globalCompositeOperation = 'source-in';
        const lg = bc.createLinearGradient(pos - 300, 0, pos + 300, H * .35);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(240,225,255,.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        bc.fillStyle = lg; bc.fillRect(0, 0, W, H);
      } else if (d > dur) {
        bc.clearRect(0, 0, W, H); proxBrilho = now + rand(6000, 10000);
      }
    }
  }
  requestAnimationFrame(frame);
})();
