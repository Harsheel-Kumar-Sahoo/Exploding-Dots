const $ = (s, e = document) => e.querySelector(s), M = $('#m');
function el(h, p) { const d = document.createElement('div'); d.innerHTML = h; p && p.append(d); return d }
const dlg = document.createElement('dialog'); dlg.setAttribute('aria-labelledby', 'pt'); dlg.innerHTML = '<div id="pt"></div><button class="btn alt" id="pa"></button><button class="btn" id="pc" autofocus>OK</button>'; document.body.append(dlg);
let act, reading = false;
function speak(t) { if (reading && window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(t)) }
function pop(t, label, fn) { const fresh = !dlg.open; if (fresh) { $('#pt', dlg).textContent = ''; $('#pa', dlg).hidden = true; window.speechSynthesis?.cancel() } el('', $('#pt', dlg)).textContent = t; if (label) { const a = $('#pa', dlg); a.hidden = false; a.textContent = label; act = fn } if (fresh) dlg.showModal(); speak(t) }
$('#pc', dlg).onclick = () => dlg.close(); $('#pa', dlg).onclick = () => { dlg.close(); act() };
const names = (k, b) => b == 10 ? ['Thousands', 'Hundreds', 'Tens', 'Ones'].slice(-k) : k == 2 ? ['Groups of six', 'Ones'] : ['Box 4', 'Box 3', 'Box 2', 'Box 1'];
// entries: number = its digits (negative = antidots); array = raw counts, right aligned
function add(B, v) { const k = B.p.length; if (Array.isArray(v)) v.forEach((c, i) => B.p[k - v.length + i] += c); else[...String(Math.abs(v))].reverse().forEach((c, i) => (v < 0 ? B.n : B.p)[k - 1 - i] += +c) }
function Board(host, o) {
    const k = o.boxes || 4, b = o.base || 10, B = { p: Array(k).fill(0), n: Array(k).fill(0), peak: 0 }, N = names(k, b); (o.start || []).forEach(v => add(B, v));
    const root = el('<div class="tray"></div><div class="board"></div><div></div><div class="msg" aria-live="polite"></div>', host), [tray, bd, tools, msg] = root.children;
    const say = t => { msg.textContent = t; if (/^(Boom|Unexploded)/.test(t)) pop(t) }, full = i => i > 0 && (B.p[i] >= b || B.n[i] >= b), both = i => B.p[i] && B.n[i], ok = i => o.lock == null || o.lock == i;
    B.value = () => B.p.reduce((s, v, i) => s + (v - B.n[i]) * b ** (k - 1 - i), 0);
    B.settled = () => !B.p.some((v, i) => both(i) || full(i)) && !(B.p.some(x => x) && B.n.some(x => x));
    B.trade = i => { if (!full(i) || !ok(i)) return; const a = B.p[i] >= b ? B.p : B.n; a[i] -= b; a[i - 1]++; draw(i, `Boom! ${b} in ${N[i]} became 1 in ${N[i - 1]}.`) };
    B.cancel = i => { if (!both(i)) return; B.p[i]--; B.n[i]--; draw(i, `Pop! A dot and an antidot cancelled in ${N[i]}.`) };
    B.un = (i, s) => { const a = B[s]; if (i >= k - 1 || !a[i]) return say('There is no box to the right.'); a[i]--; a[i + 1] += b; draw(i + 1, `Unexploded! 1 in ${N[i]} became ${b} in ${N[i + 1]}.`) };
    B.put = (i, s, d) => { B[s][i] = Math.max(0, B[s][i] + d); draw(i, (d > 0 ? 'Added to ' : 'Took from ') + N[i] + '.') };
    B.tap = (i, s) => both(i) ? B.cancel(i) : full(i) ? B.trade(i) : B.un(i, s);
    B.load = v => { add(B, v); draw(k - 1, 'Added.') };
    function draw(f, t) {
        B.peak = Math.max(B.peak, B.p[k - 1]); bd.innerHTML = '';
        const was = document.activeElement, key = bd.contains(was) && was.getAttribute('aria-label');
        N.forEach((n, i) => {
            const x = el(`<b>${n}</b><div class="toks"></div>`, bd); x.className = 'box' + (full(i) ? ' full' : ''); x.dataset.i = i; x.setAttribute('aria-label', `${n}: ${B.p[i]} dots, ${B.n[i]} antidots`);
            for (const s of ['p', 'n']) for (let j = 0; j < B[s][i]; j++) { const d = document.createElement('button'); d.className = 'tok' + (s == 'n' ? ' anti' : ''); d.dataset.s = s; d.setAttribute('aria-label', (s == 'n' ? 'Antidot in ' : 'Dot in ') + n); d.onclick = () => B.tap(i, s); drag(d, (t, x) => move(i, s, t, x)); $('.toks', x).append(d) }
            const btn = (l, fn, off) => { const q = document.createElement('button'); q.className = 'btn'; q.textContent = l; q.disabled = off; q.setAttribute('aria-label', l + ' in ' + n); q.onclick = fn; x.append(q) };
            el(`${B.p[i]} dots${B.n[i] ? `, ${B.n[i]} anti` : ''}`, x);
            if (full(i)) btn('Explode!', () => B.trade(i), !ok(i));
            btn('+ dot', () => B.put(i, 'p', 1)); btn('+ anti', () => B.put(i, 'n', 1))
        });
        if (t) { ((key && $(`[aria-label="${key}"]`, bd)) || $(`[data-i="${f}"] button`, bd))?.focus({ preventScroll: true }); say(t) }
        o.change && o.change(B)
    }
    function move(i, s, t, x) {
        const j = +x.dataset.i, z = t.dataset.s;
        if (z && z != s) j == i ? B.cancel(i) : say('No match! Different boxes have different values.'); else if (j == i - 1) full(i) ? B.trade(i) : pop(`You need ${b} in one box to explode.`); else if (j == i + 1) B.un(i, s)
    }
    function drag(d, drop) {
        let moved = false; const tap = d.onclick; d.onclick = e => { if (!moved) tap(e); moved = false };
        d.onpointerdown = e => {
            if (e.button) return; moved = false; const x0 = e.clientX, y0 = e.clientY; let g, over;
            const mv = u => {
                if (!g) { if (Math.hypot(u.clientX - x0, u.clientY - y0) < 8) return; moved = true; g = d.cloneNode(); g.className += ' ghost'; document.body.append(g); d.style.opacity = .3 }
                g.style.transform = `translate(${u.clientX}px,${u.clientY}px)`; const x = document.elementFromPoint(u.clientX, u.clientY)?.closest('.box'); over?.classList.remove('over'); over = x && bd.contains(x) ? x : null; over?.classList.add('over')
            };
            const up = u => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!g) return; const t = document.elementFromPoint(u.clientX, u.clientY); g.remove(); d.style.opacity = ''; over?.classList.remove('over'); if (over && u.type == 'pointerup') drop(t, over); setTimeout(() => moved = false) };
            addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
        }
    }
    el('<span>Drag into a box, or tap to add to the right box:</span>', tray);
    for (const s of ['p', 'n']) { const d = document.createElement('button'); d.className = 'tok' + (s == 'n' ? ' anti' : ''); d.setAttribute('aria-label', s == 'n' ? 'New antidot' : 'New dot'); d.onclick = () => B.put(k - 1, s, 1); drag(d, (t, x) => B.put(+x.dataset.i, s, 1)); tray.append(d) }
    (o.adds || []).forEach(v => { const q = document.createElement('button'); q.className = 'btn alt'; q.textContent = v.l; q.onclick = () => { B.load(v.v); if (v.once) q.disabled = true }; tools.append(q) });
    draw(); B.say = say; return B
}
// ---- step-by-step runner
const dot = { l: '+ 1 dot in Ones', v: [1] }, once = (v, l) => ({ v, l, once: 1 });
const G = (t, g, x = {}) => ({ t, g, ...x });
const T = {
    learn: {
        'Learn the rules': [
            G('A dot in the Ones box is worth 1. Add dots until you have ten. Then press Explode!', [0, 0, 1, 0], { s: [], a: [dot] }),
            G('A hollow dot is an antidot. It takes 1 away. Drag the dot onto the antidot, or tap one. Only the same box can cancel.', [0, 0, 1, 2], { s: [[1, 3], -1] }),
            G('Need more dots? Tap the Hundreds dot to unexplode it into 10 Tens. The value stays 100.', [0, 0, 10, 0], { s: [100] }),
            G('Finish: no box has 10 or more, and no box has both kinds. Explode, then read left to right.', [0, 1, 0, 0], { lock: null })]
    },
    miss: {
        '1. Make ten explode': [
            G('Start empty. Put nine dots in Ones.', [0, 0, 0, 9], { s: [], a: [dot], lock: -1 }),
            G('Predict: what happens when the 10th dot lands?', null, { q: ['It just stays in Ones', 'Ten Ones can be traded for 1 Ten', 'All the dots disappear'], c: 1 }),
            G('Add the 10th dot. Then explode.', [0, 0, 1, 0], { a: [dot] }),
            G('Add four more dots. This board is your drawing.', [0, 0, 1, 4], { a: [dot] }),
            G('Try it both ways. Put all 14 in Ones first. Then trade.', [0, 0, 1, 4], { s: [], a: [{ l: '+ 14 dots in Ones', v: [14], once: 1 }], peak: 14, w: 'What changed on the board? What stayed the same?' })],
        '2. Play again': [
            G('This board holds 98. Add one dot.', [0, 0, 9, 9], { s: [98], a: [dot] }),
            G('Add one more. Explode Ones, then Tens. Count the trades.', [0, 1, 0, 0], { a: [dot], q: ['1 trade', '2 trades', '10 trades'], c: 1 }),
            G('Talk with a partner.', null, { w: 'Why did you need a new box?' })],
        '3. Two numbers': [
            G('Slide 268 and 157 onto one board. Count before you trade.', [0, 3, 11, 15], { s: [], a: [once(268, 'Slide in 268'), once(157, 'Slide in 157')], lock: -1 }),
            G('Explode in Ones.', [0, 3, 12, 5], { lock: 3 }),
            G('Explode in Tens. Then read the result.', [0, 4, 2, 5], { lock: 2 }),
            G('Quick check: this time trade ten Tens FIRST.', [0, 4, 1, 15], { s: [[3, 11, 15]], lock: 2 }),
            G('Now finish the Ones. Are the final digits the same?', [0, 4, 2, 5], { w: 'Type the final number and say what you noticed.' })],
        '4. Opposites': [
            G('Five dots and three antidots. Cancel every pair.', [0, 0, 0, 2], { s: [5, -3] }),
            G('Two dots and seven antidots. Cancel every pair.', [0, 0, 0, -5], { s: [2, -7] }),
            G('402 − 176. Add 402 as dots and 176 as antidots. Cancel in Hundreds and Ones.', [0, 3, -7, -4], { s: [], a: [once(402, 'Add 402 dots'), once(-176, 'Add 176 antidots')] }),
            G('Unexplode one Hundred. Cancel seven pairs in Tens.', [0, 2, 3, -4], {}),
            G('Unexplode one Ten. Cancel four pairs in Ones. You get 226.', [0, 2, 2, 6], {}),
            G('Check with addition: add 176 to 226 and trade your way to 402.', [0, 4, 0, 2], { s: [226], a: [once(176, 'Add 176')] })]
    }
};
const prog = {}, notes = {};
function track(host, name, steps, end) {
    const P = prog[name] || (prog[name] = { i: 0, max: 0, snap: [] });
    function show() {
        host.innerHTML = ''; const i = P.i, S = steps[i]; let B, pick = false, fin = false, ready = false;
        const prev = S.s !== undefined ? S.s : (P.snap[i] || []);
        const top = el(`<div class="steps">${steps.map((_, j) => `<button class="btn ${j < P.max ? 'done' : ''}" aria-pressed="${j == i}" ${j > P.max ? 'disabled' : ''}>${j + 1}</button>`).join('')}</div><div class="panel">${S.t}</div>`, host);
        top.querySelectorAll('button').forEach((q, j) => q.onclick = () => { P.i = j; show() });
        const area = el('', host), extra = el('', host), nav = el(`<button class="btn" id="rs">Restart step</button><button class="btn" id="ra">Restart all</button><button class="btn alt" id="nx" disabled>${i < steps.length - 1 ? 'Next step' : 'Finish'}</button><div class="msg good"></div>`, host);
        const check = () => { if (!B) return; const goal = !S.g || S.g.every((g, j) => B.p[j] == Math.max(g, 0) && B.n[j] == Math.max(-g, 0)) && (!S.peak || B.peak >= S.peak); fin = goal && (!S.q || pick) && (!S.w || (notes[name + i] || '').trim().length > 2); $('#nx', nav).disabled = !fin; $('.msg', nav).textContent = fin ? 'Step complete!' : ''; if (fin && ready && !document.activeElement.matches('input')) done() };
        const done = () => pop('Step complete!', i < steps.length - 1 ? 'Next step' : 'Finish', () => $('#nx', nav).click());
        B = Board(area, { start: prev, adds: S.a, lock: S.lock, change: x => { B = x; check() } });
        if (S.q) { const q = el('<b>Choose your answer:</b><br>', extra); S.q.forEach((t, j) => { const c = document.createElement('button'); c.className = 'btn'; c.textContent = t; c.onclick = () => { pick = j == S.c; c.textContent = t + (pick ? ' (yes!)' : ' (try again)'); check() }; q.append(c) }) }
        if (S.w) { const w = el(`<label>${S.w}<br><input type="text" size="44"></label>`, extra), n = $('input', w); n.value = notes[name + i] || ''; n.oninput = () => { notes[name + i] = n.value; check() }; n.onchange = () => fin && done() }
        check(); ready = true;
        $('#rs', nav).onclick = show; $('#ra', nav).onclick = () => { delete prog[name]; track(host, name, steps, end) };
        $('#nx', nav).onclick = () => { P.max = Math.max(P.max, i + 1); if (i < steps.length - 1) { P.snap[i + 1] = [B.p.slice(), { raw: B.n.slice() }]; P.i++; show() } else { $('.msg', nav).textContent = 'Well done! You finished.'; end && end(); pop('Well done! You finished.') } }
    }
    show()
}
const plain = add; add = (B, v) => v && v.raw ? v.raw.forEach((c, i) => B.n[i] += c) : plain(B, v);
// ---- challenges
const C = [
    { n: 'Add 476 and 258', s: [476, 258], a: '734', h: 'Check Ones first. Do you have 10 or more dots waiting to explode?' },
    { n: 'Subtract 268 from 503', s: [503, -268], a: '235', h: 'Tens is empty! Unexplode a Hundred into 10 Tens, then 1 Ten into 10 Ones.', v: [235, 268] },
    { n: 'Fix the broken code', t: 'A partner wrote 314. Which trade did they miss?', s: [[3, 10, 4]], a: '404', h: 'Look at Tens. It has 10 dots! Explode them.' },
    { n: 'Six-for-one: 8 dots', s: [[8]], base: 6, boxes: 2, a: '12', h: 'Trade every time you count 6, not 10.' },
    { n: 'Six-for-one: 14 dots', s: [[14]], base: 6, boxes: 2, a: '22', h: 'Trade every 6 dots. You can do it twice.' },
    { n: 'Ten-for-one: 14 dots', t: 'Then tell your partner why 14 dots gave a different code with six-for-one.', s: [[14]], boxes: 2, a: '14', h: 'This machine trades 10 for 1.' },
    { n: '685 + 247', s: [685, 247], a: '932', h: 'Check both Ones and Tens. Each needs an explosion!', v: [932, -247] },
    { n: '700 − 486', s: [700, -486], a: '214', h: 'Unexplode 1 Hundred into 10 Tens, then 1 Ten into 10 Ones.', v: [214, 486] },
    { n: 'Design a test', design: '+' }, { n: 'Make your own subtraction', design: '-' }];
let ci = 0; const solved = new Set();
function chal() {
    M.innerHTML = `<h2>Challenge</h2><p>Builder trades. Checker says why the value stays the same. Then swap.</p><div class="steps">${C.map((c, i) => `<button class="btn ${solved.has(i) ? 'done' : ''}" aria-pressed="${i == ci}" title="${c.n}">${i + 1}</button>`).join('')}</div>`;
    M.querySelectorAll('.steps button').forEach((q, i) => q.onclick = () => { ci = i; chal() }); const c = C[ci]; el(`<h3>${c.n}</h3><p>${c.t || ''}</p>`, M);
    if (c.design) return maker(M, c.design, () => solved.add(ci));
    const h = el('', M); let B = Board(h, { start: c.s, base: c.base, boxes: c.boxes });
    const f = el(`<label>Your answer <input type="text" inputmode="numeric" size="7"></label><button class="btn alt">Check</button><button class="btn">Restart</button><div class="msg" aria-live="polite"></div><div></div>`, M), [go, rs] = f.querySelectorAll('button'), m = $('.msg', f), i = $('input', f);
    rs.onclick = chal; i.onkeydown = e => e.key == 'Enter' && go.click();
    go.onclick = () => {
        const right = i.value.trim() == c.a, good = right && B.settled() && B.p.join('').replace(/^0+/, '') == c.a; m.className = 'msg ' + (good ? 'good' : 'no'); m.textContent = good ? 'Correct! ' + c.a : right ? 'Right number! Now make the board show it too.' : c.h; pop(m.textContent);
        if (good) { solved.add(ci); if (c.v) { const q = el('<button class="btn">Check with the inverse</button>', f.lastElementChild); $('button', q).onclick = e => { e.target.remove(); el(`<p>${c.v[1] < 0 ? `Start with ${c.v[0]}, take away ${-c.v[1]}.` : `Add ${c.v[0]} and ${c.v[1]}.`} Trade until you get back to your first number.</p>`, q); Board(q, { start: c.v }) } } }
    }
}
function test(a, op, b) {
    if (!(a > 0 && b > 0 && a < 1000 && b < 1000)) return 'Use numbers from 1 to 999.'; const d = (x, i) => Math.floor(x / 10 ** i) % 10; let c = 0, prev = 0, hit = false;
    if (op == '-' && a < b) return 'Make the first number bigger.';
    for (let i = 0; i < 3; i++) { const now = op == '+' ? d(a, i) + d(b, i) + c > 9 : d(a, i) - d(b, i) - c < 0; if (op == '+' ? now && prev : c && !d(a, i)) hit = true; prev = now; c = now ? 1 : 0 }
    return hit ? '' : op == '+' ? 'No two trades in a row yet. Try digits like 8 or 9.' : 'No trade through a zero yet. Try a top number like 401.'
}
function maker(host, op, win) {
    const f = el(`<p>${op == '+' ? 'Make an addition with two trades in a row.' : 'Make a subtraction that trades through a zero.'}</p><input type="text" inputmode="numeric" size="4" aria-label="First number"> <b>${op == '+' ? '+' : '−'}</b> <input type="text" inputmode="numeric" size="4" aria-label="Second number"><button class="btn alt">Test it</button><div class="msg" aria-live="polite"></div><div></div>`, host), [x, y] = f.querySelectorAll('input'), m = $('.msg', f);
    $('button', f).onclick = () => {
        const e = test(+x.value, op, +y.value); m.textContent = e || 'It works! Send this link to a classmate:'; m.className = 'msg ' + (e ? 'no' : 'good'); pop(e || 'It works! Your link is ready.'); const out = f.lastElementChild; out.innerHTML = ''; if (e) return; win && win();
        const u = location.href.split('#')[0] + `#p=${+x.value}${op}${+y.value}`; out.innerHTML = `<input type="text" readonly size="40" value="${u}" aria-label="Puzzle link"><button class="btn">Copy link</button> <a class="btn" href="${u}">Open puzzle</a>`;
        $('button', out).onclick = ev => { $('input', out).select(); navigator.clipboard?.writeText(u).then(() => ev.target.textContent = 'Copied!') }
    }
}
function puzzle(a, op, b) {
    M.innerHTML = ''; const h = el(`<h2>Secret puzzle from a classmate</h2><p>Solve ${a} ${op == '+' ? '+' : '−'} ${b}. Tap the gems to trade.</p>`, M); h.className = 'lab';
    const B = Board(h, { start: [a, op == '+' ? b : -b] }), ans = op == '+' ? a + b : a - b, f = el('<input type="text" aria-label="Your answer" size="7"><button class="btn">Unlock</button><button class="btn">Restart</button><div class="msg"></div>', h), [go, rs] = f.querySelectorAll('button');
    rs.onclick = () => puzzle(a, op, b); go.onclick = () => pop($('.msg', f).textContent = +$('input', f).value == ans && B.settled() ? 'Unlocked! You solved it.' : 'Not yet. Finish every trade, then read left to right.')
}
// ---- free play
let base = 10, timer;
function tryIt(chain) {
    clearInterval(timer); M.innerHTML = `<h2>Try it</h2><label><b>Trade rule: ${base} for 1</b><br><input type="range" min="2" max="12" value="${base}"></label><div><button class="btn alt">Chain reaction</button><button class="btn">Slow auto trade</button><button class="btn">Clear</button></div><div class="msg good" aria-live="polite"></div>`;
    const info = $('.msg', M); let count = 0, was; const h = el('', M);
    const B = Board(h, { base, free: 1, start: chain ? [[0, base - 1, base - 1, base - 1]] : [], change: x => { const v = x.value(); info.textContent = `Value: ${v}   Trades: ${was === undefined ? 0 : count}` } }); was = 1;
    const trade = B.trade; B.trade = i => { count++; trade(i) };
    $('input', M).onchange = e => { base = +e.target.value; tryIt() };
    const [c, a, cl] = M.querySelectorAll('.btn'); cl.onclick = () => tryIt();
    const run = () => { clearInterval(timer); timer = setInterval(() => { if (dlg.open) return; for (let i = 3; i >= 0; i--) { if (B.p[i] && B.n[i]) return B.cancel(i); if (i && (B.p[i] >= base || B.n[i] >= base)) return B.trade(i) } clearInterval(timer) }, 1200) };
    a.onclick = run; c.onclick = () => { tryIt(true) };
    if (chain) { B.say('One more dot is coming…'); timer = setTimeout(() => { B.put(3, 'p', 1); run() }, 1200) }
    el('<h3>Make your own puzzle</h3>', M); maker(M, '+'); maker(M, '-')
}
// ---- pages
const dots = Array.from({ length: 10 }, (_, i) => `<circle class="d" style="animation-delay:${i * .06}s" cx="${235 + i % 5 * 15}" cy="${65 + (i / 5 | 0) * 18}" r="6" fill="#1B6B87"/>`).join('');
const pages = {
    home() { M.innerHTML = `<div class="hero"><div class="hand">Ten dots… boom!</div><h1>Exploding Dots</h1><svg viewBox="0 0 350 140" aria-hidden="true"><g fill="#FBF8DC" stroke="#1F3F52" stroke-width="3"><rect x="20" y="30" width="130" height="90" rx="14"/><rect x="200" y="30" width="130" height="90" rx="14"/></g>${dots}<path class="boom" d="M265 40v18M265 82v18M235 70h18M277 70h18M244 49l12 12M274 79l12 12M286 49l-12 12M256 79l-12 12" stroke="#F2A900" stroke-width="6"/><circle class="win" cx="85" cy="75" r="14" fill="#1B6B87"/></svg><p>Add and subtract by trading dots between boxes.</p></div><div class="cards">${[['learn', 'Learn', 'See and touch the rules.'], ['try', 'Try It', 'Change the rule and play.'], ['miss', 'Missions', 'Four missions, one step at a time.'], ['chal', 'Challenge', 'Solve, debug and design.']].map(c => `<button class="card" data-go="${c[0]}"><h3>${c[1]}</h3>${c[2]}</button>`).join('')}</div>` },
    learn() { M.innerHTML = '<h2>Learn</h2>'; track(el('', M), 'Learn the rules', T.learn['Learn the rules']) },
    miss() {
        const names = Object.keys(T.miss); let open = names.findIndex(n => !notes['end' + n]); if (open < 0) open = 3;
        const list = j => { M.innerHTML = `<h2>Missions</h2><div>${names.map((n, i) => `<button class="btn" aria-pressed="${i == j}" ${i && !notes['end' + names[i - 1]] ? 'disabled' : ''}>${n}</button>`).join('')}</div>`; M.querySelectorAll('.btn').forEach((q, i) => q.onclick = () => list(i)); track(el('', M), names[j], T.miss[names[j]], () => { notes['end' + names[j]] = 1; if (j < 3) list(j + 1); else go('chal') }) }; list(open)
    },
    chal, try: () => tryIt()
};
function go(p) { clearInterval(timer); history.replaceState(null, '', location.pathname); pages[p](); document.querySelectorAll('#nav button').forEach(q => q.toggleAttribute('aria-current', false)); $(`#nav [data-go=${p}]`)?.setAttribute('aria-current', 'page'); $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', false); scrollTo(0, 0) }
$('#nav').innerHTML = [['learn', 'Learn'], ['try', 'Try It'], ['miss', 'Missions'], ['chal', 'Challenge']].map(p => `<button data-go="${p[0]}">${p[1]}</button>`).join('');
document.addEventListener('click', e => { const t = e.target.closest('[data-go]'); if (t) go(t.dataset.go) });
document.querySelectorAll('[data-pref]').forEach(q => q.onclick = () => { const k = q.dataset.pref, on = q.getAttribute('aria-pressed') != 'true'; q.setAttribute('aria-pressed', on); if (k == 'read') { reading = on; on ? speak('Messages will be read aloud.') : window.speechSynthesis?.cancel() } else document.documentElement.classList.toggle(k, on) });
$('#menu').onclick = () => $('#menu').setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
function route() { const m = /^#p=(\d{1,3})([+-])(\d{1,3})$/.exec(location.hash); if (m && !test(+m[1], m[2], +m[3])) { clearInterval(timer); puzzle(+m[1], m[2], +m[3]) } else go('home') }
addEventListener('hashchange', route); route();