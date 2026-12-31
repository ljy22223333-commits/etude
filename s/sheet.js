'use strict';
/* 오선 악보. 조를 짐작해 조표와 임시표를 정하고, 음길이·기둥·꼬리·쉼표를 그린다. */
const Sheet = (() => {
  const WI = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], wi = m => Math.floor(m / 12) * 7 + WI[m % 12], mod = (a, b) => ((a % b) + b) % b;
  const pcOf = p => mod(p * 7, 12), INK = '#1b1d1f', LINE = '#8f908c', FAINT = '#a9a9a3';
  const SHARP = [8, 5, 9, 6, 3, 7, 4], FLAT = [4, 7, 3, 6, 2, 5, 1]; // 조표가 놓이는 자리 (높은음자리표 아랫줄에서 센 칸)
  function keyOf(ns) {
    const w = Array(12).fill(0); for (const n of ns) w[n.m % 12] += Math.min(n.d, 2);
    let best = 0, hit = -1; for (let f = -6; f <= 6; f++) { let c = 0; for (let p = f - 1; p <= f + 5; p++) c += w[pcOf(p)]; c -= Math.abs(f) * .012 * ns.length * .3; if (c > hit) { hit = c; best = f; } } return best;
  }
  function spell(m, f, minor) { for (let p = f - (minor === 9 ? 1 : minor ? 2 : 3); p <= f + 10; p++) if (pcOf(p) === m % 12) { const acc = Math.floor((p + 1) / 7), li = mod(p + 1, 7); return { acc, li, step: wi(m - acc) }; } }
  const keyAcc = (li, f) => f > 0 ? +(li < f) : -(li >= 7 + f);
  const VAL = [6, 4, 3, 2, 1.5, 1, .75, .5, .25, .125], near = d => VAL.reduce((a, b) => Math.abs(Math.log(b / d)) < Math.abs(Math.log(a / d)) - .01 ? b : a);
  /* 마디가 시작하는 자리. 못갖춘마디(pick)와, 도돌이나 박자 바뀜으로 길이가 다른 마디(runs: [시작, 마디 길이]의 묶음)를 그대로 따른다 */
  function barsOf(a, end) {
    if (a.bars) return a.bars; const out = [], off = a.pick || 0, runs = a.runs || [[off, a.unit]]; if (runs[0][0] > .02) out.push(0);
    runs.forEach(([t, len], i) => { const stop = runs[i + 1]?.[0] ?? end + len; for (let x = t; x < stop - .02; x += len) out.push(Math.round(x * 1000) / 1000); }); return out;
  }
  const beatOf = a => { const [n, d] = (a.meter || '').split('/').map(Number); return n ? d >= 8 && n % 3 === 0 ? 12 / d : d === 2 && n > 2 ? 2 : d > 4 ? 4 / d : 1 : [1.5, 4.5, 6].includes(a.unit) ? 1.5 : 1; };
  function build(a) {
    const keys = a.keys || [[0, a.key ?? keyOf([...a.notes, ...a.acc.filter(n => n.l)])]], keyAt = s => (keys.findLast(k => k[0] <= s + .05) || keys[0])[1], f = keys[0][1], all = [...a.notes, ...a.acc.filter(n => n.l)], end = Math.max(...all.map(n => n.s)), sad = keys[0][2], minor = a.up ? 9 /* 올림표 연습은 모두 ♯으로 */ : sad != null ? !!sad : Math.min(...all.filter(n => n.s > end - 1.6).map(n => n.m)) % 12 === pcOf(f + 3), off = a.pick || 0, last = Math.max(...all.map(n => n.s + Math.min(n.d, 4))), B = barsOf(a, last), barAt = s => { let lo = 0, hi = B.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (B[m] <= s + .04) lo = m; else hi = m - 1; } return lo; }, base = beatOf(a), beatFor = s => a.ts ? beatOf({ unit: a.unit, meter: (t => t[1] + '/' + t[2])(a.ts.findLast(x => x[0] <= s + .05) || a.ts[0]) }) : base, staves = [], gaps = [];
    const src = [a.notes, a.acc.filter(n => n.l)], onlyLeft = a.clef ? a.clef === 'f' : !a.two && a.notes.length && a.notes.reduce((s, n) => s + n.m, 0) / a.notes.length < 55;
    for (const l of a.solo ? [1] : a.two ? [0, 1] : [0]) {
      const ev = [], grs = src[l].filter(n => n.gr); for (const n of src[l].filter(n => !n.gr).sort((x, y) => x.s - y.s || x.m - y.m)) { const e = ev.at(-1); if (e && n.s - e.s < .06) { if (!e.ns.some(x => x.m === n.m)) e.ns.push({ m: n.m, d: n.d, f: n.f }); } else ev.push({ s: n.s, st: n.st, sa: n.sa, sz: n.sz, dy: n.dy, ns: [{ m: n.m, d: n.d, f: n.f }] }); }
      for (const n of grs) { const e = ev.find(e => e.s > n.s + .01); if (e) (e.gr ||= []).push({ m: n.m, s: n.s, f: n.f }); }
      const rests = [], state = new Map(); let bar = -1, t = 0;
      ev.forEach((e, i) => {
        const gap = (ev[i + 1]?.s ?? e.s + 4) - e.s, d = Math.max(...e.ns.map(n => n.d)); if (gap < 2) gaps.push(gap);
        e.d = near(gap <= 1.01 && d > gap * .35 ? gap : Math.min(d, gap)); e.t3 = Math.abs(gap - 1 / 3) < .02 ? 1 / 3 : Math.abs(gap - 1 / 6) < .012 ? 1 / 6 : Math.abs(gap - 2 / 3) < .02 ? 2 / 3 : 0; if (e.t3) e.d = e.t3; /* 셋잇단음표 */ e.fl = e.d > .9 || e.t3 > .6 ? 0 : e.d > .3 ? 1 : e.d > .15 ? 2 : 3; e.gap = gap;
      });
      // 마디선을 넘거나 한 음표로 적을 수 없는 길이는 나눠서 붙임줄로 잇는다
      const cut = []; for (const e of ev) {
        cut.push(e); if (e.t3) { e.end = e.s + e.t3; continue; } const longest = Math.max(...e.ns.map(n => n.d)), raw = longest > e.gap * .85 || e.gap <= 1.01 && longest > e.gap * .35 ? e.gap : Math.min(longest, e.gap); let T = e === ev.at(-1) ? near(longest) : Math.abs(raw - near(raw)) < .13 ? near(raw) : Math.max(.25, Math.round(raw * 4) / 4), x = e.s, k = barAt(x), one = e;
        for (;;) {
          const stop = B[k + 1] ?? 1e9, room = stop - x, over = T > room + .06, part = over ? room : T; let left = part;
          for (;;) { const v = Math.abs(near(left) - left) < .13 ? near(left) : VAL.find(q => q <= left) || .125; one.d = v; one.fl = v > .9 ? 0 : v > .3 ? 1 : v > .15 ? 2 : 3; one.end = x + v; left -= v; x += v; if (left < .2) break; cut.push(one = { s: x, cont: e, ns: e.ns.map(n => ({ m: n.m })) }); }
          if (!over) break; T -= part; x = stop; k++; cut.push(one = { s: x, cont: e, ns: e.ns.map(n => ({ m: n.m })) });
        }
      }
      ev.splice(0, ev.length, ...cut);
      const fill = (x, to) => { // 빈 자리를 마디마다 쉼표로 채운다
        while (to - x > .45) { const k = barAt(x), b0 = B[k], b1 = B[k + 1] ?? 1e9, stop = Math.min(to, b1); if (x < b0 + .04 && to > b1 - .04 && b1 - b0 > a.unit * .74) { rests.push({ s: b0, d: 4, mid: (b0 + b1) / 2 }); x = b1; continue; }
          let room = stop - x; if (room < .2) { x = stop; continue; } const v = [4, 2, 1, .5, .25].find(q => q <= room + .05 && (beatFor(x) !== 1.5 || q !== 2)) || .25; rests.push({ s: x, d: v }); x += v; }
      };
      if (ev.length) { fill(0, ev[0].s); ev.forEach((e, i) => { if (ev[i + 1]) fill(e.end, ev[i + 1].s); else fill(e.end, B[barAt(e.end - .05) + 1] ?? 0); }); } else if (a.two) fill(0, B[barAt(end) + 1] ?? end);
      ev.forEach(e => {
        const b = barAt(e.s); e.beat = b * 64 + Math.floor((e.s - (b || !off ? B[b] : off - a.unit) + .04) / beatFor(e.s)); if (b !== bar) { bar = b; state.clear(); }
        const kf = keyAt(e.s); for (const n of e.ns) { const p = spell(n.m, kf, minor); n.step = p.step; if (e.cont) { n.sign = null; continue; } const now = state.has(p.step) ? state.get(p.step) : keyAcc(p.li, kf); n.sign = p.acc === now ? null : p.acc; state.set(p.step, p.acc); }
        for (const n of e.gr || []) { const p = spell(n.m, kf, minor); n.step = p.step; n.sign = p.acc === keyAcc(p.li, kf) ? null : p.acc; }
        e.ns.sort((x, y) => x.step - y.step);
      });
      const bass = l === 1 ? !a.g2 : onlyLeft, low = bass ? wi(43) : wi(64), cl = [[0, bass]], ova = [];
      { // 오선에서 멀리 벗어나는 마디: 낮은음자리표 자리의 높은 음은 높은음자리표로 바꾸고, 아주 높은 음은 한 옥타브 낮게 적고 8va를 붙인다
        const bars = []; for (const e of ev) (bars[barAt(e.s)] ||= []).push(e); const lo = [], hi = []; bars.forEach((q, b) => { lo[b] = Math.min(...q.flatMap(e => e.ns.map(n => n.step))); hi[b] = Math.max(...q.flatMap(e => e.ns.map(n => n.step))); });
        const N = bars.length, C4 = wi(60), tr = [], ov = []; if (bass && l === 1) { for (let b = 0; b < N; b++) tr[b] = lo[b] == null ? !!tr[b - 1] : lo[b] >= C4 - 1 && hi[b] >= C4 + 2 || !!tr[b - 1] && lo[b] >= C4 - 2; for (let b = 0; b < N; b++) if (tr[b] && !tr[b - 1]) { let e = b; while (tr[e]) e++; if (e - b < 2 && hi[b] < C4 + 5) tr[b] = false; b = e; } }
        for (let b = 0; b < N; b++) ov[b] = lo[b] != null && !(bass && !tr[b]) && hi[b] > wi(64) + 13 && lo[b] >= wi(64) + 4; for (let b = 1; b < N - 1; b++) if (!ov[b] && ov[b - 1] && ov[b + 1] && lo[b] >= wi(64) + 5) ov[b] = true;
        let was = bass; for (let b = 0; b < N; b++) { const now = bass && !tr[b]; if (now !== was && lo[b] != null) { if (b && bars.slice(0, b).some(q => q)) cl.push([B[b], now]); else cl[0][1] = now; was = now; } const k = (bass && tr[b] ? wi(64) - wi(43) : 0) + (ov[b] ? 7 : 0); if (k) for (const e of bars[b] || []) for (const n of [...e.ns, ...e.gr || []]) n.step -= k; if (ov[b]) { const u = ova.at(-1), to = B[b + 1] ?? B[b] + a.unit; if (u && Math.abs(u[1] - B[b]) < .05) u[1] = to; else ova.push([B[b], to]); } }
      }
      for (let i = 0; i < ev.length;) { // 한 박 안의 꼬리 있는 음을 한 묶음으로 잇는다
        let j = i + 1; if (ev[i].fl) while (j < ev.length && ev[j].fl && ev[j].beat === ev[i].beat && ev[j].s - ev[j - 1].end < .1) j++;
        const g = ev.slice(i, j), st = g.flatMap(e => e.ns.map(n => n.step - low)), up = (Math.max(...st) + Math.min(...st)) / 2 < 4; g.forEach(e => { e.up = up; e.g = g; }); i = j;
      }
      staves.push({ ev, rests, bass, low, l, cl, ova });
    }
    gaps.sort((x, y) => x - y); const g = gaps[gaps.length >> 3] || 1;
    return { end, fin: Math.max(B.at(-1) + a.unit, last - .05), end1: B.at(-1), f, keys, minor, wide: Math.max(...keys.map(k => Math.abs(k[1]))), staves, px: Math.max(46, Math.min(150, 25 / g)), unit: a.unit, pick: off, B, beatFor, meter: a.meter, ts: a.ts, secs: (() => { const k = off || a.runs && a.runs[0][0] > .02 ? 1 : 0, q = a.unit < 3 ? 8 : 4, out = [0]; for (let i = k + q; i < B.length && B[i] < end + .01; i += q) out.push(B[i]); return out; })() };
  }
  const signAt = (z, s) => { const t = z.ts ? z.ts.findLast(x => x[0] <= s + .05) || z.ts[0] : null; return t ? [t[1] + '', t[2] + ''] : z.meter ? z.meter.split('/') : time(z.unit); };
  const time = u => ({ 1.5: ['3', '8'], 4.5: ['9', '8'], 6: ['12', '8'], 2: ['2', '4'], 3: ['3', '4'], 4: ['4', '4'] }[u]);
  /* now: 지금 칠 박, hand: 연습하는 손, got: 이미 누른 음 */
  /* lines: 악보책처럼 여러 줄로 놓고 지금 줄을 맨 위에 둔다. 아니면 한 줄이 옆으로 흐른다. fingers: 손가락 번호 */
  function draw(g, W, H, z, pos, now, hand, tint, got, { lines, fingers, heat, still } = {}) {
    g.clearRect(0, 0, W, H); if (!z) return; if (!lines) return void line(g, W, H, z, pos, now, hand, tint, got, fingers, null, heat, still);
    const need = z.staves.length > 1 ? 23 : 14, n = Math.max(1, Math.min(4, Math.floor(H / (need * Math.min(10.5, W / 54))))), gap = Math.min(13.5, W / 38, H / n / need), px = z.px * Math.max(1, gap / 8.5);
    const room = W - 16 - (18 + gap * 5.7 + (z.wide ? (z.wide * .95 + .6) * gap : 0)) - gap * 2.5, fit = room / (z.unit * px), bars = fit < .8 && z.unit > 3 ? .5 : Math.max(1, Math.min(6, Math.floor(fit))) /* 좁은 화면의 촘촘한 마디는 반으로 나눈다 */, len = bars * z.unit, h = Math.min(H / n, need * gap * 1.25), key = bars + ':' + z.unit;
    if (z.rowKey !== key) { z.rowKey = key; z.rows = []; const cut = bars < 1 ? z.B.flatMap((b, i) => { const L = (z.B[i + 1] ?? b + z.unit) - b; return L > z.unit * .75 ? [b, b + L / 2] : [b]; }) : z.B, ch = [...(z.ts || []).slice(1), ...z.keys.slice(1)].map(t => t[0]); // 줄은 마디에서 나누고, 못갖춘마디는 첫 줄에 붙인다
      let a = cut[0], first = z.B[1] - z.B[0] < z.unit - .05 ? z.B[1] - z.B[0] : 0; for (let i = 1; i <= cut.length; i++) { const e = cut[i + 1] ?? cut[i] + z.unit * Math.min(1, bars); if (i === cut.length || e - a > len + first + .05 || ch.some(c => Math.abs(c - cut[i]) < .05)) { z.rows.push([a, i === cut.length ? Math.max(a + len, cut[i - 1] + z.unit * Math.min(1, bars)) : cut[i]]); a = cut[i]; first = 0; } } }
    const at = Math.max(0, z.rows.findLastIndex(r => r[0] <= Math.max(pos, 0) + .03));
    for (let i = 0; i < n; i++) { const r = z.rows[at + i]; if (!r || r[0] > z.end + .1 && i) break; const L = r[1] - r[0]; g.save(); g.translate(0, (H - h * n) / 2 + i * h); line(g, W, h, z, pos, now, hand, tint, got, fingers, { gap, a: r[0], len: L, px: room / Math.max(len, L), first: !i, sig: r[0] < z.B[0] + .05 || (z.ts || []).some(t => Math.abs(t[0] - r[0]) < .05), last: !z.rows[at + i + 1] }, heat); g.restore(); }
  }
  function line(g, W, H, z, pos, now, hand, tint, got, fingers, o, heat, still) {
    const two = z.staves.length > 1, gap = o ? o.gap : Math.min(10.5, two ? H / 20.5 : H / 12.5), top = (H - gap * (two ? 20.5 : 12.5)) / 2, px = o ? o.px : z.px * Math.max(1, gap / 8.5), tops = two ? [top + gap * (o ? 3 : 4.1), top + gap * (o ? 11.1 : 12.2)] : [top + gap * 4.3], kf = (z.keys.findLast(k => k[0] <= (o ? o.a : pos) + .05) || z.keys[0])[1], K = Math.abs(kf), fs = gap * 4;
    let x = 18 + gap * 3.3; const kx = x; x += z.wide * gap * .95 + (z.wide ? gap * .6 : 0); const tx = x; x += gap * 2.4; const clip = x, x0 = o ? x + gap * 2.2 : x + Math.max(34, W * .1), org = o ? o.a : Math.max(z.pick ? -9 : -1, pos), X = s => x0 + (s - org) * px, bar = o ? X(Math.max(pos, 0)) : x0;
    const music = (t, px, py, size = fs) => { g.font = `${size}px "Noto Music"`; g.fillText(t, px, py); };
    g.textAlign = 'left'; g.strokeStyle = LINE; g.lineWidth = 1;
    g.fillStyle = tint(hand === 'l') + '40'; if (!still) if (!o || pos < o.a + o.len - .02 && (o.first || pos >= o.a - .02)) g.fillRect(bar - gap * .95, tops[0] - gap * 1.5, gap * 1.9, tops.at(-1) + gap * 7 - tops[0]);
    z.staves.forEach((v, k) => {
      const s = { bass: v.cl.findLast(c => c[0] <= (o ? o.a : Math.max(pos, 0)) + .05)?.[1] ?? v.bass };
      const y = tops[k], b = y + gap * 4; g.beginPath(); for (let i = 0; i < 5; i++) { const q = Math.round(y + i * gap) + .5; g.moveTo(16, q); g.lineTo(W - 16, q); } g.stroke();
      g.fillStyle = INK; music(s.bass ? '\u{1D122}' : '\u{1D11E}', 20, b);
      for (let i = 0; i < K; i++) music(kf > 0 ? '♯' : '♭', kx + i * gap * .95, b - ((kf > 0 ? SHARP : FLAT)[i] - (s.bass ? 2 : 0)) * gap / 2 + gap * .52);
      const t = signAt(z, o ? o.a : pos); if (t && (!o || o.sig)) /* 박자표는 처음과 바뀌는 곳에만 적는다 */ { g.font = `600 ${gap * 2.5}px Plex, sans-serif`; g.textAlign = 'center'; g.fillText(t[0], tx + gap, y + gap * 1.9); g.fillText(t[1], tx + gap, y + gap * 3.9); g.textAlign = 'left'; }
    });
    if (two) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(16, tops[0]); g.lineTo(16, tops[1] + gap * 4); g.stroke(); }
    g.save(); g.beginPath(); g.rect(clip, 0, W - 16 - clip, H); g.clip();
    const s0 = o ? o.a - .02 : pos - (x0 - clip) / px - 1, s1 = o ? o.a + o.len - .03 : pos + (W - x0) / px + 1; g.strokeStyle = LINE; g.lineWidth = 1;
    if (heat) for (let i = 0; i < z.B.length; i++) { const b = z.B[i], e = z.B[i + 1] ?? z.fin; if (e < s0) continue; if (b > s1) break; const c = heat(i); if (!c) continue; const l = Math.max(clip, X(b) - gap * 1.5), r = Math.min(W - 16, X(e) - gap * 1.5); if (r > l) { g.fillStyle = c; g.fillRect(l, tops[0] - gap * 1.5, r - l, tops.at(-1) + gap * 7 - tops[0]); } } // 자주 틀리는 마디
    for (const b of z.B) { if (b < .02 || b < s0 - z.unit) continue; if (b > s1 + (o ? .1 : 0)) break; if (o && b < o.a + .1) continue; const bx = Math.round(X(b) - gap * 1.5) + .5; g.beginPath(); g.moveTo(bx, tops[0]); g.lineTo(bx, tops.at(-1) + gap * 4); g.stroke(); }
    if (!o || o.last) { const fx = o ? Math.min(X(z.fin) - gap * .6, W - 18) : X(z.fin) - gap * .6; if (fx < W) { g.strokeStyle = g.fillStyle = INK; const y0 = tops[0], y1 = tops.at(-1) + gap * 4; g.fillRect(fx - gap * .45, y0, gap * .45, y1 - y0); g.fillRect(fx - gap * .95, y0, 1.2, y1 - y0); g.strokeStyle = LINE; } } // 끝세로줄
    z.staves.forEach((v, k) => {
      const b = tops[k] + gap * 4, my = two ? hand === 'b' || (hand === 'l') === !!v.l : true, Y = n => b - (n.step - v.low) * gap / 2, seen = new Set();
      g.fillStyle = FAINT; for (const r of v.rests) if (r.s > s0 && r.s < s1) music(r.d >= 4 ? '\u{1D13B}' : r.d >= 2 ? '\u{1D13C}' : r.d >= 1 ? '\u{1D13D}' : r.d >= .5 ? '\u{1D13E}' : '\u{1D13F}', X(r.mid ?? r.s) - gap * (r.mid ? 1.6 : .6), b);
      g.fillStyle = INK; for (const [t, bs] of v.cl) if (t > (o ? o.a : Math.max(pos, 0)) + .05 && t < s1) music(bs ? '\u{1D122}' : '\u{1D11E}', X(t) - gap * 4.1, b, fs * .72);
      for (const [t, e] of v.ova) if (e > s0 + .1 && t < s1) { const x1 = Math.max(X(t) - gap * .6, clip + gap * .4), x2 = Math.min(X(e) - gap * 2.2, W - 20), y = Math.max(gap * 1.5, tops[k] - gap * 2.9); g.fillStyle = g.strokeStyle = INK; g.font = `italic 600 ${gap * 1.5}px Plex, sans-serif`; g.fillText('8va', x1, y); g.lineWidth = 1; g.setLineDash([gap * .5, gap * .4]); g.beginPath(); g.moveTo(x1 + gap * 3, y - gap * .4); g.lineTo(x2, y - gap * .4); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(x2, y - gap * .4); g.lineTo(x2, y + gap * .6); g.stroke(); }
      let i = v.ev.findIndex(e => e.s >= s0); if (i < 0) i = v.ev.length;
      for (; i < v.ev.length && v.ev[i].s <= s1; i++) {
        const e = v.ev[i], ex = X(e.s), F = j => { const q = v.ev[j]; return q && !q.cont && q.s >= s0 && q.s <= s1 && q.ns.some(n => n.f) ? X(q.s) : null; }, tight = j => { const a = F(j - 1), c = F(j); return a != null && c != null && c - a < Math.max(12, gap * 1.6) * .95; } /* 앞 번호와 붙는 자리 */, cur = my && Math.abs((e.cont || e).s - now) < .07, col = !my ? FAINT : cur ? INK : (e.cont || e).s < now ? FAINT : INK, hi = e.ns.at(-1), lo = e.ns[0], sw = gap * .62;
        g.strokeStyle = LINE; g.lineWidth = 1; const led = q => { g.beginPath(); g.moveTo(ex - gap, b - q * gap / 2); g.lineTo(ex + gap, b - q * gap / 2); g.stroke(); };
        for (let q = -2; q >= lo.step - v.low; q -= 2) led(q); for (let q = 10; q <= hi.step - v.low; q += 2) led(q);
        g.fillStyle = g.strokeStyle = col; g.lineWidth = Math.max(1.2, gap * .15);
        if (!seen.has(e.g) && e.d < 3.9) { // 기둥과 꼬리
          seen.add(e.g); const gr = e.g, up = e.up, sx = q => X(q.s) + (up ? sw : -sw), end = up ? Math.min(...gr.map(q => Y(q.ns.at(-1)))) - gap * 3.2 : Math.max(...gr.map(q => Y(q.ns[0]))) + gap * 3.2; gr.end = end;
          for (const q of gr) { g.beginPath(); g.moveTo(sx(q), up ? Y(q.ns[0]) : Y(q.ns.at(-1))); g.lineTo(sx(q), end); g.stroke(); }
          if (gr.length > 2 && gr.filter(q => q.t3).length >= 2) { g.save(); g.font = `italic 600 ${gap * 1.5}px Plex, sans-serif`; g.textAlign = 'center'; g.fillText(gr[0].t3 && gr[0].t3 < .2 && gr.length > 4 ? '6' : '3', (sx(gr[0]) + sx(gr[1])) / 2, end + (up ? gap * 2.1 : -gap * 1.1)); g.restore(); }
          if (gr.length > 1) for (let n = 1; n <= 3; n++) for (let q = 0; q < gr.length; q++) if (gr[q].fl >= n) { const by = end + (up ? 1 : -1) * (n - 1) * gap * .8, nx = gr[q + 1]?.fl >= n ? sx(gr[q + 1]) : gr[q - 1]?.fl >= n ? null : sx(gr[q]) + (q ? -1 : 1) * gap; if (nx != null) g.fillRect(Math.min(sx(gr[q]), nx) - .6, up ? by : by - gap * .5, Math.abs(nx - sx(gr[q])) + 1.2, gap * .5); }
          if (gr.length === 1) for (let n = 0; n < e.fl; n++) { const by = end + (up ? 1 : -1) * n * gap * .8, d = up ? 1 : -1; g.beginPath(); g.moveTo(sx(e), by); g.quadraticCurveTo(sx(e) + gap * 1.1, by + d * gap, sx(e) + gap * .7, by + d * gap * 2.1); g.stroke(); }
        }
        if (e.st) { g.beginPath(); g.arc(ex, e.up ? Y(lo) + gap * 1.05 : Y(hi) - gap * 1.05, gap * .2, 0, 7); g.fill(); }
        if (e.dy) { g.save(); g.font = `italic 700 ${gap * 1.7}px "Times New Roman", serif`; g.textAlign = 'center'; g.fillText(e.dy, ex, Math.max(b + gap * 2.6, Y(lo) + gap * 2.4)); g.restore(); }
        if (e.sa) { const z9 = v.ev.slice(i + 1).find(q => q.sz); if (z9) { const d = e.up ? 1 : -1, n0 = e.up ? lo : hi, n9 = e.up ? z9.ns[0] : z9.ns.at(-1), y0 = Y(n0) + d * gap * .95, y9 = Y(n9) + d * gap * .95, x9 = X(z9.s), h = d * gap * 1.5; g.beginPath(); g.moveTo(ex, y0); g.bezierCurveTo(ex + (x9 - ex) * .25, y0 + h, ex + (x9 - ex) * .75, y9 + h, x9, y9); g.bezierCurveTo(ex + (x9 - ex) * .75, y9 + h * .78, ex + (x9 - ex) * .25, y0 + h * .78, ex, y0); g.fill(); } }
        if (e.cont) { const pr = v.ev[i - 1], x1 = o ? Math.max(X(pr.s) + gap * .9, clip + gap * .4) : X(pr.s) + gap * .9, x2 = ex - gap * .9, dir = e.up ? 1 : -1; g.lineWidth = Math.max(1.2, gap * .16); if (x2 > x1) for (const n of e.ns) { const y = Y(n) + dir * gap * .75; g.beginPath(); g.moveTo(x1, y); g.quadraticCurveTo((x1 + x2) / 2, y + dir * Math.min(gap * 1.3, (x2 - x1) * .4), x2, y); g.stroke(); } }
        if (fingers && my && !e.cont && e.ns.some(n => n.f)) { // 손가락 번호: 오른손은 위, 왼손은 아래
          const end = e.d < 3.9 ? e.g.end : null, tl = tight(i), tr = tight(i + 1), run = tl && (tr || tight(i - 1)) || tr && tight(i + 2), fz = Math.max(12, gap * (run ? 1.3 : 1.6)), prv = v.ev[i - 1], T = e.ns.map(n => n.f || ''), same = prv && !cur && T.length > 1 && e.s - prv.s < 1.01 && prv.ns.length === e.ns.length && prv.ns.every((n, q) => n.m === e.ns[q].m && n.f === e.ns[q].f); // 같은 화음이 이어지면 번호를 되풀이하지 않는다
          if (!same) {
            g.font = `600 ${fz}px Plex, sans-serif`; g.textAlign = 'center'; g.fillStyle = cur ? tint(!!v.l, 1) : e.s < now ? FAINT : '#5d6064'; g.strokeStyle = '#faf8f2'; g.lineWidth = 4; g.lineJoin = 'round';
            const nx = v.ev[i + 1], wide = g.measureText(T.join(' ')).width + 6 > Math.min(nx ? X(nx.s) - ex : 1e9, prv ? ex - X(prv.s) : 1e9), rows = wide ? [...T].reverse() : [T.join(' ')], lh = fz * .98; // 촘촘하면 악보책처럼 위아래로 쌓는다
            const y0 = v.l ? Math.max(b + gap + fz * .75, (e.up || end == null ? Y(lo) : end) + gap * .75 + fz * .75) : Math.min(tops[k] - gap * .7, (e.up && end != null ? end : Y(hi)) - gap * .8) - lh * (rows.length - 1), y1 = v.l ? Math.min(y0, H - 3 - lh * (rows.length - 1)) : y0 < gap * 1.2 && rows.length === 1 && end != null ? Math.max(e.up ? Y(lo) + gap * 2 : end + gap * 1.6, gap * 1.2) /* 위에 자리가 없으면 음표를 덮지 않게 아래에 적는다 */ : Math.max(y0, gap * 1.2);
            const near = fz * 1.15, dl = ex - (F(i - 1) ?? -1e9), dr = (F(i + 1) ?? 1e9) - ex, room = d => Math.max(0, d - fz * .8), fx = run ? ex : tl ? ex + Math.min((near - dl) / 2, room(dr)) : tr ? ex - Math.min((near - dr) / 2, room(dl)) : ex /* 둘이 붙으면 옆으로 벌리고, 여럿이 붙으면 위아래로 엇갈려 적는다 */, fy = y1 + (run && i % 2 && rows.length === 1 ? (v.l ? 1 : -1) * lh : 0);
            rows.forEach((t, q) => { g.strokeText(t, fx, fy + q * lh); g.fillText(t, fx, fy + q * lh); }); g.textAlign = 'left'; g.fillStyle = g.strokeStyle = col;
          }
        }
        if (e.gr) e.gr.forEach((n, q) => { // 꾸밈음은 작게, 빗금을 그어 앞에 붙인다
          const gx = ex - gap * (1.7 * (e.gr.length - q) + (e.ns.some(n => n.sign != null) ? 1.6 : .3)), y = Y(n), c = my && Math.abs(n.s - now) < .02 ? tint(!!v.l, 1) : col; g.fillStyle = g.strokeStyle = c; g.beginPath(); g.ellipse(gx, y, gap * .42, gap * .3, -.38, 0, 7); g.fill(); g.lineWidth = Math.max(1, gap * .11);
          for (let q = 10; q <= n.step - v.low; q += 2) { g.beginPath(); g.moveTo(gx - gap * .65, b - q * gap / 2); g.lineTo(gx + gap * .65, b - q * gap / 2); g.stroke(); }
          g.beginPath(); g.moveTo(gx + gap * .4, y); g.lineTo(gx + gap * .4, y - gap * 2.3); g.quadraticCurveTo(gx + gap * 1.1, y - gap * 1.6, gx + gap * .9, y - gap); g.stroke(); if (e.gr.length === 1) { g.beginPath(); g.moveTo(gx - gap * .2, y - gap * .9); g.lineTo(gx + gap * 1, y - gap * 1.9); g.stroke(); }
          if (n.sign != null) music(n.sign > 0 ? '♯' : n.sign < 0 ? '♭' : '♮', gx - gap * 1.3, y + gap * .35, fs * .68); if (fingers && n.f && my) { g.font = `600 ${Math.max(11, gap * 1.2)}px Plex, sans-serif`; g.textAlign = 'center'; g.fillText(n.f, gx, y - gap * 2.7); g.textAlign = 'left'; } g.fillStyle = g.strokeStyle = col;
        });
        let prev = null; for (const n of e.ns) {
          const y = Y(n), side = prev != null && n.step - prev === 1 ? (e.up ? 1 : -1) * gap * 1.15 : 0; prev = side ? null : n.step;
          const c = cur ? got.has(n.m) ? '#1f9d5c' : tint(!!v.l, 1) : col; g.fillStyle = g.strokeStyle = c;
          g.beginPath(); g.ellipse(ex + side, y, gap * .66, gap * .46, -.38, 0, 7); if (e.d >= 1.9) { g.lineWidth = gap * .22; g.stroke(); } else g.fill();
          if (n.sign != null) music(n.sign > 0 ? '♯' : n.sign < 0 ? '♭' : '♮', ex - gap * 1.95, y + gap * .52);
          if ([.75, 1.5, 3, 6].includes(e.d)) { g.beginPath(); g.arc(ex + gap * 1.15, y - ((n.step - v.low) % 2 ? 0 : gap * .3), gap * .17, 0, 7); g.fill(); }
        }
      }
    });
    g.restore(); return { x0, px, org, tops, gap };
  }
  /* 처음부터 끝까지 펼친 악보(스케치, 인쇄). 폭에 맞춰 줄을 나누고 줄마다 따로 그린다 */
  function page(z, W, gap = Math.max(8.2, Math.min(10.5, W / 62))) {
    const two = z.staves.length > 1, H = Math.round((two ? 26 : 17) * gap), room = W - 16 - (18 + gap * 5.7 + (z.wide ? (z.wide * .95 + .6) * gap : 0)) - gap * 3.2, px = z.px * .66 * Math.max(1, gap / 8.5), n = Math.max(1, Math.min(6, Math.floor(room / (z.unit * px)))), rows = [], N = z.B.filter(b => b < z.end + .01).length || 1;
    for (let i = 0; i < N; i += n) { const a = z.B[i], e = z.B[Math.min(N, i + n)] ?? z.fin, L = Math.max(e - a, z.unit * Math.min(n, 1)); rows.push({ a, len: L, first: i, bars: Math.min(n, N - i), px: room / (i && N - i < n ? z.unit * n : L), gap, last: i + n >= N, sig: !i }); }
    return { H, rows, draw: (g, i, { pos = -9, tint, names, heat } = {}) => line(g, W, H, z, pos, pos < -1 ? -9 : pos, 'b', tint, new Set(), names, rows[i], heat, pos < rows[i].a - .02 || pos >= rows[i].a + rows[i].len - .02) };
  }
  /* 악보에 적힌 대로의 검은 건반 이름. 같은 건반도 곡의 조에 따라 라♯이거나 시♭이다 */
  const black = (z, m, s = 0) => { const p = spell(m, (z.keys.findLast(k => k[0] <= s + .05) || z.keys[0])[1], z.minor); return p && Math.abs(p.acc) === 1 ? [p.li, p.acc > 0 ? '♯' : '♭'] : null; };
  return { build, draw, page, spell, keyOf, barsOf, beatOf, black };
})();
if (typeof module !== 'undefined') module.exports = Sheet;
