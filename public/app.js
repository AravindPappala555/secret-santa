(function () {
  'use strict';
  var C = window.SANTA_CONFIG;
  var $ = function (id) { return document.getElementById(id); };

  var token = '';       // proof of progress, issued by the server
  var seatInfo = null;  // hint text, sent by the server after the last question
  var finalInfo = null; // final message, sent by the server after the right seat number
  var TOO_MANY = 'Too many wrong tries. Please wait a few minutes.';
  var OFFLINE = 'Could not reach the server. Check your connection and try again.';

  function show(id) {
    document.querySelectorAll('.stage').forEach(function (s) { s.classList.remove('active'); });
    $(id).classList.add('active');
    window.scrollTo(0, 0);
  }
  function shake(card) {
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  }
  function fail(el, msg, card) { el.textContent = msg; shake(card); }

  // POST JSON to the server; always resolves with an object that has .status
  function api(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.status = r.status; return d; });
    }).catch(function () { return { status: 0 }; });
  }
  function problem(d) {
    if (d.status === 429) return TOO_MANY;
    if (d.status === 0) return OFFLINE;
    return 'Something went wrong. Please try again.';
  }

  // ----- Fill text from config (textContent only) -----
  $('login-title').textContent = C.login.title;
  $('login-sub').textContent = C.login.subtitle;

  // ----- Lights -----
  var lightsEl = $('lights');
  for (var i = 0; i < 18; i++) lightsEl.appendChild(document.createElement('i'));

  // ----- Login (checked on the server) -----
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    api('/api/login', { user: $('user').value, pass: $('pass').value }).then(function (d) {
      if (d.ok) { token = d.token; show('stage-love'); return; }
      var msg = d.status === 200 ? C.login.wrongMessage : problem(d);
      fail($('login-error'), msg, $('stage-login'));
    });
  });

  // ----- Picture helper: shows a picture, or a placeholder if the file is missing -----
  function setImage(img, ph, src) {
    ph.classList.add('hidden');
    if (!src) { img.classList.add('hidden'); return; }
    img.classList.remove('hidden');
    img.onerror = function () {
      img.classList.add('hidden');
      ph.textContent = '[add image: ' + src + ']';
      ph.classList.remove('hidden');
    };
    img.src = src;
  }

  // ----- Do you love movies? -----
  $('love-q').textContent = C.love.question;
  $('love-yes').textContent = C.love.yesLabel;
  $('love-no').textContent = C.love.noLabel;
  $('love-yes').addEventListener('click', function () { startQuiz(); });
  $('love-no').addEventListener('click', function () {
    $('poni-next').textContent = C.poni.buttonLabel;
    setImage($('poni-img'), $('poni-ph'), C.poni.image);
    show('stage-poni');
  });
  $('poni-next').addEventListener('click', function () { startQuiz(); });

  // ----- Quiz: the server checks every answer -----
  var idx = 0;
  function startQuiz() { idx = 0; show('stage-quiz'); loadItem(); }
  function loadItem() {
    var it = C.movieQuiz[idx];
    $('qz-next').textContent = it.nextLabel || 'Next \u27A1\uFE0F';
    $('qz-title').textContent = 'Movie round';
    $('qz-progress').textContent = (idx + 1) + ' of ' + C.movieQuiz.length;
    setImage($('qz-img'), $('qz-ph'), it.image);
    $('qz-q').textContent = it.question;
    var box = $('qz-options');
    box.textContent = '';
    it.options.forEach(function (text, n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', function () { pick(n, b); });
      box.appendChild(b);
    });
    var r = $('qz-reply'); r.textContent = ''; r.className = 'reply';
    $('qz-next').classList.add('hidden');
  }
  function lockOptions(lock) {
    $('qz-options').querySelectorAll('button').forEach(function (b) { b.disabled = lock; });
  }
  function pick(n, b) {
    lockOptions(true);
    api('/api/answer', { token: token, q: idx, choice: n }).then(function (d) {
      var reply = $('qz-reply');
      if (d.status === 401) { window.location.reload(); return; }
      if (!d.ok) { reply.className = 'reply bad'; reply.textContent = problem(d); lockOptions(false); return; }
      token = d.token;
      if (d.seat) seatInfo = d.seat;
      var btns = $('qz-options').querySelectorAll('button');
      if (d.correct) {
        b.classList.add('good');
        reply.className = 'reply good';
        reply.textContent = d.message;
      } else {
        b.classList.add('bad');
        if (btns[d.answerIndex]) btns[d.answerIndex].classList.add('good');
        shake($('stage-quiz'));
        reply.className = 'reply bad';
        reply.textContent = d.message + (d.note ? '\n' + d.note : '');
      }
      $('qz-next').classList.remove('hidden');
    });
  }
  $('qz-next').addEventListener('click', function () {
    idx++;
    if (idx < C.movieQuiz.length) loadItem(); else startSeat();
  });

  // ----- Seat hint: she types the number, the server checks it -----
  function startSeat() {
    if (seatInfo) {
      $('seat-title').textContent = seatInfo.title;
      $('seat-formula').textContent = seatInfo.formula;
      $('seat-text').textContent = seatInfo.instructions;
    }
    show('stage-seat');
    $('seat-answer').focus();
  }
  $('seat-form').addEventListener('submit', function (e) {
    e.preventDefault();
    api('/api/seat', { token: token, value: $('seat-answer').value }).then(function (d) {
      if (d.ok) {
        finalInfo = d.final;
        $('seat-form').classList.add('hidden');
        $('seat-found').textContent = d.found;
        $('seat-found').classList.remove('hidden');
        $('seat-next').classList.remove('hidden');
        return;
      }
      fail($('seat-error'), d.message || problem(d), $('stage-seat'));
    });
  });
  $('seat-next').addEventListener('click', function () {
    if (!finalInfo) return;
    $('final-title').textContent = finalInfo.title;
    $('final-msg').textContent = finalInfo.message;
    show('stage-final');
    confetti();
  });

  // ----- Snow + confetti on one canvas -----
  var cv = $('snow'), ctx = cv.getContext('2d'), W, H, flakes = [], bits = [];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();
  var count = Math.min(140, Math.floor(W / 8));
  for (var k = 0; k < count; k++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 3, s: .4 + Math.random() * 1.2, d: Math.random() * Math.PI * 2 });
  function confetti() {
    if (reduce) return;
    var colors = ['#ff4d5e', '#ffd166', '#4be38b', '#6cc8ff', '#ffffff'];
    for (var n = 0; n < 160; n++) bits.push({ x: W / 2, y: H / 3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12 - 2, w: 5 + Math.random() * 6, h: 8 + Math.random() * 6, c: colors[n % colors.length], life: 160 + Math.random() * 80 });
  }
  function frame() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    flakes.forEach(function (f) {
      f.y += f.s; f.d += .01; f.x += Math.sin(f.d) * .5;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    });
    bits = bits.filter(function (b) { return b.life > 0; });
    bits.forEach(function (b) {
      b.vy += .25; b.x += b.vx; b.y += b.vy; b.life--;
      ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    requestAnimationFrame(frame);
  }
  if (!reduce) frame();
})();
