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
  var frame = 0, timers = [], start = 0, exitAt = 0, done = false;

  function close() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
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

  root.setAttribute("data-state", "play");
  skip.addEventListener("click", close);
  addEventListener("keydown", onKey);
  addEventListener("wheel", close, { passive: true });
  addEventListener("touchmove", close, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  skip.focus({ preventScroll: true });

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

  // Sortie : à 2,1 s si la page est prête, sinon dès qu'elle l'est, et à 2,25 s au plus tard
  start = performance.now();
  frame = requestAnimationFrame(draw);
  timers.push(setTimeout(function () {
    if (document.readyState === "complete") leave();
    else addEventListener("load", leave, { once: true });
  }, 2100));
  timers.push(setTimeout(leave, 2250));
})();`;
