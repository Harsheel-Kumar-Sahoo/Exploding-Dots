// Game layer: explosion effects, sound, combos and celebrations. Load after script.js.
(() => {
    const still = matchMedia('(prefers-reduced-motion:reduce)');
    let mute = false;
    try { mute = localStorage.getItem('ed-mute') === '1'; localStorage.removeItem('ed-game') } catch { }

    // Explosion timing in milliseconds: raise these to make it slower
    const GATHER = 1000, FLY = 1300;

    // ---- effects sit in a popover so they show above dialogs
    const fx = document.createElement('div'); fx.id = 'fx'; fx.popover = 'manual'; fx.setAttribute('aria-hidden', 'true'); document.body.append(fx);
    const lift = () => { try { fx.hidePopover(); fx.showPopover() } catch { } };
    function bit(cls, x, y, frames, ms, text = '') {
        const d = document.createElement('i'); d.className = cls; d.textContent = text;
        d.style.left = x + 'px'; d.style.top = y + 'px'; fx.append(d);
        d.animate(frames, { duration: ms, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' }).onfinish = () => d.remove();
        return d
    }
    const COL = ['#F2C94C', '#F2A900', '#E8542F', '#3A9BB8', '#1B6B87'];
    function burst(x, y, n, reach) {
        if (still.matches) return; lift();
        for (let i = 0; i < n; i++) {
            const a = Math.PI * 2 * i / n + Math.random() * .4, r = reach * (.5 + Math.random());
            bit('spark', x, y, [{ transform: 'translate(-50%,-50%) scale(1.4)' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 40}px) rotate(400deg) scale(0)` }], 1200 + Math.random() * 600).style.background = COL[i % 5]
        }
    }
    function word(x, y, t) { lift(); bit('word', x, y, [{ transform: 'translate(-50%,-50%) scale(.2) rotate(-12deg)' }, { transform: 'translate(-50%,-90%) scale(1.25) rotate(4deg)', offset: .25 }, { transform: 'translate(-50%,-100%) scale(1.15)', offset: .75 }, { transform: 'translate(-50%,-150%) scale(1)', opacity: 0 }], 1900, t) }
    function ring(x, y) { if (!still.matches) bit('ring', x, y, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(7)', opacity: 0 }], 1000) }
    function fly(a, b) { if (!still.matches) bit('orb', a.x, a.y, [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${(b.x - a.x) / 2}px,${(b.y - a.y) / 2 - 90}px) scale(2)` }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px)` }], FLY) }
    function confetti() { for (const p of [.2, .5, .8]) burst(innerWidth * p, innerHeight * .3, 26, 180) }

    // ---- sound, made in the browser so no audio files are needed
    let ac;
    function tone(f, to, ms, type = 'square', at = 0, vol = .08) {
        if (mute) return;
        try {
            ac ||= new AudioContext(); ac.resume(); const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
            o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
            g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + ms / 1000);
            o.connect(g).connect(ac.destination); o.start(t); o.stop(t + ms / 1000)
        } catch { }
    }
    const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 180, 'triangle', i * .1, .12));

    // ---- sound on/off button
    const snd = document.createElement('button'); snd.id = 'snd'; $('header').insertBefore(snd, $('#menu'));
    const paint = () => { snd.textContent = mute ? '🔇' : '🔊'; snd.setAttribute('aria-label', mute ? 'Turn sound on' : 'Turn sound off') };
    snd.onclick = () => { mute = !mute; try { localStorage.setItem('ed-mute', mute ? '1' : '0') } catch { } paint() };

    // ---- popups: wait for the explosion to finish, then celebrate
    let busy = 0, combo = 0, last = 0;
    const oldPop = pop;
    pop = (t, l, fn) => {
        const page = M.firstChild, wait = Math.max(0, busy - performance.now());
        const run = () => {
            if (page !== M.firstChild) return;
            oldPop(t, l, fn);
            if (/^(Step complete|Checkpoint|Well done|Unlocked|Mission done|All missions|You reached)/.test(t)) { confetti(); fanfare() } else lift()
        };
        wait ? setTimeout(run, wait) : run()
    };

    // ---- boards: add effects around the existing moves
    const oldBoard = Board;
    Board = (host, o) => {
        const B = oldBoard(host, o), base = o.base || 10;
        const mid = i => { const r = host.querySelector(`.board .box[data-i="${i}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } };
        const count = i => B.p[i] + B.n[i];
        const { trade, un, cancel } = B;
        B.trade = i => {
            if (o.build || i < 1 || (B.p[i] < base && B.n[i] < base) || (o.lock != null && o.lock != i)) return trade(i);
            const now = performance.now(); busy = now + (still.matches ? 0 : GATHER + FLY + 500); combo = now - last < 8000 ? combo + 1 : 1; last = now;
            // remember where the dots were before the board redraws
            const sign = B.p[i] >= base ? ':not(.anti)' : '.anti';
            const dots = [...host.querySelectorAll(`.board .box[data-i="${i}"] .tok${sign}`)].slice(0, base).map(d => d.getBoundingClientRect());
            const n = combo;
            trade(i);
            const a = mid(i), b = mid(i - 1), wait = still.matches ? 0 : GATHER, travel = still.matches ? 0 : FLY;
            if (wait) {
                lift();
                for (const r of dots) bit(sign === '.anti' ? 'ghost-dot anti' : 'ghost-dot', r.x + r.width / 2, r.y + r.height / 2,
                    [{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.4)', offset: .35 },
                    { transform: `translate(calc(-50% + ${a.x - r.x - r.width / 2}px),calc(-50% + ${a.y - r.y - r.height / 2}px)) scale(.7)` }], GATHER);
                tone(120, 600, GATHER, 'sine', 0, .08);
                // the new dot stays hidden until the flying one arrives
                const arrived = [...host.querySelectorAll(`.board .box[data-i="${i - 1}"] .tok${sign}`)].pop();
                arrived?.animate([{ opacity: 0 }, { opacity: 0 }], GATHER + FLY)
            }
            setTimeout(() => {
                if (!host.isConnected) return;
                burst(a.x, a.y, 28, 110); ring(a.x, a.y); fly(a, b); word(a.x, a.y, n > 1 ? `COMBO ×${n}` : 'BOOM!');
                tone(220 + n * 40, 40, 700, 'sawtooth', 0, .14);
                if (!still.matches) host.querySelector('.board')?.animate([0, -9, 8, -6, 4, 0].map(x => ({ transform: `translate(${x}px,${-x / 2}px)` })), 600)
            }, wait);
            setTimeout(() => { if (host.isConnected) { burst(b.x, b.y, 12, 50); tone(440, 880, 200, 'triangle') } }, wait + travel)
        };
        B.un = (i, s) => {
            const before = count(i); un(i, s); if (count(i) >= before) return;
            const b = mid(i + 1); fly(mid(i), b); burst(b.x, b.y, 14, 70); word(b.x, b.y, 'SPLIT!'); tone(700, 180, 260, 'triangle', 0, .12)
        };
        B.cancel = i => {
            const before = count(i); cancel(i); if (count(i) >= before) return;
            const a = mid(i); ring(a.x, a.y); burst(a.x, a.y, 10, 50); word(a.x, a.y, 'POP!'); tone(900, 200, 110, 'sine', 0, .15);
        };
        return B
    };

    paint(); route()
})();