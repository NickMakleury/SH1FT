(() => {
    const { gsap, ScrollTrigger, Lenis } = window;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const tabs = [...document.querySelectorAll('.service-tabs [role="tab"]')];
    const serviceLinks = [...document.querySelectorAll('[data-service]')];
    const quote = document.getElementById('quote');
    const serviceNames = { sites: 'Sites e lojas', sistemas: 'Sistemas', automacoes: 'Automações' };

    function activateService(id, quoteSubject = true) {
        if (!Object.hasOwn(serviceNames, id)) return;
        tabs.forEach((tab) => {
            const target = tab.getAttribute('aria-controls');
            const active = target === id;
            tab.setAttribute('aria-selected', active);
            tab.tabIndex = active ? 0 : -1;
            document.getElementById(target).hidden = !active;
        });
        document.querySelectorAll('.hero-index [data-service]').forEach((link) => {
            if (link.dataset.service === id) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
        if (quoteSubject) {
            quote.href = 'mailto:contato@sh1ft.com.br?subject=' + encodeURIComponent('Orçamento SH1FT — ' + serviceNames[id]);
        }
    }

    tabs.forEach((tab, index) => {
        const panel = document.getElementById(tab.getAttribute('aria-controls'));
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        panel.tabIndex = 0;
        tab.addEventListener('click', () => activateService(panel.id));
        tab.addEventListener('keydown', (event) => {
            const next = {
                ArrowLeft: (index + tabs.length - 1) % tabs.length,
                ArrowRight: (index + 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            tabs[next].click();
            tabs[next].focus();
        });
    });
    document.querySelector('.service-tabs').hidden = false;
    function showLinkedService() {
        const service = location.hash.slice(1);
        if (Object.hasOwn(serviceNames, service)) activateService(service);
    }
    activateService('sites', false);
    showLinkedService();
    window.addEventListener('hashchange', showLinkedService);
    serviceLinks.forEach((link) => link.addEventListener('click', () => activateService(link.dataset.service)));

    const product = document.querySelector('.product');
    import('./can-viewer.js?v=sh1ft-cereja').then(({ mountCan }) => {
        return mountCan(product.querySelector('.can'), product);
    }).catch(() => {
        // A embalagem em CSS continua disponível caso a visualização 3D falhe.
    });
    const colorControls = [...document.querySelectorAll('.variants button')];
    colorControls.forEach((button) => button.addEventListener('click', () => {
        colorControls.forEach((choice) => choice.setAttribute('aria-pressed', choice === button));
        product.classList.toggle('graphite', button.dataset.color === 'grafite');
        product.querySelector('.can').setAttribute('aria-label', 'Lata SH1FT Soda de ' + button.textContent.toLowerCase());
        document.getElementById('shop-variant').textContent = 'Sabor selecionado: ' + button.textContent;
    }));

    const steps = [...document.querySelectorAll('.order-steps li')];
    const orderNext = document.getElementById('order-next');
    let order = 0;
    orderNext.addEventListener('click', () => {
        steps[order].removeAttribute('aria-current');
        order = (order + 1) % steps.length;
        steps[order].setAttribute('aria-current', 'step');
        document.getElementById('order-status').textContent = steps[order].textContent;
        orderNext.textContent = order === steps.length - 1 ? 'Reiniciar pedido' : 'Avançar pedido →';
    });

    const stage = document.querySelector('.order-stage');
    const replay = document.querySelector('.order-replay');
    if (gsap && !reduced.matches && 'IntersectionObserver' in window) {
        const cursors = [...stage.querySelectorAll('.order-pointer')];
        const note = stage.querySelector('.order-note');
        const noteText = note.querySelector('.order-note-text');
        const pause = document.querySelector('.order-pause');
        let assembly;
        let collaboration;
        let visible = false;
        let paused = false;
        let hasEntered = false;

        function clearCollaboration() {
            collaboration?.kill();
            collaboration = null;
            gsap.set([...cursors, ...stage.querySelectorAll('.order-pointer svg')], { clearProps: 'all' });
            noteText.textContent = '';
            stage.querySelectorAll('.order-editing, .order-title-selected').forEach((part) => part.classList.remove('order-editing', 'order-title-selected'));
        }

        function collaborate() {
            const bounds = stage.getBoundingClientRect();
            const heading = stage.querySelector('.order-heading');
            const title = heading.querySelector('h3');
            const status = heading.querySelector('#order-status');
            const caption = stage.querySelector('.demo-label');
            const timeline = gsap.timeline({ repeat: -1, repeatDelay: .5 });
            collaboration = timeline;

            const homes = [
                { x: 15, y: 45 }, { x: 45, y: 65 }, { x: 75, y: 32 },
                { x: 67, y: 52 }, { x: 28, y: 23 },
            ];
            const positions = new Map(cursors.map((cursor, index) => [cursor, homes[index]]));

            function glide(cursor, destination, start, duration, bend) {
                const origin = positions.get(cursor);
                const progress = { value: 0 };
                const dx = destination.x - origin.x;
                const dy = destination.y - origin.y;
                positions.set(cursor, destination);
                timeline.fromTo(progress, { value: 0 }, {
                    value: 1,
                    duration,
                    ease: 'power2.inOut',
                    immediateRender: false,
                    onUpdate() {
                        const t = progress.value;
                        const curve = t * (1 - t) * bend;
                        gsap.set(cursor, {
                            left: origin.x + dx * t - dy * curve + '%',
                            top: origin.y + dy * t + dx * curve + '%',
                        });
                    },
                }, start);
            }

            function move(cursor, target, start, duration, fraction = .5, bend = .48) {
                const rect = target.getBoundingClientRect();
                glide(cursor, {
                    x: Math.min(86, (rect.left - bounds.left + rect.width * fraction) / bounds.width * 100),
                    y: (rect.top - bounds.top + rect.height * .64) / bounds.height * 100,
                }, start, duration, bend);
            }

            function selectTitle(start) {
                timeline.call(() => title.classList.add('order-title-selected'), [], start);
                timeline.call(() => title.classList.remove('order-title-selected'), [], start + 1.15);
            }

            function mark(part, start, end, cursor) {
                timeline.call(() => part.classList.add('order-editing'), [], start);
                timeline.call(() => part.classList.remove('order-editing'), [], end);
                if (cursor) {
                    const arrow = cursor.querySelector('svg');
                    timeline.to(arrow, { scale: .82, duration: .07, repeat: 1, yoyo: true }, start);
                }
            }

            cursors.forEach((cursor, index) => {
                const { x, y } = homes[index];
                timeline.set(cursor, { left: x + '%', top: y + '%', opacity: 1 }, 0);
            });

            move(cursors[1], note, .18, .85, .15);
            mark(note, 1.02, 5.45);
            for (const [start, message] of [[1.12, 'Conferindo endereço…'], [3.55, 'Endereço confirmado.']]) {
                const typing = { count: 0 };
                timeline.call(() => { noteText.textContent = ''; }, [], start);
                timeline.to(typing, {
                    count: message.length,
                    duration: 1.35,
                    ease: 'steps(' + message.length + ')',
                    onStart: () => { typing.count = 0; },
                    onUpdate: () => { noteText.textContent = message.slice(0, Math.round(typing.count)); },
                }, start);
                move(cursors[1], note, start + .28, .54, start < 2 ? .21 : .28, -.25);
            }

            move(cursors[0], steps[0], .32, .88);
            move(cursors[0], steps[1], 1.54, .82);
            mark(steps[1], 2.36, 3.18, cursors[0]);
            move(cursors[0], steps[2], 3.05, .92);
            mark(steps[2], 3.97, 4.86);
            move(cursors[0], heading, 4.65, 1.08, .38);

            move(cursors[2], heading, .56, .93, .86);
            mark(heading, 1.49, 2.28);
            move(cursors[2], orderNext, 1.96, 1.06, .68);
            mark(orderNext, 3.02, 4.22, cursors[2]);
            move(cursors[2], heading, 4.04, 1.1, .86);

            move(cursors[3], status, .48, .64, .3, -.52);
            mark(status, 1.12, 1.78, cursors[3]);
            move(cursors[3], steps[2], 2.16, .68, .72, .55);
            move(cursors[3], status, 3.35, .85, .6, -.53);
            mark(status, 4.2, 4.95, cursors[3]);

            move(cursors[4], caption, .1, .6, .22);
            move(cursors[4], title, 1.26, .59, .06, -.21);
            move(cursors[4], title, 2.02, .61, .58, .08);
            selectTitle(2.63);
            move(cursors[4], caption, 4.2, .79, .31, -.55);

            cursors.forEach((cursor, index) => {
                glide(cursor, homes[index], 5.62 + index * .27, .74 + index * .11, index === 1 ? -.65 : .52);
            });
        }

        function updateMotion() {
            const active = visible && !paused && !reduced.matches;
            stage.classList.toggle('order-motion-paused', !active);
            assembly?.paused(!active);
            if (active && !assembly && !collaboration) collaborate();
            collaboration?.paused(!active);
        }

        function assemble() {
            assembly?.kill();
            clearCollaboration();
            gsap.set(stage.querySelectorAll('.order-edge, .demo-label, .order-heading, .order-steps, #order-next'), { clearProps: 'transform,opacity' });
            const bounds = stage.getBoundingClientRect();
            const width = stage.clientWidth;
            const height = stage.clientHeight;
            const timeline = gsap.timeline({
                onComplete: () => { assembly = null; updateMotion(); },
            });
            assembly = timeline;

            function carry(parts, cursor, offsetX, offsetY, start) {
                const anchor = parts[0].getBoundingClientRect();
                const x = anchor.left - bounds.left + Math.min(24, anchor.width / 2);
                const y = anchor.top - bounds.top + Math.min(16, anchor.height / 2);
                const fromX = gsap.utils.clamp(8, width - 32, x + offsetX);
                const fromY = gsap.utils.clamp(8, height - 34, y + offsetY);
                const dx = fromX - x;
                const dy = fromY - y;
                const travel = { duration: .78, ease: 'power3.inOut' };
                timeline
                    .set(parts, { x: dx, y: dy, opacity: 0 }, 0)
                    .set(cursor, { x: fromX - 2, y: fromY - 2 }, start)
                    .to(cursor, { opacity: 1, duration: .16 }, start)
                    .to(parts, { opacity: 1, duration: .24 }, start + .04)
                    .to(parts, { x: 0, y: 0, ...travel }, start + .08)
                    .to(cursor, { x: x - 2, y: y - 2, ...travel }, start + .08)
                    .to(cursor, { x: x + 20, y: y + 15, opacity: 0, duration: .32 }, start + .92)
                    .set(parts, { clearProps: 'transform,opacity' }, start + 1.24)
                    .set(cursor, { clearProps: 'transform,opacity' }, start + 1.24);
            }

            carry([stage.querySelector('.order-edge')], cursors[0], -width * .3, height * .27, .02);
            carry([...stage.querySelectorAll('.demo-label, .order-heading, .order-steps')], cursors[1], width * .42, -height * .28, .2);
            carry([orderNext], cursors[2], width * .36, height * .25, .33);
        }

        note.hidden = replay.hidden = pause.hidden = false;
        replay.addEventListener('click', () => {
            paused = false;
            pause.textContent = 'Pausar animação';
            assemble();
            updateMotion();
        });
        pause.addEventListener('click', () => {
            paused = !paused;
            pause.textContent = paused ? 'Retomar animação' : 'Pausar animação';
            if (paused) assembly?.progress(1);
            updateMotion();
        });
        orderNext.addEventListener('focus', () => assembly?.progress(1));
        reduced.addEventListener('change', () => {
            note.hidden = replay.hidden = pause.hidden = reduced.matches;
            if (reduced.matches) {
                assembly?.progress(1);
                clearCollaboration();
            }
            updateMotion();
        });
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible && !hasEntered && !reduced.matches && document.activeElement !== orderNext) {
                hasEntered = true;
                assemble();
            }
            updateMotion();
        }, { threshold: .25 });
        observer.observe(stage);
    }

    const flow = [...document.querySelectorAll('.flow-map li')];
    const signal = document.querySelector('.flow-signal');
    const run = document.getElementById('flow-run');
    const flowStatus = document.getElementById('flow-status');
    const complete = () => {
        flowStatus.textContent = 'Simulação concluída.';
        run.disabled = false;
    };
    run.addEventListener('click', () => {
        run.disabled = true;
        flowStatus.textContent = 'Executando simulação…';
        flow.forEach((step) => step.classList.remove('done'));
        signal.style.strokeDashoffset = '1';
        if (!gsap || reduced.matches) {
            flow.forEach((step) => step.classList.add('done'));
            signal.style.strokeDashoffset = '0';
            complete();
            return;
        }
        gsap.timeline({ onComplete: complete })
            .call(() => flow[0].classList.add('done'))
            .to(signal, { strokeDashoffset: 0.5, duration: 0.31, ease: 'none' })
            .call(() => flow[1].classList.add('done'))
            .to(signal, { strokeDashoffset: 0, duration: 0.31, ease: 'none' })
            .call(() => flow[2].classList.add('done'));
    });

    if (!gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const motion = gsap.matchMedia();
    motion.add({
        allowed: '(prefers-reduced-motion: no-preference)',
        desktop: '(min-width: 761px) and (pointer: fine)',
    }, (context) => {
        if (!context.conditions.allowed) return;
        document.documentElement.classList.add('motion');
        const lenis = Lenis ? new Lenis({ anchors: true }) : null;
        const tick = (seconds) => lenis.raf(seconds * 1000);
        if (lenis) {
            lenis.on('scroll', ScrollTrigger.update);
            gsap.ticker.add(tick);
        }

        const track = document.querySelector('.fold-track');
        const stage = document.querySelector('.fold-stage');
        const surface = stage.querySelector('.fold-visual');
        const sequence = document.querySelector('.fold-frames');
        const copy = document.querySelector('.hero-copy');
        const copyLink = copy.querySelector('a');
        const ending = document.querySelector('.fold-end');
        const poster = document.querySelector('.project-frames');
        const position = { progress: 0 };
        const ease = gsap.parseEase('power2.inOut');
        const normalize = gsap.utils.clamp(0,1);
        let webgl;
        let disposed = false;
        let visible = true;
        let time = 0;
        let lastFrame = -1;
        let cursorX = -2;
        let cursorY = -2;
        let activity = 0;
        let cursorInside = false;
        const visibility = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (!visible) lastFrame = -1;
        });
        visibility.observe(stage);
        const frame = (seconds) => {
            if (!visible || document.hidden || !webgl) return;
            if (lastFrame >= 0 && seconds-lastFrame < 1/62) return;
            const dt = lastFrame < 0 ? 0 : Math.min(.05,seconds-lastFrame);
            lastFrame = seconds;
            time += dt;
            activity += ((cursorInside ? 1 : 0) - activity) * Math.min(1,dt*5.2);
            webgl.render(position.progress,time,cursorX,cursorY,activity);
        };
        gsap.ticker.add(frame);

        function render() {
            const p = position.progress;
            if (!webgl) sequence.style.setProperty('--frame', (100 * Math.round(p * 31) / 31) + '%');

            const vanish = ease(normalize((p - 0.10) / 0.28));
            copy.style.opacity = 1 - vanish;
            copy.style.transform = 'translateY(' + (-40 * vanish) + 'px)';
            copyLink.tabIndex = vanish > 0.95 ? -1 : 0;
            stage.classList.toggle('is-open',p > 0.13);
            ending.style.opacity = ease(normalize((p - 0.60) / 0.26));
        }

        function restoreFallback() {
            const renderer = webgl;
            webgl = null;
            stage.classList.remove('has-webgl');
            renderer?.dispose();
            render();
        }

        const peel = gsap.to(position, {
            progress: 1,
            ease: 'none',
            scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: 0.26 },
            onUpdate: render,
        });
        const project = { frame: 0 };
        const projectTween = gsap.to(project, {
            frame: 19,
            ease: 'none',
            onUpdate: () => poster.style.setProperty('--project-shift', (project.frame / 19 * 8) + '%'),
            scrollTrigger: { trigger: '#projetos', start: 'top 80%', end: 'bottom 40%', scrub: 0.2 },
        });

        const move = (event) => {
            if (!webgl) return;
            const bounds = surface.getBoundingClientRect();
            cursorX = (event.clientX - bounds.left) / bounds.width;
            cursorY = 1 - (event.clientY - bounds.top) / bounds.height;
            cursorInside = cursorX >= 0 && cursorX <= 1 && cursorY >= 0 && cursorY <= 1;
        };
        const leave = () => { cursorInside = false; };
        const preventSceneDrag = (event) => {
            if (event.pointerType === 'mouse' && !event.target.closest('a, button, h1, p')) event.preventDefault();
        };

        if (context.conditions.desktop) {
            stage.addEventListener('pointermove', move);
            stage.addEventListener('pointerleave', leave);
            stage.addEventListener('pointerdown', preventSceneDrag);
            import('./paper-fold.js').then(({ createFold }) => {
                if (disposed) return;
                webgl = createFold(stage.querySelector('.fold-canvas'),restoreFallback);
                if (webgl) stage.classList.add('has-webgl');
                render();
            }).catch(restoreFallback);
        }
        document.fonts.ready.then(() => { if (!disposed) ScrollTrigger.refresh(); });
        render();

        return () => {
            disposed = true;
            visibility.disconnect();
            gsap.ticker.remove(frame);
            stage.removeEventListener('pointermove', move);
            stage.removeEventListener('pointerleave', leave);
            stage.removeEventListener('pointerdown', preventSceneDrag);
            peel.scrollTrigger?.kill();
            peel.kill();
            projectTween.scrollTrigger?.kill();
            projectTween.kill();
            webgl?.dispose();
            gsap.ticker.remove(tick);
            lenis?.destroy();
            document.documentElement.classList.remove('motion');
            stage.classList.remove('has-webgl','is-open');
            [sequence, copy, ending, poster].forEach((element) => element.removeAttribute('style'));
            copyLink.removeAttribute('tabindex');
        };
    });
})();
