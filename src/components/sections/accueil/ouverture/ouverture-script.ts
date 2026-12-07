// JavaScript pur (envoyé tel quel dans le HTML) : décision, flyers sur canvas 2D, fermeture.
// Les conditions de niveau reprennent src/lib/device-tier.ts : seul le niveau « full » joue l'ouverture,
// et jamais en mouvement réduit (même avec ?immersion=full).
// Le mouvement de la roue ci-dessous (fonction `roll`) doit rester accordé aux keyframes de ouverture.css.
import { FLYER_MARKS, FLYER_PAPERS } from "../flyer-design";

export const OUVERTURE_SCRIPT = `(function () {
  var root = document.getElementById("ouverture");
  if (!root) return;
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var store = sessionStorage;
    var asked = new URLSearchParams(location.search).get("immersion");
    if (!/^(full|lite|static)$/.test(asked || "")) asked = store.getItem("srpm-immersion");
    else store.setItem("srpm-immersion", asked);
    if (asked && asked !== "full") return;
    if (!asked) {
      var n = navigator, c = n.connection || {};
      if (store.getItem("srpm-immersion-downgraded") === "1" || c.saveData ||
        /^(slow-2g|2g|3g)$/.test(c.effectiveType || "") || n.deviceMemory < 4 || n.hardwareConcurrency < 4) return;
    }
    if (store.getItem("srpm-ouverture") === "1" || location.hash || scrollY > 8) return;
    store.setItem("srpm-ouverture", "1");
  } catch (e) {
    return; // stockage bloqué : page directe plutôt qu'une ouverture rejouée à chaque fois
  }

  var skip = root.querySelector(".ouv-skip");
  var canvas = root.querySelector("canvas");
  var video = root.querySelector(".ouv-bg");
  var countEl = root.querySelector(".ouv-count");
  var frame = 0, timers = [], start = 0, exitAt = 0, done = false, playing = false, loadFrame = 0;
  var html = document.documentElement, overflowBefore = html.style.overflow;

  function close() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(loadFrame);
    timers.forEach(clearTimeout);
    html.style.overflow = overflowBefore;
    video.pause();
    video.removeAttribute("src");
    video.load();
    skip.removeEventListener("click", close);
    removeEventListener("keydown", onKey);
    removeEventListener("wheel", close);
    removeEventListener("touchmove", close);
    document.removeEventListener("visibilitychange", onVisibility);
    if (document.activeElement === skip) skip.blur();
    canvas.width = canvas.height = 0;
    root.setAttribute("data-state", "done");
  }
  function onKey(e) {
    if (e.key === "Escape") close();
  }
  function onVisibility() {
    cancelAnimationFrame(frame);
    if (!document.hidden && !done) frame = requestAnimationFrame(draw);
  }

  // Étape 1 : chargement (la page se charge dessous), puis étape 2 : choix du son, étape 3 : impression du nom
  root.setAttribute("data-state", "load");
  html.style.overflow = "hidden";
  skip.addEventListener("click", close);
  addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisibility);

  // Vidéo de fond (boucle muette déjà optimisée), choisie selon l'écran
  video.src = innerWidth < 768
    ? "/media/optimise/ouverture-fond-540.mp4"
    : "/media/optimise/ouverture-fond-720.mp4";
  video.addEventListener("canplay", function () {
    video.setAttribute("data-ready", "");
    video.play().catch(function () {});
  }, { once: true });
  video.load();

  // Compteur : monte jusqu'à 90 % avec le temps, finit quand la page est chargée (1,3 s au minimum)
  var loadStart = performance.now(), shown = 0;
  function tick(now) {
    if (done || playing) return;
    var t = (now - loadStart) / 1000;
    var target = Math.min(90, t / 1.3 * 90);
    if (document.readyState === "complete") target = Math.min(100, Math.max(target, (t - 1.3) / 0.35 * 10 + 90));
    if (target > shown) shown = Math.min(100, shown + Math.max(1, (target - shown) * 0.25));
    countEl.textContent = Math.round(shown);
    root.style.setProperty("--p", shown / 100);
    if (shown >= 99.5) {
      countEl.textContent = "100";
      root.setAttribute("data-state", "choose");
      var first = root.querySelector(".ouv-enter--sound");
      first.focus({ preventScroll: true });
      return;
    }
    loadFrame = requestAnimationFrame(tick);
  }
  loadFrame = requestAnimationFrame(tick);
  // Sécurité : même si la page tarde, le choix s'affiche à 4 s
  timers.push(setTimeout(function () {
    if (!playing && root.getAttribute("data-state") === "load") {
      cancelAnimationFrame(loadFrame);
      root.setAttribute("data-state", "choose");
      root.querySelector(".ouv-enter--sound").focus({ preventScroll: true });
    }
  }, 4000));

  // Son d'entrée synthétisé (aucun fichier à télécharger) : souffle qui monte puis impact grave
  function whoosh() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ac = new AC(), now = ac.currentTime;
      var master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.5, now + 0.9);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      master.connect(ac.destination);
      var len = ac.sampleRate * 2.6, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var noise = ac.createBufferSource();
      noise.buffer = buf;
      var band = ac.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 1.4;
      band.frequency.setValueAtTime(220, now);
      band.frequency.exponentialRampToValueAtTime(5200, now + 1.0);
      band.frequency.exponentialRampToValueAtTime(600, now + 2.4);
      noise.connect(band);
      band.connect(master);
      noise.start(now);
      var kick = ac.createOscillator(), kg = ac.createGain();
      kick.frequency.setValueAtTime(140, now + 1.0);
      kick.frequency.exponentialRampToValueAtTime(40, now + 1.5);
      kg.gain.setValueAtTime(0.0001, now);
      kg.gain.setValueAtTime(0.9, now + 1.0);
      kg.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
      kick.connect(kg);
      kg.connect(ac.destination);
      kick.start(now + 1.0);
      kick.stop(now + 1.8);
    } catch (e) {}
  }

  // Musique d'ouverture (fichier généré) ; en cas d'échec de lecture, le souffle synthétisé prend le relais.
  // Elle continue sur l'accueil puis s'éteint en fondu (3 s) : on ne laisse jamais un son sans fin.
  function music() {
    var a = new Audio("/media/optimise/ouverture-musique.mp3");
    a.volume = 0.85;
    var fade = 0;
    a.addEventListener("error", whoosh, { once: true });
    var p = a.play();
    if (p && p.catch) p.catch(whoosh);
    setTimeout(function () {
      fade = setInterval(function () {
        a.volume = Math.max(0, a.volume - 0.85 / 30);
        if (a.volume <= 0) { clearInterval(fade); a.pause(); }
      }, 100);
    }, 6000);
  }

  // Étape 3 : l'utilisateur choisit d'entrer (avec ou sans le son)
  function enter(withSound) {
    if (playing || done) return;
    playing = true;
    cancelAnimationFrame(loadFrame);
    try { sessionStorage.setItem("srpm-sound", withSound ? "1" : "0"); } catch (e) {}
    if (withSound) music();
    root.setAttribute("data-state", "play");
    addEventListener("wheel", close, { passive: true });
    addEventListener("touchmove", close, { passive: true });
    skip.focus({ preventScroll: true });
    start = performance.now();
    frame = requestAnimationFrame(draw);
    timers.push(setTimeout(function () {
      if (document.readyState === "complete") leave();
      else addEventListener("load", leave, { once: true });
    }, 2100));
    timers.push(setTimeout(leave, 2250));
  }
  [].forEach.call(root.querySelectorAll(".ouv-enter"), function (b) {
    b.addEventListener("click", function () { enter(b.getAttribute("data-sound") === "1"); });
  });

  // ----- Flyers -----
  var ctx = canvas.getContext("2d");
  var w = root.clientWidth, h = root.clientHeight;
  var ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  var css = getComputedStyle(document.documentElement);
  function color(name) { return css.getPropertyValue(name).trim(); }

  function sprite(paper) {
    var s = document.createElement("canvas"), g = s.getContext("2d");
    s.width = 36;
    s.height = 48;
    g.fillStyle = color(paper);
    g.fillRect(0, 0, 36, 48);
    g.fillStyle = color("--color-on-neon");
    ${JSON.stringify(FLYER_MARKS)}.forEach(function (m) { g.fillRect(m[0], m[1], m[2], m[3]); });
    return s;
  }
  var sprites = ${JSON.stringify(FLYER_PAPERS)}.map(sprite);

  // Zone du nom (à laisser libre) : les flyers se rangent autour
  var box = [w, h, 0, 0];
  [].forEach.call(root.querySelectorAll(".ouv-name"), function (el) {
    var r = el.getBoundingClientRect();
    box = [Math.min(box[0], r.left), Math.min(box[1], r.top), Math.max(box[2], r.right), Math.max(box[3], r.bottom)];
  });

  // Position de la roue (0 à 1) : élan pendant 1 s, puis freinage pendant 1 s
  function roll(t) {
    if (t < 1) return 0.75 * t;
    var k = Math.max(0, 1 - (t - 1));
    return 0.75 + 0.25 * (1 - k * k * k);
  }
  function random(a, b) { return a + Math.random() * (b - a); }

  var count = w < 640 ? 30 : 70, flyers = [];
  for (var i = 0; i < count; i++) {
    var x = 0, y = 0;
    for (var tries = 0; tries < 40; tries++) {
      x = random(14, w - 14);
      y = random(18, h - 80);
      if ((x < box[0] - 16 || x > box[2] + 16 || y < box[1] - 20 || y > box[3] + 20) && Math.abs(y - h / 2) > 48) break;
    }
    flyers.push({
      born: (i / count) * 0.95, vx: random(-230, -30), vy: random(-300, 220), tx: x, ty: y,
      spin: random(-7, 7), rest: random(-0.35, 0.35), size: random(0.45, 0.8), lag: random(0, 0.2),
      gust: random(0.6, 1.4), img: sprites[i % 3]
    });
  }

  function draw(now) {
    if (done) return;
    var t = (now - start) / 1000;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (var j = 0; j < flyers.length; j++) {
      var f = flyers[j];
      if (t < f.born) continue;
      var age = Math.min(t, 1 + f.lag) - f.born;
      var px = roll(f.born) * w - 40 + f.vx * age * (1 - age * 0.3);
      var py = h / 2 + f.vy * age * (1 - age * 0.3) + 90 * age * age;
      var angle = f.spin * age, alpha = 1;
      var k = Math.min(1, Math.max(0, (t - 1 - f.lag) / 0.8));
      if (k > 0) {
        var e = 1 - Math.pow(1 - k, 3);
        px += (f.tx - px) * e;
        py += (f.ty - py) * e;
        angle += (f.rest - angle) * e;
      }
      if (exitAt && now > exitAt) {
        var gone = (now - exitAt) / 1000;
        px += gone * gone * 2600 * f.gust;
        py -= gone * gone * 500 * f.gust;
        angle += gone * 9 * f.gust;
        alpha = Math.max(0, 1 - gone / 0.6);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.drawImage(f.img, -18 * f.size, -24 * f.size, 36 * f.size, 48 * f.size);
      ctx.restore();
    }
    frame = requestAnimationFrame(draw);
  }

  function leave() {
    if (done || exitAt) return;
    exitAt = performance.now();
    root.setAttribute("data-state", "exit");
    timers.push(setTimeout(close, 680));
  }

  // Sortie (programmée dans enter) : 2,1 s après le choix si la page est prête, sinon dès qu'elle l'est, et à 2,25 s au plus tard
})();`;
