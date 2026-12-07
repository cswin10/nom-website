/* Newton Old Market — interactions
   Reveal on scroll, nav state, mobile menu. */

(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- nav: solid on scroll ---------- */
  var nav = document.getElementById('nav');
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- mobile menu ---------- */
  var burger = document.getElementById('navBurger');
  var links = document.getElementById('navLinks');

  if (burger && links) {

  function closeMenu() {
    burger.classList.remove('open');
    links.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
  }

  burger.addEventListener('click', function () {
    var open = links.classList.toggle('open');
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  links.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') closeMenu();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  }

  /* ---------- reveal on scroll (staggered per section) ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  // stagger siblings that enter together
  var bySection = new Map();
  revealEls.forEach(function (el) {
    var section = el.closest('section, footer') || document.body;
    if (!bySection.has(section)) bySection.set(section, []);
    bySection.get(section).push(el);
  });
  bySection.forEach(function (els) {
    els.forEach(function (el, i) {
      el.style.setProperty('--d', Math.min(i * 0.08, 0.5) + 's');
    });
  });

  if ('IntersectionObserver' in window && !prefersReduced) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- hero video ----------
     Sources are attached here rather than in the markup so phones only ever
     fetch the light encode. play() is called straight away: iOS Safari does
     not buffer (so never fires canplay) until playback is asked for. The
     film fades in over the poster once frames are actually moving, and the
     Pause / Play control means it can always be stopped or started by hand. */
  var heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    var filmBtn = document.getElementById('heroFilm');
    var userPaused = false;
    var lastRefusal = '';

    var small = window.matchMedia('(max-width: 880px)').matches;
    var upright = small && window.matchMedia('(orientation: portrait)').matches;
    Array.prototype.forEach.call(heroVideo.querySelectorAll('source'), function (src) {
      src.src = (upright && src.dataset.portrait) || (small && src.dataset.mobile) || src.dataset.src;
    });

    // browsers only allow unprompted playback when these are set before play()
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.playsInline = true;
    heroVideo.autoplay = true;
    heroVideo.preload = 'auto';

    var showVideo = function () { heroVideo.classList.add('ready'); };
    heroVideo.addEventListener('playing', showVideo);
    heroVideo.addEventListener('timeupdate', function onTime() {
      if (heroVideo.currentTime > 0) {
        showVideo();
        heroVideo.removeEventListener('timeupdate', onTime);
      }
    });

    var syncBtn = function () {
      if (!filmBtn) return;
      filmBtn.textContent = heroVideo.paused ? 'Play film' : 'Pause film';
      filmBtn.classList.toggle('is-paused', heroVideo.paused);
    };
    heroVideo.addEventListener('play', syncBtn);
    heroVideo.addEventListener('pause', syncBtn);

    var startVideo = function () {
      var playing = heroVideo.play();
      if (playing && playing.catch) {
        playing.catch(function (err) {
          lastRefusal = (err && err.name) || 'refused';
          syncBtn();
        });
      }
    };

    if (filmBtn) {
      filmBtn.hidden = false;
      filmBtn.addEventListener('click', function () {
        if (heroVideo.paused) {
          userPaused = false;
          startVideo();
        } else {
          userPaused = true;
          heroVideo.pause();
        }
      });
    }

    heroVideo.load();
    startVideo();
    syncBtn();

    // Low Power Mode and data savers refuse unprompted playback, so try
    // again on the first touch, and whenever the tab comes back into view
    var nudge = function () {
      if (heroVideo.paused && !userPaused) startVideo();
    };
    ['touchstart', 'click', 'keydown', 'scroll'].forEach(function (evt) {
      window.addEventListener(evt, nudge, { passive: true, once: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) nudge();
    });

    // add ?video to the address to see what the browser is doing with the film
    if (/[?&]video\b/.test(window.location.search)) {
      var readout = document.createElement('pre');
      readout.style.cssText = 'position:fixed;left:8px;top:8px;z-index:999;margin:0;padding:8px 10px;' +
        'background:rgba(0,0,0,.82);color:#fff;font:12px/1.5 monospace;white-space:pre-wrap;max-width:92vw';
      document.body.appendChild(readout);
      var probe = document.createElement('video');
      setInterval(function () {
        readout.textContent = [
          'reduced motion: ' + prefersReduced,
          'can play mp4: ' + (probe.canPlayType('video/mp4; codecs="avc1.64001f"') || 'no'),
          'can play webm: ' + (probe.canPlayType('video/webm; codecs="vp9"') || 'no'),
          'source: ' + (heroVideo.currentSrc.split('/').pop() || 'none'),
          'paused: ' + heroVideo.paused + '  time: ' + heroVideo.currentTime.toFixed(1),
          'readyState: ' + heroVideo.readyState + '  networkState: ' + heroVideo.networkState,
          'error: ' + (heroVideo.error ? heroVideo.error.code + ' ' + (heroVideo.error.message || '') : 'none'),
          'play refused: ' + (lastRefusal || 'no'),
          'shown: ' + heroVideo.classList.contains('ready'),
          navigator.userAgent
        ].join('\n');
      }, 400);
    }
  }

  /* ---------- cookie consent + the map it gates ---------- */
  var KEY = 'nom-cookie-choice';
  var bar = document.getElementById('cookieBar');
  var mapBox = document.getElementById('visitMap');

  function readChoice() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function writeChoice(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }

  function loadMap() {
    if (!mapBox || mapBox.querySelector('iframe')) return;
    var frame = document.createElement('iframe');
    frame.src = mapBox.getAttribute('data-map-src');
    frame.title = 'Map of Newton Old Market, Market Street, Newton Abbot';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    frame.setAttribute('allowfullscreen', '');
    mapBox.innerHTML = '';
    mapBox.appendChild(frame);
  }

  // while the bar is up, keep its height clear so it never sits on content
  function padForBar() {
    if (!bar || bar.hidden) { document.body.style.paddingBottom = ''; return; }
    document.body.style.paddingBottom = bar.offsetHeight + 'px';
  }

  var choice = readChoice();
  if (choice === 'accepted') {
    loadMap();
  } else if (!choice && bar) {
    bar.hidden = false;
    padForBar();
    window.addEventListener('resize', padForBar);
  }

  function settle(value) {
    writeChoice(value);
    if (bar) bar.hidden = true;
    document.body.style.paddingBottom = '';
    if (value === 'accepted') loadMap();
  }

  var accept = document.getElementById('cookieAccept');
  var decline = document.getElementById('cookieDecline');
  if (accept) accept.addEventListener('click', function () { settle('accepted'); });
  if (decline) decline.addEventListener('click', function () { settle('declined'); });

  // loading the map by hand is itself consent for the map
  var loadBtn = document.getElementById('loadMap');
  if (loadBtn) loadBtn.addEventListener('click', function () { settle('accepted'); });

  var reset = document.getElementById('resetCookieChoice');
  if (reset) {
    reset.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      reset.textContent = 'Choice cleared, the banner will return';
      reset.disabled = true;
    });
  }

  /* ---------- footer year ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
