/* ═══════════════════════════════════════════════════════════════
   THE MECHANIC — flip cards 2

   Nine cards face down. Prizes are dealt by CLICK ORDER, not by position:
   whichever card the visitor turns next shows the next face of a script that
   was drawn once, at page load. The visitor always wins, on the 4th or the
   5th card (a coin flip per page load), with three "200% tot €500" cards.

     winAt = 4   opens 1..3 hold two WIN and one 100%, shuffled; open 4 = WIN
     winAt = 5   opens 1..4 hold two WIN, one 100% and one 150%, shuffled;
                 open 5 = WIN

   Rules the script keeps, by construction: exactly two WIN before the win,
   so a third one can only be the win; and 200% tot €500 is the biggest bonus
   on the board (owner, 2026-12-11): every other card is lower in percent
   AND in amount, or is free spins.

   Win sequence (timings in timing()):
     lock the board -> the three matches take the win state -> after a beat
     the opened non-matches dim and the unopened cards flip dimmed -> the claim
   button appears. TW.track('game_win') fires with the win state, and the
   offer pop-up (#cmp-offer) opens once, automatically, 1500 ms after the
   last flip begins. The claim button and the pop-up CTA are plain links to
   links.register: there is no form on this landing.

   Refresh = new game. Nothing persists.

   Ported from tw-flip-cards-lp/js/flip.js: shuffle, flipCard, setPips,
   announce, revealRest, onGridClick, the lock and the reduced-motion timings.
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var AUTO_OFFER_MS = 1500;

  /* The winning figures come from campaign.js § offer, so the card, the
     claim button and the pop-up can never disagree. The other cards are all
     smaller (see the header). `sub` is filled per language in render(). */
  function prizes(offer) {
    var cur = offer.currency || '';
    return {
      win:  { big: offer.percent, upto: cur + offer.amount },
      p150: { big: '150%', upto: cur + '200' },
      p100: { big: '100%', upto: cur + '100' },
      p50:  { big: '50%',  upto: cur + '250' },
      fs50: { big: '50',   fs: true }
    };
  }

  /* Fisher-Yates. Shuffles the PRIZES, never the DOM nodes: tab order stays
     the reading order. */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* The deck: what the 1st, 2nd ... winAt-th open will show. */
  function buildScript(winAt) {
    var before = winAt === 4 ? ['win', 'win', 'p100']
                             : ['win', 'win', 'p100', 'p150'];
    var s = shuffle(before);
    s.push('win');
    return s;
  }

  var REVEAL_CYCLE = ['p50', 'fs50', 'p150', 'p100'];

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* flip: the rotation (or the crossfade); hold: the beat between the last
     card landing and the board reacting; reveal: extra beat before the rest
     of the board turns. Same numbers as v1. */
  function timing() {
    return reducedMotion()
      ? { flip: 220, hold:  80, reveal:   0 }
      : { flip: 520, hold: 240, reveal: 240 };
  }

  TW.ready(function () {
    var grid    = document.getElementById('cmp-grid');
    var dots    = document.getElementById('cmp-dots');
    var counter = document.getElementById('cmp-counter');
    var hint    = document.getElementById('cmp-hint');
    var claim   = document.getElementById('cmp-claim');
    var offerEl = document.getElementById('cmp-offer');
    var live    = document.getElementById('cmp-live');
    var pill    = document.querySelector('.cmp-pill');
    if (!grid || !claim) return;

    var cells = Array.prototype.slice.call(grid.querySelectorAll('.cmp-cell'));
    var P = prizes(TW.config.offer || {});

    var winAt  = Math.random() < 0.5 ? 4 : 5;
    var script = buildScript(winAt);

    var state = {
      opened: 0,          /* cards turned by the visitor */
      locked: false,
      won: false,
      status: 'start',    /* start | good | almost | win */
      lastCard: null,
      offerOpened: false,
      sequenceStarted: false
    };

    /* ── text ────────────────────────────────────────────────── */

    function subText(key) {
      return P[key].fs ? TW.t('card.fs') : TW.t('card.upto') + ' ' + P[key].upto;
    }
    function prizeText(key) { return P[key].big + ' ' + subText(key); }

    function setLabel(cell) {
      var btn = cell.querySelector('.cmp-card');
      var n = cells.indexOf(cell) + 1;
      var label;
      /* data-taken, not data-face: face lands two frames after the click, and
         a label (or any "is it open" test) must agree with the click guard. */
      if (!cell.hasAttribute('data-taken')) {
        label = TW.t('card.back', { n: n });
      } else {
        label = TW.t(cell.hasAttribute('data-win') ? 'card.win' : 'card.face',
                     { n: n, prize: prizeText(cell.dataset.prize) });
      }
      btn.setAttribute('aria-label', label);
    }

    function announce(text) {
      /* Cleared first so an identical sentence is announced again. */
      live.textContent = '';
      window.setTimeout(function () { live.textContent = text; }, 30);
    }

    function setPips(n) {
      var pips = dots.children;
      for (var i = 0; i < pips.length; i++) {
        if (i < n) pips[i].setAttribute('data-on', '');
        else pips[i].removeAttribute('data-on');
      }
    }

    function render() {
      counter.textContent = TW.t('counter', { n: state.opened });
      hint.textContent = TW.t('status.' + state.status);
      setPips(state.opened);
      cells.forEach(setLabel);
    }

    /* ── the face ────────────────────────────────────────────── */

    function img(cls, src) {
      var el = document.createElement('img');
      el.className = cls;
      el.src = 'campaign/assets/' + src;
      el.alt = '';
      el.setAttribute('aria-hidden', 'true');
      el.decoding = 'async';
      return el;
    }

    /* Built when the card is turned, so the markup that paints first carries
       nine backs and nothing else. aria-hidden: the button's own label says
       what the card shows. */
    function buildFace(key) {
      var face = document.createElement('span');
      face.className = 'cmp-face cmp-face--front';
      face.setAttribute('aria-hidden', 'true');

      face.appendChild(img('cmp-face__bg', 'card-face-bg.svg'));
      face.appendChild(img('cmp-face__rays', 'card-face-rays.svg'));
      face.appendChild(img('cmp-face__glow', 'card-face-glow.svg'));
      ['tl', 'tr', 'bl', 'br'].forEach(function (c) {
        face.appendChild(img('cmp-face__corner cmp-face__corner--' + c, 'card-face-corner-' + c + '.svg'));
      });
      face.appendChild(img('cmp-face__orn cmp-face__orn--top', 'card-face-orn-top.svg'));
      face.appendChild(img('cmp-face__orn cmp-face__orn--bottom', 'card-face-orn-bottom.svg'));

      var sheen = document.createElement('span');
      sheen.className = 'cmp-face__sheen';
      face.appendChild(sheen);

      var text = document.createElement('span');
      text.className = 'cmp-face__text';
      [['big', P[key].big], ['sub', subText(key)]].forEach(function (l) {
        var line = document.createElement('span');
        line.className = 'cmp-face__' + l[0];
        line.textContent = l[1];
        text.appendChild(line);
      });
      face.appendChild(text);
      return face;
    }

    function turn(cell, key, dim) {
      var btn = cell.querySelector('.cmp-card');
      /* The ONE synchronous "this card is taken" mark. Every "is it open or
         available" test reads it, never data-face (set two frames later). */
      cell.setAttribute('data-taken', '');
      cell.dataset.prize = key;
      cell.querySelector('.cmp-flip').appendChild(buildFace(key));
      if (dim) cell.setAttribute('data-dim', '');
      /* One frame with the face in the tree and the card still showing its
         back, then the attribute the transition runs on. */
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          cell.dataset.face = 'front';
          btn.setAttribute('aria-pressed', 'true');
          setLabel(cell);
        });
      });
    }

    /* ── the game ────────────────────────────────────────────── */

    function flipCard(cell) {
      /* Taken first, before anything reads state or schedules a frame: a second
         click on the same card in the next millisecond finds it already gone. */
      if (cell.hasAttribute('data-taken') || state.locked || state.opened >= winAt) return;
      cell.setAttribute('data-taken', '');

      var key = script[state.opened];
      var isWin = state.opened === winAt - 1;

      /* Lock before the winning flip starts, so a fast clicker cannot turn a
         tenth card while the win sequence runs. */
      if (isWin) state.locked = true;

      state.opened += 1;
      state.lastCard = cell.querySelector('.cmp-card');
      cell.setAttribute('data-opened', '');
      turn(cell, key, false);

      if (isWin) {
        runWinSequence();
      } else {
        /* "Almost" only when the very next card is the win: two 250k are
           open AND this was the open before the win. */
        state.status = state.opened === winAt - 1 ? 'almost' : 'good';
        render();
        announce(counter.textContent + '. ' + hint.textContent);
      }
    }

    function revealRest() {
      var rest = cells.filter(function (c) { return !c.hasAttribute('data-taken'); });
      /* Mark them all now: the turns below are staggered, and nothing may pick
         a card that is waiting for its turn. */
      rest.forEach(function (c) { c.setAttribute('data-taken', ''); });
      var step = Math.round(timing().flip / 8);
      rest.forEach(function (cell, i) {
        window.setTimeout(function () {
          turn(cell, REVEAL_CYCLE[i % REVEAL_CYCLE.length], true);
        }, i * step);
      });
    }

    function showClaim() {
      claim.hidden = false;
      pill.hidden = true;     /* the claim takes the pill's row; the win line stays above it */
      /* hidden -> visible is a two-step: display cannot transition. */
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { claim.classList.add('is-on'); });
      });
    }

    function runWinSequence() {
      if (state.sequenceStarted) return;
      state.sequenceStarted = true;
      var T = timing();

      /* 1. the flip lands, the three matches take the win state */
      window.setTimeout(function () {
        cells.forEach(function (c) {
          if (c.dataset.prize === 'win') c.setAttribute('data-win', '');
          setLabel(c);
        });
        state.won = true;
        state.status = 'win';
        render();
        announce(counter.textContent + '. ' + hint.textContent);
        TW.track('game_win', { mechanic: 'flip-cards-2', opens: winAt });
      }, T.flip);

      /* 2. after a beat: non-matches dim, the unopened cards turn, claim */
      window.setTimeout(function () {
        cells.forEach(function (c) {
          if (c.hasAttribute('data-opened') && !c.hasAttribute('data-win')) c.setAttribute('data-dim', '');
        });
        grid.setAttribute('data-phase', 'reveal');
        revealRest();
        showClaim();
      }, T.flip + T.hold + T.reveal);

      /* 3. the offer pop-up, once */
      window.setTimeout(function () {
        if (!state.offerOpened) openOffer();
      }, T.flip + AUTO_OFFER_MS);
    }

    /* ── the offer pop-up ────────────────────────────────────── */

    /* hidden -> visible is a two-step (display cannot transition): showModal,
       one frame, then the class the transition runs on. Closing reverses it
       and waits for the fade before close(). */
    function openOffer() {
      state.offerOpened = true;
      if (!offerEl || offerEl.open) return;
      if (state.lastCard) state.lastCard.focus({ preventScroll: true });
      offerEl.showModal();
      document.documentElement.classList.add('cmp-locked');
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { offerEl.classList.add('is-open'); });
      });
      TW.track('offer_open', { mechanic: 'flip-cards-2' });
    }

    function closeOffer() {
      if (!offerEl || !offerEl.open) return;
      offerEl.classList.remove('is-open');
      window.setTimeout(function () {
        offerEl.close();
      }, reducedMotion() ? 0 : 160);
    }

    if (offerEl) {
      offerEl.addEventListener('click', function (ev) {
        /* the close button, or a click on the backdrop (the dialog box itself) */
        if (ev.target === offerEl || (ev.target.closest && ev.target.closest('[data-cmp-close]'))) closeOffer();
      });
      offerEl.addEventListener('cancel', function (ev) { ev.preventDefault(); closeOffer(); });
      offerEl.addEventListener('close', function () {
        document.documentElement.classList.remove('cmp-locked');
        offerEl.classList.remove('is-open');
        if (state.lastCard) state.lastCard.focus({ preventScroll: true });
      });
    }

    grid.addEventListener('click', function (ev) {
      var cell = ev.target.closest ? ev.target.closest('.cmp-cell') : null;
      if (!cell || !grid.contains(cell)) return;
      flipCard(cell);   /* the guard is inside, on the synchronous mark */
    });

    /* The claim button is a link (links.register). While redirect.json has
       not answered it has no href; a click then opens the pop-up instead of
       doing nothing. */
    claim.addEventListener('click', function (ev) {
      if (!claim.hasAttribute('href')) { ev.preventDefault(); openOffer(); }
    });

    TW.on('lang', render);
    render();
  });
}());
