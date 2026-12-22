// Motion 15 choreography for PixelShrink. Respects prefers-reduced-motion.
(function () {
    const M = window.Motion;
    const reduced = typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const SPRING_SNAPPY = { type: 'spring', stiffness: 460, damping: 30, mass: 0.7 };
    const SPRING_SOFT = { type: 'spring', stiffness: 300, damping: 28, mass: 0.8 };
    const EASE_OUT = [0.22, 1, 0.36, 1];

    function canAnimate() {
        return Boolean(M && typeof M.animate === 'function' && !reduced);
    }

    function moveThumb(groupEl, index, immediate) {
        if (!groupEl) return;
        const thumb = groupEl.querySelector('.seg-thumb, .compare-thumb');
        if (!thumb) return;
        const pct = Math.max(0, index) * 100;
        if (canAnimate() && !immediate) {
            M.animate(thumb, { transform: 'translateX(' + pct + '%)' }, SPRING_SNAPPY);
        } else {
            thumb.style.transform = 'translateX(' + pct + '%)';
        }
    }

    function enterRow(row) {
        if (!row || !canAnimate()) return;
        M.animate(
            row,
            { opacity: [0, 1], y: [18, 0], scale: [0.985, 1] },
            { duration: 0.36, ease: EASE_OUT }
        );
    }

    function exitRow(row) {
        if (!row || !canAnimate()) return Promise.resolve();
        const anim = M.animate(
            row,
            { opacity: [1, 0], scale: [1, 0.96], x: [0, -14] },
            { duration: 0.2, ease: [0.4, 0, 1, 1] }
        );
        return anim && anim.finished ? anim.finished.catch(function () {}) : Promise.resolve();
    }

    function enterDialog(dialog) {
        if (!dialog || !canAnimate()) return;
        M.animate(
            dialog,
            { opacity: [0, 1], scale: [0.94, 1], y: [14, 0] },
            SPRING_SNAPPY
        );
    }

    function enterWorkspace(el) {
        if (!el || !canAnimate()) return;
        M.animate(
            el,
            { opacity: [0, 1], y: [22, 0] },
            { duration: 0.42, ease: EASE_OUT }
        );
    }

    function enterOverlay(el) {
        if (!el || !canAnimate()) return;
        const card = el.querySelector('.drag-overlay-card');
        M.animate(el, { opacity: [0, 1] }, { duration: 0.16 });
        if (card) {
            M.animate(card, { scale: [0.92, 1], y: [10, 0] }, SPRING_SNAPPY);
        }
    }

    let counterAnim = null;
    function countPercent(el, percent) {
        if (!el) return;
        const rounded = Math.round(Number(percent) || 0);
        const format = function (value) {
            const n = Math.round(value);
            if (n > 0) return '-' + n + '%';
            if (n < 0) return '+' + Math.abs(n) + '%';
            return '0%';
        };
        if (!canAnimate()) {
            el.textContent = format(rounded);
            return;
        }
        if (counterAnim && typeof counterAnim.stop === 'function') {
            counterAnim.stop();
        }
        el.textContent = format(0);
        counterAnim = M.animate(0, rounded, {
            duration: 0.72,
            ease: EASE_OUT,
            onUpdate: function (latest) {
                el.textContent = format(latest);
            }
        });
    }

    function pulseSummary(el) {
        if (!el || !canAnimate()) return;
        M.animate(el, { scale: [0.985, 1] }, SPRING_SOFT);
    }

    window.PixelShrinkMotion = {
        moveThumb: moveThumb,
        enterRow: enterRow,
        exitRow: exitRow,
        enterDialog: enterDialog,
        enterWorkspace: enterWorkspace,
        enterOverlay: enterOverlay,
        countPercent: countPercent,
        pulseSummary: pulseSummary
    };

    function initPageMotion() {
        if (!canAnimate()) return;

        // 1. Top reading scroll rail
        const scrollRail = document.getElementById('scroll-rail');
        if (scrollRail && typeof M.scroll === 'function') {
            M.scroll(M.animate(scrollRail, { scaleX: [0, 1] }, { ease: 'linear' }));
        }

        // 2. Darkroom pipeline scroll-scrubbed connector
        const pipelineSection = document.getElementById('how-it-works');
        const pipelineFill = document.getElementById('pipeline-rail-fill');
        if (pipelineSection && pipelineFill && typeof M.scroll === 'function') {
            M.scroll(
                M.animate(pipelineFill, { scaleX: [0.06, 1] }, { ease: 'linear' }),
                { target: pipelineSection, offset: ['start 85%', 'end 55%'] }
            );
        }

        // 3. Staggered hero entrance
        const heroWords = document.querySelectorAll('.hero-word');
        if (heroWords.length) {
            M.animate(
                heroWords,
                { opacity: [0.01, 1], y: [38, 0] },
                {
                    delay: typeof M.stagger === 'function' ? M.stagger(0.065) : 0,
                    duration: 0.56,
                    ease: EASE_OUT
                }
            );
        }

        const heroExtras = document.querySelectorAll('.hero-copy .eyebrow, .hero-copy .lede, .hero-actions, .hero-formats, .telemetry-strip');
        if (heroExtras.length) {
            M.animate(
                heroExtras,
                { opacity: [0.01, 1], y: [18, 0] },
                {
                    delay: typeof M.stagger === 'function' ? M.stagger(0.055, { startDelay: 0.08 }) : 0.1,
                    duration: 0.48,
                    ease: EASE_OUT
                }
            );
        }

        const heroStage = document.querySelector('.hero-stage');
        if (heroStage) {
            M.animate(
                heroStage,
                { opacity: [0.01, 1], y: [26, 0], scale: [0.97, 1] },
                { delay: 0.12, duration: 0.58, ease: EASE_OUT }
            );
        }

        // 4. Continuous kinetic specimen scanline sweep (pauses on hover)
        const specimen = document.getElementById('specimen');
        const dropzone = document.getElementById('dropzone');
        if (specimen) {
            let scanPos = 58;
            let scanAnim = M.animate(24, 78, {
                duration: 2.8,
                repeat: Infinity,
                repeatType: 'reverse',
                ease: [0.45, 0, 0.55, 1],
                onUpdate: function (value) {
                    scanPos = value;
                    specimen.style.setProperty('--scan-pos', value.toFixed(2) + '%');
                }
            });

            if (dropzone) {
                dropzone.addEventListener('pointerenter', function () {
                    if (scanAnim && typeof scanAnim.pause === 'function') scanAnim.pause();
                });
                dropzone.addEventListener('pointerleave', function () {
                    if (scanAnim && typeof scanAnim.play === 'function') scanAnim.play();
                });
                dropzone.addEventListener('pointermove', function (event) {
                    if (dropzone.classList.contains('is-compact')) return;
                    const rect = specimen.getBoundingClientRect();
                    if (!rect.width) return;
                    const pct = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
                    scanPos = pct;
                    specimen.style.setProperty('--scan-pos', pct.toFixed(2) + '%');
                });
            }

            const savingsPill = document.getElementById('specimen-savings');
            if (savingsPill) {
                M.animate(
                    savingsPill,
                    { scale: [1, 1.05, 1] },
                    { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                );
            }
            void scanPos;
        }

        // 5. Ambient live status dot pulse
        const liveDots = document.querySelectorAll('.live-dot');
        liveDots.forEach(function (dot) {
            M.animate(
                dot,
                { opacity: [1, 0.45, 1], scale: [1, 1.28, 1] },
                { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
            );
        });

        // 6. Scroll-triggered reveals via Motion.inView
        if (typeof M.inView === 'function') {
            document.querySelectorAll('[data-reveal]').forEach(function (el, index) {
                M.inView(el, function () {
                    M.animate(
                        el,
                        { opacity: [0.01, 1], y: [24, 0], scale: [0.985, 1] },
                        { delay: (index % 3) * 0.06, duration: 0.48, ease: EASE_OUT }
                    );
                }, { amount: 0.15 });
            });
        }

        // 7. Tactile spring press on buttons
        if (typeof M.press === 'function') {
            M.press('.btn, .preset-btn, .theme-toggle', function (element) {
                M.animate(element, { scale: 0.96 }, SPRING_SNAPPY);
                return function () {
                    M.animate(element, { scale: 1 }, SPRING_SNAPPY);
                };
            });
        }

        // 8. Theme toggle spring spin
        const themeBtn = document.getElementById('theme-toggle');
        if (themeBtn) {
            let angle = 0;
            themeBtn.addEventListener('click', function () {
                angle += 180;
                const svg = themeBtn.querySelectorAll('svg');
                svg.forEach(function (icon) {
                    M.animate(icon, { rotate: [angle - 180, angle] }, SPRING_SOFT);
                });
            });
        }

        // 9. Smooth FAQ accordion reveal
        document.querySelectorAll('.faq-list details').forEach(function (details) {
            const answer = details.querySelector('p');
            if (!answer) return;
            details.addEventListener('toggle', function () {
                if (details.open) {
                    M.animate(answer, { opacity: [0, 1], y: [-6, 0] }, { duration: 0.24, ease: EASE_OUT });
                }
            });
        });

        // 10. Initialize segmented control thumb positions
        ['format-group', 'resize-group'].forEach(function (groupId) {
            const group = document.getElementById(groupId);
            if (!group) return;
            const radios = Array.from(group.querySelectorAll('input[type="radio"]'));
            const idx = Math.max(0, radios.findIndex(function (r) { return r.checked; }));
            moveThumb(group, idx, true);
        });

        const compareModes = document.getElementById('compare-modes');
        if (compareModes) {
            moveThumb(compareModes, 0, true);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPageMotion, { once: true });
    } else {
        initPageMotion();
    }
})();
