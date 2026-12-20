/* ==========================================================================
   RoundOne AI - Hybrid Motion.dev (v12) + Anime.js (v4) Visual Telemetry
   Powers full-page scroll-linked choreography, viewport springs, staggered
   micro-interactions, interactive ROI bars, screening funnels & About gauges.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RoundOneTelemetry = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var currentVolume = 100;
  var chartsAnimatedOnce = false;
  var initialized = false;

  function reducedMotion() {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function hasMotion() {
    return (
      typeof window !== 'undefined' && window.Motion && typeof window.Motion.animate === 'function'
    );
  }

  function animeCall(targets, opts) {
    if (window.RoundOneMotion && typeof window.RoundOneMotion.animeRun === 'function') {
      return window.RoundOneMotion.animeRun(targets, opts);
    }
    if (typeof window !== 'undefined' && window.anime) {
      if (typeof window.anime.animate === 'function') {
        return window.anime.animate(targets, opts);
      }
      if (typeof window.anime === 'function') {
        return window.anime(Object.assign({ targets: targets }, opts));
      }
    }
    return null;
  }

  function animeStagger(val) {
    if (
      typeof window !== 'undefined' &&
      window.anime &&
      typeof window.anime.stagger === 'function'
    ) {
      return window.anime.stagger(val);
    }
    return function (_el, i) {
      return i * val;
    };
  }

  function animateNumber(el, targetVal, formatter, durationMs) {
    if (!el) return;
    if (reducedMotion()) {
      el.textContent = formatter(targetVal);
      return;
    }
    var state = { value: parseFloat(el.dataset.lastVal || '0') || 0 };
    el.dataset.lastVal = String(targetVal);
    animeCall(state, {
      value: targetVal,
      duration: durationMs || 850,
      ease: 'outExpo',
      onUpdate: function () {
        el.textContent = formatter(state.value);
      },
      onComplete: function () {
        el.textContent = formatter(targetVal);
      },
    });
  }

  function initHeaderScrollState() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    var hdr = document.querySelector('body > header');
    if (!hdr) return;
    var onScroll = function () {
      hdr.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function initScrollAndParallax() {
    if (!hasMotion() || reducedMotion()) return;
    var M = window.Motion;

    // 1. Global reading & scroll progress bar synced to Pendulum Ember gradient
    var progressBar = document.querySelector('.motion-scroll-bar');
    if (progressBar && typeof M.scroll === 'function') {
      try {
        M.scroll(M.animate(progressBar, { scaleX: [0, 1] }, { ease: 'linear' }));
      } catch (e) {}
    }

    // 2. Smooth 3D perspective settle on Section 1B Studio Window as visitor scrolls from Pendulum
    var studioFrame = document.querySelector('.mpl-tablet-frame');
    if (studioFrame && typeof M.scroll === 'function') {
      try {
        M.scroll(
          function (progress) {
            var p = Math.max(0, Math.min(1, progress || 0));
            var tilt = ((1 - p) * 2.2).toFixed(2);
            var lift = ((1 - p) * 14).toFixed(2);
            var scale = (0.985 + p * 0.015).toFixed(4);
            studioFrame.style.transform =
              'perspective(1400px) translate3d(0, ' +
              lift +
              'px, 0) rotateX(' +
              tilt +
              'deg) scale(' +
              scale +
              ')';
          },
          { target: studioFrame, offset: ['start end', 'center center'] },
        );
      } catch (e) {}
    }

    // 3. Dedicated Scroll-Scrubbed Storyboard Scene (#wp-scroll-scene)
    var sceneEl = document.getElementById('wp-scroll-scene');
    if (sceneEl && typeof M.scroll === 'function') {
      var cards = sceneEl.querySelectorAll('.mpl-step-card, .wp-scene-card');
      var lineFill = document.getElementById('wp-scroll-line-fill');
      var pctEl = document.getElementById('wp-scroll-pct');
      try {
        M.scroll(
          function (progress) {
            var rawT = Math.max(0, Math.min(1, (progress - 0.06) / 0.42));
            var t = 1 - Math.pow(1 - rawT, 3);
            var mobile = window.innerWidth <= 960;

            if (pctEl) pctEl.textContent = Math.round(t * 100) + '% Synced';
            if (lineFill) {
              lineFill.style.strokeDashoffset = String(Math.round(900 * (1 - t)));
            }

            cards.forEach(function (card, idx) {
              var spreadX = mobile ? 0 : idx === 0 ? 32 * (1 - t) : idx === 2 ? -32 * (1 - t) : 0;
              var rotZ = mobile ? 0 : idx === 0 ? -1.8 * (1 - t) : idx === 2 ? 1.8 * (1 - t) : 0;
              var liftY = (1 - t) * (idx === 1 ? 20 : 12);
              var sc = (0.95 + 0.05 * t).toFixed(4);
              card.style.opacity = (0.68 + 0.32 * t).toFixed(3);
              card.style.transform =
                'translate3d(' +
                spreadX.toFixed(2) +
                'px, ' +
                liftY.toFixed(2) +
                'px, 0) rotate(' +
                rotZ.toFixed(2) +
                'deg) scale(' +
                sc +
                ')';
              if (t >= 0.14 + idx * 0.28) {
                card.classList.add('is-active');
              } else {
                card.classList.remove('is-active');
              }
            });
          },
          { target: sceneEl, offset: ['start end', 'end start'] },
        );
      } catch (e) {}
    }

    // 4. Anime.js equalizer bars inside Step 02 Voice card
    var sceneBars = document.querySelectorAll('.wp-scene-eq span');
    if (sceneBars.length > 0) {
      sceneBars.forEach(function (bar, idx) {
        animeCall(bar, {
          height: ['7px', 15 + (idx % 3) * 5 + 'px', '8px'],
          duration: 620 + idx * 110,
          loop: true,
          ease: 'inOutSine',
        });
      });
    }
  }

  function initMotionRevealsAndGestures() {
    if (!hasMotion() || reducedMotion()) return;
    var M = window.Motion;

    if (typeof M.inView === 'function') {
      // A. Hero Studio Rubric meters fill on viewport enter (fallback & active)
      var rubricTracks = document.querySelectorAll('.studio-rubric-mini');
      if (rubricTracks.length > 0) {
        M.inView(
          rubricTracks,
          function (box) {
            if (box.dataset.rubricAnimated === '1') return;
            box.dataset.rubricAnimated = '1';
            var fills = box.querySelectorAll('.studio-rubric-fill');
            fills.forEach(function (fill, idx) {
              var target = fill.style.width || '90%';
              fill.style.width = '0%';
              animeCall(fill, {
                width: target,
                duration: 780,
                delay: idx * 95,
                ease: 'outExpo',
              });
            });
          },
          { amount: 0.2 },
        );
      }

      // B. Trusted Stack Strip staggered Anime.js cascade
      var trustStrip = document.querySelector('.mpl-trusted-strip');
      if (trustStrip) {
        M.inView(
          trustStrip,
          function () {
            if (trustStrip.dataset.animated === '1') return;
            trustStrip.dataset.animated = '1';
            var logos = trustStrip.querySelectorAll('.mpl-logo-item');
            if (logos.length > 0) {
              animeCall(logos, {
                translateY: [14, 0],
                opacity: [0, 1],
                duration: 560,
                delay: animeStagger(65),
                ease: 'outCubic',
              });
            }
          },
          { amount: 0.25 },
        );
      }

      // C. Benefits grid + icon kinetic pop via Anime.js + Motion
      var benefitsSection = document.getElementById('mpl-benefits-section');
      if (benefitsSection) {
        M.inView(
          benefitsSection,
          function () {
            if (benefitsSection.dataset.animated === '1') return;
            benefitsSection.dataset.animated = '1';
            var icons = benefitsSection.querySelectorAll('.mpl-benefit-icon');
            if (icons.length > 0) {
              animeCall(icons, {
                scale: [0.82, 1],
                rotate: [-6, 0],
                duration: 580,
                delay: animeStagger(80),
                ease: 'outBack',
              });
            }
          },
          { amount: 0.18 },
        );
      }

      // D. Numbered steps in Section 4 ("See the Big Picture")
      var numList = document.querySelector('.mpl-numbered-list');
      if (numList) {
        M.inView(
          numList,
          function () {
            if (numList.dataset.animated === '1') return;
            numList.dataset.animated = '1';
            var rows = numList.querySelectorAll('.mpl-numbered-row');
            if (rows.length > 0) {
              animeCall(rows, {
                translateX: [-14, 0],
                opacity: [0.35, 1],
                duration: 520,
                delay: animeStagger(75),
                ease: 'outCubic',
              });
            }
          },
          { amount: 0.22 },
        );
      }

      // E. Comparison table rows stagger
      var specTable = document.querySelector('.mpl-spec-table');
      if (specTable) {
        M.inView(
          specTable,
          function () {
            if (specTable.dataset.animated === '1') return;
            specTable.dataset.animated = '1';
            var trs = specTable.querySelectorAll('tbody tr');
            if (trs.length > 0) {
              animeCall(trs, {
                translateY: [10, 0],
                opacity: [0.4, 1],
                duration: 460,
                delay: animeStagger(60),
                ease: 'outCubic',
              });
            }
          },
          { amount: 0.2 },
        );
      }

      // F. General card & surface smooth spring reveal
      var revealTargets = document.querySelectorAll(
        '.telemetry-card, .bolt-bottom-banner, .front-pricing-card, .front-stat-card, .about-pipe-node, .mpl-benefit-col, .mpl-plan-card, .mpl-sculpture-frame, .mpl-warm-card, .mpl-spec-table-wrap, .mpl-final-cta',
      );
      if (revealTargets.length > 0) {
        M.inView(
          revealTargets,
          function (el) {
            if (el.dataset.motionRevealed === '1') return;
            el.dataset.motionRevealed = '1';
            M.animate(
              el,
              { y: [16, 0], opacity: [0.55, 1] },
              { duration: 0.48, ease: [0.16, 1, 0.3, 1] },
            );
          },
          { amount: 0.12 },
        );
      }

      // G. Visual Telemetry charts trigger
      var suiteEl = document.getElementById('visual-telemetry-suite');
      if (suiteEl) {
        M.inView(
          suiteEl,
          function () {
            if (!chartsAnimatedOnce) {
              chartsAnimatedOnce = true;
              animateTelemetryCharts();
            }
          },
          { amount: 0.16 },
        );
      }
    }

    // Tactile Motion spring hover lift across interactive cards & pills
    if (typeof M.hover === 'function') {
      var liftCards = document.querySelectorAll(
        '.mpl-logo-item, .mpl-benefit-col, .telemetry-card, .about-pipe-node, .mpl-plan-card, .mpl-step-card, .front-pricing-card, .front-stat-card',
      );
      if (liftCards.length > 0) {
        M.hover(liftCards, function (el) {
          M.animate(el, { y: -4 }, { type: 'spring', stiffness: 360, damping: 24 });
          return function () {
            M.animate(el, { y: 0 }, { type: 'spring', stiffness: 360, damping: 26 });
          };
        });
      }
    }

    // Tactile Motion press squish across all primary CTAs & controls
    if (typeof M.press === 'function') {
      var pressBtns = document.querySelectorAll(
        '.telemetry-vol-btn, .pd-cta-primary, .pd-cta-secondary, .mpl-btn-olive, .mpl-btn-botanical, .bolt-prompt-btn, #btn-header-trial',
      );
      if (pressBtns.length > 0) {
        M.press(pressBtns, function (el) {
          M.animate(el, { scale: 0.96 }, { duration: 0.1 });
          return function () {
            M.animate(el, { scale: 1 }, { type: 'spring', stiffness: 420, damping: 22 });
          };
        });
      }
    }
  }

  function animateTelemetryCharts() {
    var fills = document.querySelectorAll(
      '#visual-telemetry-suite .viz-bar-fill, #visual-telemetry-suite .funnel-bar-fill',
    );
    fills.forEach(function (bar, i) {
      var targetWidth = bar.getAttribute('data-target-width') || '50%';
      if (reducedMotion()) {
        bar.style.width = targetWidth;
        return;
      }
      animeCall(bar, {
        width: targetWidth,
        duration: 850,
        delay: i * 65,
        ease: 'outExpo',
      });
    });

    var arc = document.getElementById('telemetry-donut-arc');
    if (arc) {
      var targetOffset = parseFloat(arc.getAttribute('data-offset') || '17');
      arc.setAttribute('stroke-dashoffset', reducedMotion() ? String(targetOffset) : '289');
      if (reducedMotion()) {
        arc.style.strokeDashoffset = String(targetOffset);
      } else {
        animeCall(arc, {
          strokeDashoffset: [289, targetOffset],
          duration: 1150,
          ease: 'outExpo',
          onComplete: function () {
            arc.style.strokeDashoffset = String(targetOffset);
          },
        });
      }
    }

    var scoreEl = document.getElementById('telemetry-donut-score');
    if (scoreEl) {
      animateNumber(
        scoreEl,
        94,
        function (v) {
          return String(Math.round(v));
        },
        1000,
      );
    }

    setVolume(currentVolume, true);
  }

  function setVolume(vol, skipTabUpdate) {
    currentVolume = Number(vol) || 100;

    if (!skipTabUpdate) {
      document.querySelectorAll('.telemetry-vol-btn').forEach(function (btn) {
        var btnVol = Number(btn.getAttribute('data-vol'));
        if (btnVol === currentVolume) btn.classList.add('active');
        else btn.classList.remove('active');
      });
    }

    var roundOneCost = Math.round(currentVolume * 0.5);
    var manualCost = Math.round(currentVolume * 185);
    var savedDollars = Math.max(0, manualCost - roundOneCost);
    var savedHours = Math.round(currentVolume * 1.48);

    animateNumber(
      document.getElementById('viz-kpi-saved-usd'),
      savedDollars,
      function (v) {
        return '$' + Math.round(v).toLocaleString('en-US');
      },
      780,
    );
    animateNumber(
      document.getElementById('viz-kpi-saved-hrs'),
      savedHours,
      function (v) {
        return Math.round(v).toLocaleString('en-US') + ' hrs';
      },
      780,
    );

    var r1Label = document.getElementById('viz-cost-roundone');
    var karatLabel = document.getElementById('viz-cost-karat');
    var manualLabel = document.getElementById('viz-cost-manual');
    if (r1Label) r1Label.textContent = '$' + roundOneCost.toLocaleString('en-US') + ' ($0.50/ea)';
    if (karatLabel) karatLabel.textContent = '$' + (currentVolume * 150).toLocaleString('en-US');
    if (manualLabel) manualLabel.textContent = '$' + manualCost.toLocaleString('en-US');
  }

  function animateAboutCharts() {
    var ring = document.getElementById('about-efficiency-arc');
    if (ring) {
      var target = parseFloat(ring.getAttribute('data-offset') || '18');
      if (reducedMotion()) {
        ring.style.strokeDashoffset = String(target);
      } else {
        animeCall(ring, {
          strokeDashoffset: [289, target],
          duration: 1100,
          ease: 'outExpo',
          onComplete: function () {
            ring.style.strokeDashoffset = String(target);
          },
        });
      }
    }

    document.querySelectorAll('#front-tab-about .viz-bar-fill').forEach(function (bar, i) {
      var targetWidth = bar.getAttribute('data-target-width') || '50%';
      if (reducedMotion()) {
        bar.style.width = targetWidth;
      } else {
        animeCall(bar, {
          width: targetWidth,
          duration: 850,
          delay: i * 90,
          ease: 'outExpo',
        });
      }
    });
  }

  function refreshTab(tabName) {
    if (tabName === 'about') {
      setTimeout(animateAboutCharts, 60);
    } else if (tabName === 'home') {
      setTimeout(animateTelemetryCharts, 60);
    }
  }

  function animateDashboardPane(paneEl) {
    if (!paneEl || typeof document === 'undefined') return;
    if (reducedMotion()) return;
    var cards = paneEl.querySelectorAll(
      ':scope > .card, :scope > .grid-2 > .card, :scope > div > .card, .candidate-merit-card',
    );
    var list = Array.prototype.slice.call(cards, 0, 12);
    if (!list.length) return;
    animeCall(list, {
      opacity: [0.01, 1],
      translateY: [14, 0],
      duration: 420,
      delay: function (_el, i) {
        return Math.min(i * 42, 240);
      },
      ease: 'outCubic',
    });
  }

  function wrapDashboardSwitchTab() {
    if (typeof window === 'undefined') return;
    if (typeof window.switchTab !== 'function') {
      window.addEventListener('load', wrapDashboardSwitchTab, { once: true });
      return;
    }
    if (window.switchTab.__wmWrapped) return;
    var origSwitchTab = window.switchTab;
    var wrapped = function (tabName) {
      var res = origSwitchTab.apply(this, arguments);
      try {
        window.dispatchEvent(
          new CustomEvent('roundone:dashboard-tab', { detail: { tab: tabName } }),
        );
        var pane = document.getElementById('tab-' + tabName);
        if (pane) animateDashboardPane(pane);
      } catch (_e) {
        /* no-op */
      }
      return res;
    };
    wrapped.__wmWrapped = true;
    window.switchTab = wrapped;
  }

  function init() {
    if (initialized) return;
    initialized = true;
    initHeaderScrollState();
    initScrollAndParallax();
    initMotionRevealsAndGestures();
    wrapDashboardSwitchTab();

    setTimeout(function () {
      if (!chartsAnimatedOnce && document.getElementById('visual-telemetry-suite')) {
        var rect = document.getElementById('visual-telemetry-suite').getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.15) {
          chartsAnimatedOnce = true;
          animateTelemetryCharts();
        }
      }
    }, 350);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return {
    init: init,
    setVolume: setVolume,
    animateTelemetryCharts: animateTelemetryCharts,
    animateAboutCharts: animateAboutCharts,
    animateDashboardPane: animateDashboardPane,
    refreshTab: refreshTab,
  };
});
