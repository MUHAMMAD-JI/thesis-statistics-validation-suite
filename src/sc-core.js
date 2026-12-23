/* ScholarCalc core: pure statistics + parsing + APA formatting. Works in browser (window.SC) and Node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(require('../vendor/jstat.min.js').jStat || require('../vendor/jstat.min.js')); }
  else { root.SC = factory(root.jStat); }
})(typeof self !== 'undefined' ? self : this, function (jStat) {
  'use strict';
  var SC = {};

  /* ---------- helpers ---------- */
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(a) { return sum(a) / a.length; }
  function variance(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return s / (a.length - 1); }
  function sd(a) { return Math.sqrt(variance(a)); }
  function quantile7(sorted, p) { var h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); }
  function tcdf(t, df) { return jStat.studentt.cdf(t, df); }
  function p2t(t, df) { return 2 * (1 - tcdf(Math.abs(t), df)); }
  function tinv(p, df) { return jStat.studentt.inv(p, df); }
  function zinv(p) { return jStat.normal.inv(p, 0, 1); }
  function corr(x, y) { var mx = mean(x), my = mean(y), sxy = 0, sxx = 0, syy = 0; for (var i = 0; i < x.length; i++) { var dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; } return sxy / Math.sqrt(sxx * syy); }
  SC.util = { sum: sum, mean: mean, variance: variance, sd: sd, corr: corr };

  /* ---------- formatting ---------- */
  function f(x, d) { if (x === null || x === undefined || isNaN(x)) return '—'; d = d === undefined ? 2 : d; return Number(x).toFixed(d); }
  function noLead(s) { return s.replace(/^(-?)0\./, '$1.'); }
  function fp(p) { if (isNaN(p)) return '—'; if (p < 0.001) return '< .001'; return '= ' + noLead(p.toFixed(3)); }
  function fpTable(p) { if (p < 0.001) return '< .001'; return p.toFixed(3); }
  SC.fmt = { f: f, noLead: noLead, fp: fp, fpTable: fpTable };

  /* ---------- parsing (paste from Excel) ---------- */
  // Returns {names:[], cols:[[numbers]...], rows:[[cells]]}. Tabs keep empty cells (unequal columns).
  SC.parse = function (text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return { names: [], cols: [], rows: [] };
    var hasTab = lines.some(function (l) { return l.indexOf('\t') >= 0; });
    var rows = lines.map(function (l) {
      if (hasTab) return l.split('\t').map(function (c) { return c.trim(); });
      if (l.indexOf(';') >= 0) return l.split(';').map(function (c) { return c.trim(); });
      if (l.indexOf(',') >= 0) return l.split(',').map(function (c) { return c.trim(); });
      return l.trim().split(/\s+/);
    });
    var names = null;
    if (rows[0].some(function (c) { return c !== '' && isNaN(Number(c)); })) { names = rows.shift(); }
    var k = rows.reduce(function (m, r) { return Math.max(m, r.length); }, names ? names.length : 0);
    var cols = [];
    for (var j = 0; j < k; j++) { cols.push([]); }
    rows.forEach(function (r) { for (var j = 0; j < k; j++) { var c = r[j]; if (c !== undefined && c !== '' && !isNaN(Number(c))) cols[j].push(Number(c)); } });
    if (!names) { names = []; for (var i = 0; i < k; i++) names.push('Var' + (i + 1)); }
    return { names: names, cols: cols, rows: rows };
  };
  // Complete rows only (listwise), numeric matrix
  SC.parseMatrix = function (text) {
    var p = SC.parse(text), m = [], dropped = 0;
    p.rows.forEach(function (r) { var nums = r.map(Number); if (r.length === p.names.length && nums.every(function (v, i) { return r[i] !== '' && !isNaN(v); })) m.push(nums); else dropped++; });
    return { names: p.names, matrix: m, dropped: dropped };
  };
  SC.parseList = function (text) { return String(text || '').split(/[\s,;\t]+/).filter(function (s) { return s !== '' && !isNaN(Number(s)); }).map(Number); };

  function need(cond, msg) { if (!cond) throw new Error(msg); }

  /* ---------- 1. Cronbach's alpha ---------- */
  SC.cronbach = function (matrix, names) {
    var n = matrix.length, k = matrix[0] ? matrix[0].length : 0;
    need(n >= 3 && k >= 2, 'Kam az kam 3 respondents aur 2 items chahiye (at least 3 rows and 2 item columns).');
    var items = []; for (var j = 0; j < k; j++) items.push(matrix.map(function (r) { return r[j]; }));
    var totals = matrix.map(function (r) { return sum(r); });
    var itemVars = items.map(variance), sumItemVar = sum(itemVars), totVar = variance(totals);
    var alpha = (k / (k - 1)) * (1 - sumItemVar / totVar);
    var rs = [], cnt = 0;
    for (var a = 0; a < k; a++) for (var b = a + 1; b < k; b++) { rs.push(corr(items[a], items[b])); cnt++; }
    var rbar = mean(rs), stdAlpha = k * rbar / (1 + (k - 1) * rbar);
    var itemStats = items.map(function (it, j) {
      var rest = matrix.map(function (r) { return sum(r) - r[j]; });
      var sub = matrix.map(function (r) { return r.filter(function (_, i) { return i !== j; }); });
      var aDel = k > 2 ? SC.cronbach._alphaOnly(sub) : NaN;
      return { name: names[j], mean: mean(it), sd: sd(it), citc: corr(it, rest), alphaIfDeleted: aDel };
    });
    // Feldt 95% CI
    var df1 = n - 1, df2 = (n - 1) * (k - 1);
    var lo = 1 - (1 - alpha) * jStat.centralF.inv(0.975, df1, df2);
    var hi = 1 - (1 - alpha) * jStat.centralF.inv(0.025, df1, df2);
    var label = alpha >= 0.9 ? 'excellent' : alpha >= 0.8 ? 'good' : alpha >= 0.7 ? 'acceptable' : alpha >= 0.6 ? 'questionable' : alpha >= 0.5 ? 'poor' : 'unacceptable';
    return { n: n, k: k, alpha: alpha, stdAlpha: stdAlpha, rbar: rbar, ciLow: lo, ciHigh: hi, sumItemVar: sumItemVar, totVar: totVar, items: itemStats, label: label };
  };
  SC.cronbach._alphaOnly = function (m) { var k = m[0].length, its = []; for (var j = 0; j < k; j++) its.push(m.map(function (r) { return r[j]; })); return (k / (k - 1)) * (1 - sum(its.map(variance)) / variance(m.map(function (r) { return sum(r); }))); };

  /* ---------- 2. Sample size ---------- */
  SC.sampleSize = function (o) {
    var conf = o.confidence || 0.95, e = o.margin || 0.05, p = o.p === undefined ? 0.5 : o.p, N = o.N || 0;
    need(e > 0 && e < 1 && p > 0 && p < 1, 'Margin of error aur proportion 0 aur 1 ke darmiyan hon.');
    var z = zinv(1 - (1 - conf) / 2);
    var n0 = z * z * p * (1 - p) / (e * e);
    var nFinite = N > 0 ? n0 / (1 + (n0 - 1) / N) : null;
    var yamane = N > 0 ? N / (1 + N * e * e) : null;
    return { z: z, n0: n0, cochran: Math.ceil(n0), finite: nFinite === null ? null : Math.ceil(nFinite), finiteRaw: nFinite, yamane: yamane === null ? null : Math.ceil(yamane), yamaneRaw: yamane, conf: conf, e: e, p: p, N: N };
  };

  /* ---------- 3. Independent t ---------- */
  SC.tIndependent = function (x, y) {
    need(x.length >= 2 && y.length >= 2, 'Har group mein kam az kam 2 values chahiye.');
    var n1 = x.length, n2 = y.length, m1 = mean(x), m2 = mean(y), v1 = variance(x), v2 = variance(y);
    var sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2), se = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
    var t = (m1 - m2) / se, df = n1 + n2 - 2, p = p2t(t, df);
    var seW = Math.sqrt(v1 / n1 + v2 / n2), tW = (m1 - m2) / seW;
    var dfW = Math.pow(v1 / n1 + v2 / n2, 2) / (Math.pow(v1 / n1, 2) / (n1 - 1) + Math.pow(v2 / n2, 2) / (n2 - 1)), pW = p2t(tW, dfW);
    var tc = tinv(0.975, df), d = (m1 - m2) / Math.sqrt(sp2);
    // Levene (mean-centered, as SPSS)
    var zx = x.map(function (v) { return Math.abs(v - m1); }), zy = y.map(function (v) { return Math.abs(v - m2); });
    var lev = SC.anova([zx, zy]);
    return { n1: n1, n2: n2, m1: m1, m2: m2, sd1: Math.sqrt(v1), sd2: Math.sqrt(v2), sp: Math.sqrt(sp2), se: se, t: t, df: df, p: p, diff: m1 - m2, ciLow: (m1 - m2) - tc * se, ciHigh: (m1 - m2) + tc * se, tW: tW, dfW: dfW, pW: pW, seW: seW, d: d, leveneF: lev.F, leveneP: lev.p };
  };

  /* ---------- 4. Paired t ---------- */
  SC.tPaired = function (x, y) {
    need(x.length === y.length, 'Dono columns mein barabar values honi chahiye (paired data).');
    need(x.length >= 2, 'Kam az kam 2 pairs chahiye.');
    var d = x.map(function (v, i) { return v - y[i]; }), n = d.length, md = mean(d), sdd = sd(d), se = sdd / Math.sqrt(n);
    var t = md / se, df = n - 1, p = p2t(t, df), tc = tinv(0.975, df);
    return { n: n, m1: mean(x), m2: mean(y), sd1: sd(x), sd2: sd(y), md: md, sdd: sdd, se: se, t: t, df: df, p: p, ciLow: md - tc * se, ciHigh: md + tc * se, dz: md / sdd, r: corr(x, y) };
  };

  /* ---------- 5. One-way ANOVA ---------- */
  SC.anova = function (groups) {
    groups = groups.filter(function (g) { return g.length > 0; });
    need(groups.length >= 2, 'Kam az kam 2 groups chahiye.');
    var all = [].concat.apply([], groups), N = all.length, k = groups.length, gm = mean(all);
    var ssb = 0, ssw = 0;
    groups.forEach(function (g) { var m = mean(g); ssb += g.length * (m - gm) * (m - gm); g.forEach(function (v) { ssw += (v - m) * (v - m); }); });
    var dfb = k - 1, dfw = N - k, msb = ssb / dfb, msw = ssw / dfw, F = msb / msw, p = 1 - jStat.centralF.cdf(F, dfb, dfw);
    var eta2 = ssb / (ssb + ssw), omega2 = (ssb - dfb * msw) / (ssb + ssw + msw);
    return { k: k, N: N, grandMean: gm, ssb: ssb, ssw: ssw, sst: ssb + ssw, dfb: dfb, dfw: dfw, msb: msb, msw: msw, F: F, p: p, eta2: eta2, omega2: omega2,
      groups: groups.map(function (g) { return { n: g.length, mean: mean(g), sd: g.length > 1 ? sd(g) : NaN }; }) };
  };



  /* ---------- Repeated-measures ANOVA (one within factor) ---------- */
  function det(A) { var M = A.map(function (r) { return r.slice(); }), n = M.length, d = 1;
    for (var i = 0; i < n; i++) { var p = i; for (var r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (M[p][i] === 0) return 0; if (p !== i) { var t = M[p]; M[p] = M[i]; M[i] = t; d = -d; } d *= M[i][i];
      for (var r2 = i + 1; r2 < n; r2++) { var c = M[r2][i] / M[i][i]; for (var j = i; j < n; j++) M[r2][j] -= c * M[i][j]; } }
    return d; }
  SC.rmAnova = function (m, names) { // m: rows = subjects, cols = conditions (complete cases)
    var n = m.length, k = m[0] ? m[0].length : 0;
    need(k >= 2, 'Kam az kam 2 conditions (columns) chahiye.'); need(n >= 3, 'Kam az kam 3 participants (rows) chahiye.');
    var cols = []; for (var j = 0; j < k; j++) cols.push(m.map(function (r) { return r[j]; }));
    var G = mean([].concat.apply([], m)), cm = cols.map(mean), sm = m.map(mean), sst = 0;
    m.forEach(function (r) { r.forEach(function (v) { sst += (v - G) * (v - G); }); });
    var ssc = n * sum(cm.map(function (x) { return (x - G) * (x - G); })), sss = k * sum(sm.map(function (x) { return (x - G) * (x - G); })), sse = sst - ssc - sss;
    var df1 = k - 1, df2 = (n - 1) * (k - 1), msc = ssc / df1, mse = sse / df2, Fv = msc / mse;
    var pf = function (e) { return 1 - jStat.centralF.cdf(Fv, df1 * e, df2 * e); };
    // covariance matrix and orthonormal (normalised Helmert) contrasts
    var S = cols.map(function (a, i) { return cols.map(function (b) { var ma = cm[i], mb = mean(b), s2 = 0; for (var r = 0; r < n; r++) s2 += (a[r] - ma) * (b[r] - mb); return s2 / (n - 1); }); });
    var C = []; for (var i = 1; i < k; i++) { var row = [], nr = Math.sqrt(i * (i + 1)); for (var j2 = 0; j2 < k; j2++) row.push(j2 < i ? 1 / nr : (j2 === i ? -i / nr : 0)); C.push(row); }
    var A = C.map(function (ci) { return C.map(function (cj) { var s3 = 0; for (var a2 = 0; a2 < k; a2++) for (var b2 = 0; b2 < k; b2++) s3 += ci[a2] * S[a2][b2] * cj[b2]; return s3; }); });
    var d = df1, tr = 0, tr2 = 0; for (var i2 = 0; i2 < d; i2++) { tr += A[i2][i2]; for (var j3 = 0; j3 < d; j3++) tr2 += A[i2][j3] * A[i2][j3]; }
    var gg = tr * tr / (d * tr2), hf = Math.min(1, (n * d * gg - 2) / (d * (n - 1 - d * gg))), lb = 1 / d;
    var W = 1, chi = 0, mdf = d * (d + 1) / 2 - 1, mp = 1;
    if (d > 1) { W = det(A) / Math.pow(tr / d, d); var fc = (2 * d * d + d + 2) / (6 * d * (n - 1)); var f1 = 1 - fc, dr = n - 1; chi = -dr * f1 * Math.log(W); var w2 = (d + 2) * (d - 1) * (d - 2) * (2 * d * d * d + 6 * d * d + 3 * k + 2) / (288 * Math.pow(dr * d * f1, 2)); var p1 = 1 - jStat.chisquare.cdf(chi, mdf), p2 = 1 - jStat.chisquare.cdf(chi, mdf + 4); mp = p1 + w2 * (p2 - p1); }
    var pairs = [], mPairs = k * (k - 1) / 2;
    for (var a3 = 0; a3 < k; a3++) for (var b3 = a3 + 1; b3 < k; b3++) { var t = SC.tPaired(cols[a3], cols[b3]); pairs.push({ a: names ? names[a3] : 'C' + (a3 + 1), b: names ? names[b3] : 'C' + (b3 + 1), md: t.md, se: t.se, t: t.t, df: t.df, p: t.p, pAdj: Math.min(1, t.p * mPairs), ciLow: t.ciLow, ciHigh: t.ciHigh }); }
    return { n: n, k: k, ssc: ssc, sss: sss, sse: sse, sst: sst, df1: df1, df2: df2, msc: msc, mse: mse, F: Fv, p: pf(1), pGG: pf(gg), pHF: pf(hf), pLB: pf(lb), gg: gg, hf: hf, lb: lb,
      W: W, chi: chi, mdf: mdf, mp: mp, sphericityOK: d === 1 || mp >= 0.05, eta2p: ssc / (ssc + sse), ng2: ssc / (ssc + sss + sse),
      conds: cols.map(function (c) { return { mean: mean(c), sd: sd(c) }; }), pairs: pairs };
  };

  /* ---------- Tukey HSD (Tukey-Kramer for unequal n) ---------- */
  SC.tukey = function (groups, names) {
    var a = SC.anova(groups), k = a.k, df = a.dfw, qc = jStat.tukey.inv(0.95, k, df), out = [];
    for (var i = 0; i < k; i++) for (var j = i + 1; j < k; j++) {
      var gi = a.groups[i], gj = a.groups[j], diff = gj.mean - gi.mean, se = Math.sqrt(a.msw / 2 * (1 / gi.n + 1 / gj.n));
      var q = Math.abs(diff) / se, p = 1 - jStat.tukey.cdf(q, k, df); if (p < 0) p = 0;
      out.push({ a: names ? names[i] : 'G' + (i + 1), b: names ? names[j] : 'G' + (j + 1), diff: diff, se: se * Math.SQRT2, q: q, p: p, ciLow: diff - qc * se, ciHigh: diff + qc * se, reject: p < 0.05 });
    }
    return { qcrit: qc, df: df, k: k, pairs: out };
  };


  /* ---------- rank helpers ---------- */
  function rankAll(v) { // average ranks for ties; returns {ranks, tieTerm: Σ(t³ − t)}
    var idx = v.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return a[0] - b[0]; }), ranks = new Array(v.length), tie = 0, i = 0;
    while (i < idx.length) { var j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; var rk = (i + j) / 2 + 1, t = j - i + 1; if (t > 1) tie += t * t * t - t; for (var m = i; m <= j; m++) ranks[idx[m][1]] = rk; i = j + 1; }
    return { ranks: ranks, tieTerm: tie };
  }
  SC.rankAll = rankAll;
  function normP2(z) { return 2 * (1 - jStat.normal.cdf(Math.abs(z), 0, 1)); }

  /* ---------- Mann-Whitney U ---------- */
  SC.mannWhitney = function (x, y) {
    need(x.length >= 2 && y.length >= 2, 'Har group mein kam az kam 2 values chahiye.');
    var n1 = x.length, n2 = y.length, N = n1 + n2, rk = rankAll(x.concat(y)), R1 = sum(rk.ranks.slice(0, n1)), R2 = sum(rk.ranks.slice(n1));
    var U1 = R1 - n1 * (n1 + 1) / 2, U2 = n1 * n2 - U1, U = Math.min(U1, U2);
    var sdU = Math.sqrt(n1 * n2 / 12 * ((N + 1) - rk.tieTerm / (N * (N - 1)))), z = (U1 - n1 * n2 / 2) / sdU, p = normP2(z);
    var sx = x.slice().sort(function (a, b) { return a - b; }), sy = y.slice().sort(function (a, b) { return a - b; });
    return { n1: n1, n2: n2, R1: R1, R2: R2, meanR1: R1 / n1, meanR2: R2 / n2, U1: U1, U2: U2, U: U, W: Math.min(R1, R2), z: z, p: p, r: Math.abs(z) / Math.sqrt(N), md1: quantile7(sx, 0.5), md2: quantile7(sy, 0.5), ties: rk.tieTerm > 0 };
  };

  /* ---------- Wilcoxon signed-rank ---------- */
  SC.wilcoxon = function (x, y) {
    need(x.length === y.length, 'Dono columns mein barabar values honi chahiye (paired data).');
    var d = x.map(function (v, i) { return y[i] - v; }), nz = d.filter(function (v) { return v !== 0; }), n = nz.length;
    need(n >= 2, 'Kam az kam 2 non-zero differences chahiye.');
    var rk = rankAll(nz.map(Math.abs)), Wp = 0, Wm = 0, np = 0, nm = 0;
    nz.forEach(function (v, i) { if (v > 0) { Wp += rk.ranks[i]; np++; } else { Wm += rk.ranks[i]; nm++; } });
    var mu = n * (n + 1) / 4, sdW = Math.sqrt(n * (n + 1) * (2 * n + 1) / 24 - rk.tieTerm / 48), T = Math.min(Wp, Wm), z = (T - mu) / sdW, p = normP2(z);
    var sx = x.slice().sort(function (a, b) { return a - b; }), sy = y.slice().sort(function (a, b) { return a - b; });
    return { nTotal: x.length, n: n, zeros: x.length - n, np: np, nm: nm, Wp: Wp, Wm: Wm, meanRp: np ? Wp / np : 0, meanRm: nm ? Wm / nm : 0, T: T, z: z, p: p, r: Math.abs(z) / Math.sqrt(n), md1: quantile7(sx, 0.5), md2: quantile7(sy, 0.5), positiveIsIncrease: Wp >= Wm };
  };

  /* ---------- Kruskal-Wallis + Dunn (Bonferroni) ---------- */
  SC.kruskal = function (groups, names) {
    groups = groups.filter(function (g) { return g.length > 0; });
    need(groups.length >= 2, 'Kam az kam 2 groups chahiye.');
    var all = [].concat.apply([], groups), N = all.length, k = groups.length, rk = rankAll(all), pos = 0, Rs = [];
    groups.forEach(function (g) { Rs.push(sum(rk.ranks.slice(pos, pos + g.length))); pos += g.length; });
    var Hraw = 12 / (N * (N + 1)) * sum(Rs.map(function (R, i) { return R * R / groups[i].length; })) - 3 * (N + 1);
    var C = 1 - rk.tieTerm / (N * N * N - N), H = Hraw / C, df = k - 1, p = 1 - jStat.chisquare.cdf(H, df);
    var pairs = [], m = k * (k - 1) / 2, base = N * (N + 1) / 12 - rk.tieTerm / (12 * (N - 1));
    for (var i = 0; i < k; i++) for (var j = i + 1; j < k; j++) {
      var mi = Rs[i] / groups[i].length, mj = Rs[j] / groups[j].length, se = Math.sqrt(base * (1 / groups[i].length + 1 / groups[j].length)), z = (mi - mj) / se, pr = normP2(z);
      pairs.push({ a: names ? names[i] : 'G' + (i + 1), b: names ? names[j] : 'G' + (j + 1), diff: mi - mj, z: z, p: pr, pAdj: Math.min(1, pr * m), reject: Math.min(1, pr * m) < 0.05 });
    }
    return { k: k, N: N, H: H, df: df, p: p, eps2: H / (N - 1), groups: groups.map(function (g, i) { var s = g.slice().sort(function (a, b) { return a - b; }); return { n: g.length, meanRank: Rs[i] / g.length, median: quantile7(s, 0.5) }; }), pairs: pairs };
  };

  /* ---------- Spearman ---------- */
  SC.spearman = function (x, y) {
    need(x.length === y.length, 'X aur Y mein barabar values honi chahiye.');
    need(x.length >= 4, 'Kam az kam 4 pairs chahiye.');
    var n = x.length, rx = rankAll(x).ranks, ry = rankAll(y).ranks, rho = corr(rx, ry), df = n - 2, t = rho * Math.sqrt(df / (1 - rho * rho)), p = rho * rho >= 1 ? 0 : p2t(t, df);
    var z = 0.5 * Math.log((1 + rho) / (1 - rho)), se = Math.sqrt((1 + rho * rho / 2) / (n - 3)), zc = zinv(0.975); // Bonett-Wright SE
    return { n: n, rho: rho, t: t, df: df, p: p, ciLow: Math.tanh(z - zc * se), ciHigh: Math.tanh(z + zc * se) };
  };

  /* ---------- Linear regression (OLS) ---------- */
  function invert(A) {
    var n = A.length, M = A.map(function (r, i) { return r.concat(A.map(function (_, j) { return i === j ? 1 : 0; })); });
    for (var c = 0; c < n; c++) {
      var piv = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (Math.abs(M[piv][c]) < 1e-12) throw new Error('Predictors perfectly correlated hain (multicollinearity) — kisi aik predictor ko hata dein.');
      var tmp = M[c]; M[c] = M[piv]; M[piv] = tmp; var d = M[c][c];
      for (var j = 0; j < 2 * n; j++) M[c][j] /= d;
      for (r = 0; r < n; r++) if (r !== c) { var fct = M[r][c]; if (fct) for (j = 0; j < 2 * n; j++) M[r][j] -= fct * M[c][j]; }
    }
    return M.map(function (r) { return r.slice(n); });
  }
  SC.regression = function (y, X, names) { // X: array of predictor columns
    var n = y.length, k = X.length; need(k >= 1, 'Kam az kam 1 predictor chahiye.'); need(n > k + 1, 'Observations predictors se zyada honi chahiye (n > k + 1).');
    var D = y.map(function (_, i) { return [1].concat(X.map(function (c) { return c[i]; })); }), p = k + 1, XtX = [], Xty = [];
    for (var a = 0; a < p; a++) { XtX.push([]); var s2 = 0; for (var i = 0; i < n; i++) s2 += D[i][a] * y[i]; Xty.push(s2); for (var b = 0; b < p; b++) { var s = 0; for (i = 0; i < n; i++) s += D[i][a] * D[i][b]; XtX[a].push(s); } }
    var inv = invert(XtX), B = inv.map(function (r) { return sum(r.map(function (v, j) { return v * Xty[j]; })); });
    var yhat = D.map(function (r) { return sum(r.map(function (v, j) { return v * B[j]; })); }), my = mean(y);
    var sse = sum(y.map(function (v, i) { return (v - yhat[i]) * (v - yhat[i]); })), sst = sum(y.map(function (v) { return (v - my) * (v - my); })), ssr = sst - sse;
    var dfr = k, dfe = n - k - 1, mse = sse / dfe, F = (ssr / dfr) / mse, pF = 1 - jStat.centralF.cdf(F, dfr, dfe), R2 = ssr / sst, tc = tinv(0.975, dfe), sy = sd(y);
    var coefs = B.map(function (bv, j) { var se = Math.sqrt(mse * inv[j][j]), t = bv / se; return { name: j === 0 ? '(Constant)' : names[j - 1], b: bv, se: se, beta: j === 0 ? NaN : bv * sd(X[j - 1]) / sy, t: t, p: p2t(t, dfe), ciLow: bv - tc * se, ciHigh: bv + tc * se }; });
    // VIF
    coefs.forEach(function (c, j) { if (j === 0) return; if (k === 1) { c.vif = 1; return; } var others = X.filter(function (_, m) { return m !== j - 1; }); var sub = SC.regression._r2(X[j - 1], others); c.vif = 1 / (1 - sub); });
    return { n: n, k: k, R: Math.sqrt(R2), R2: R2, adjR2: 1 - (1 - R2) * (n - 1) / dfe, seEst: Math.sqrt(mse), ssr: ssr, sse: sse, sst: sst, dfr: dfr, dfe: dfe, msr: ssr / dfr, mse: mse, F: F, pF: pF, coefs: coefs };
  };
  SC.regression._r2 = function (y, X) { var r = SC.regression(y, X, X.map(function (_, i) { return 'x' + i; }).slice()); return r.R2; };

  /* ---------- Cohen's kappa ---------- */
  SC.kappa = function (r1, r2) {
    need(r1.length === r2.length && r1.length >= 2, 'Dono raters ke liye barabar ratings chahiyein.');
    var cats = []; r1.concat(r2).forEach(function (c) { if (cats.indexOf(c) < 0) cats.push(c); });
    cats.sort(function (a, b) { var na = Number(a), nb = Number(b); return (!isNaN(na) && !isNaN(nb)) ? na - nb : String(a).localeCompare(String(b)); });
    var q = cats.length, n = r1.length, T = cats.map(function () { return cats.map(function () { return 0; }); });
    r1.forEach(function (c, i) { T[cats.indexOf(c)][cats.indexOf(r2[i])]++; });
    var P = T.map(function (r) { return r.map(function (v) { return v / n; }); }), row = P.map(sum), col = cats.map(function (_, j) { return sum(P.map(function (r) { return r[j]; })); });
    var po = 0, pe = 0; for (var i = 0; i < q; i++) { po += P[i][i]; pe += row[i] * col[i]; }
    need(pe < 1, 'Sab ratings aik hi category mein hain; kappa calculate nahi ho sakta.');
    var kap = (po - pe) / (1 - pe), ta = 0, tb = 0;
    for (i = 0; i < q; i++) { ta += P[i][i] * Math.pow(1 - (row[i] + col[i]) * (1 - kap), 2); for (var j = 0; j < q; j++) if (i !== j) tb += P[i][j] * Math.pow(col[i] + row[j], 2); }
    tb *= Math.pow(1 - kap, 2); var tcc = Math.pow(kap - pe * (1 - kap), 2), se = Math.sqrt((ta + tb - tcc) / Math.pow(1 - pe, 2) / n);
    var s3 = 0; for (i = 0; i < q; i++) s3 += row[i] * col[i] * (row[i] + col[i]);
    var se0 = Math.sqrt((pe + pe * pe - s3) / Math.pow(1 - pe, 2) / n), z = kap / se0, p = normP2(z), zc = zinv(0.975);
    var ak = kap, label = ak < 0 ? 'poor (less than chance)' : ak <= 0.20 ? 'slight' : ak <= 0.40 ? 'fair' : ak <= 0.60 ? 'moderate' : ak <= 0.80 ? 'substantial' : 'almost perfect';
    return { n: n, cats: cats, table: T, po: po, pe: pe, kappa: kap, se: se, se0: se0, z: z, p: p, ciLow: kap - zc * se, ciHigh: kap + zc * se, label: label };
  };

  /* ---------- 6. Pearson ---------- */
  SC.pearson = function (x, y) {
    need(x.length === y.length, 'X aur Y mein barabar values honi chahiye.');
    need(x.length >= 4, 'Kam az kam 4 pairs chahiye.');
    var n = x.length, r = corr(x, y), df = n - 2, t = r * Math.sqrt(df / (1 - r * r)), p = p2t(t, df);
    var z = 0.5 * Math.log((1 + r) / (1 - r)), se = 1 / Math.sqrt(n - 3), zc = zinv(0.975);
    var b = r * sd(y) / sd(x), a = mean(y) - b * mean(x);
    return { n: n, r: r, r2: r * r, t: t, df: df, p: p, ciLow: Math.tanh(z - zc * se), ciHigh: Math.tanh(z + zc * se), mx: mean(x), my: mean(y), sx: sd(x), sy: sd(y), slope: b, intercept: a };
  };

  /* ---------- 7. Chi-square (independence) ---------- */
  SC.chiSquare = function (table) {
    var R = table.length, C = table[0] ? table[0].length : 0;
    need(R >= 2 && C >= 2, 'Kam az kam 2x2 table chahiye.');
    var rowT = table.map(sum), colT = [], N = sum(rowT);
    for (var j = 0; j < C; j++) colT.push(sum(table.map(function (r) { return r[j]; })));
    var chi = 0, exp = [], minE = Infinity, low = 0;
    for (var i = 0; i < R; i++) { exp.push([]); for (j = 0; j < C; j++) { var e = rowT[i] * colT[j] / N; exp[i].push(e); if (e < minE) minE = e; if (e < 5) low++; chi += (table[i][j] - e) * (table[i][j] - e) / e; } }
    var df = (R - 1) * (C - 1), p = 1 - jStat.chisquare.cdf(chi, df), V = Math.sqrt(chi / (N * (Math.min(R, C) - 1)));
    return { R: R, C: C, N: N, chi2: chi, df: df, p: p, cramerV: V, expected: exp, rowT: rowT, colT: colT, minExpected: minE, lowCells: low, observed: table };
  };

  /* ---------- 8. Cohen's d (summary stats) ---------- */
  SC.cohensD = function (o) {
    var n1 = o.n1, n2 = o.n2; need(n1 >= 2 && n2 >= 2 && o.sd1 > 0 && o.sd2 > 0, 'n >= 2 aur SD > 0 hona chahiye.');
    var sp = Math.sqrt(((n1 - 1) * o.sd1 * o.sd1 + (n2 - 1) * o.sd2 * o.sd2) / (n1 + n2 - 2));
    var d = (o.m1 - o.m2) / sp, J = 1 - 3 / (4 * (n1 + n2) - 9), g = d * J;
    var se = Math.sqrt((n1 + n2) / (n1 * n2) + d * d / (2 * (n1 + n2))), zc = zinv(0.975);
    var ad = Math.abs(d), label = ad < 0.2 ? 'negligible' : ad < 0.5 ? 'small' : ad < 0.8 ? 'medium' : 'large';
    var t = (o.m1 - o.m2) / (sp * Math.sqrt(1 / n1 + 1 / n2)), df = n1 + n2 - 2;
    return { sp: sp, d: d, g: g, J: J, se: se, ciLow: d - zc * se, ciHigh: d + zc * se, label: label, r: d / Math.sqrt(d * d + (n1 + n2) * (n1 + n2) / (n1 * n2)), t: t, df: df, p: p2t(t, df), glass: (o.m1 - o.m2) / o.sd2 };
  };

  /* ---------- 9. Power analysis (independent t, two groups equal n) ---------- */
  // Noncentral t CDF by integrating over chi distribution (Gauss-Legendre on transformed scale).
  function nctCdf(t, df, delta) {
    // P(T<=t) = E_V[ Phi(t*sqrt(V/df) - delta) ], V ~ chi2(df)
    var lo = Math.max(0, jStat.chisquare.inv(1e-10, df)), hi = jStat.chisquare.inv(1 - 1e-12, df), m = 400, h = (hi - lo) / m, s = 0;
    for (var i = 0; i <= m; i++) { var v = lo + i * h, w = (i === 0 || i === m) ? 1 : (i % 2 ? 4 : 2); s += w * jStat.normal.cdf(t * Math.sqrt(v / df) - delta, 0, 1) * jStat.chisquare.pdf(v, df); }
    return s * h / 3;
  }
  SC.nctCdf = nctCdf;
  SC.powerT = function (d, n, alpha, tails) {
    var df = 2 * n - 2, delta = d * Math.sqrt(n / 2);
    if (tails === 1) { var tc1 = tinv(1 - alpha, df); return 1 - nctCdf(tc1, df, delta); }
    var tc = tinv(1 - alpha / 2, df); return 1 - nctCdf(tc, df, delta) + nctCdf(-tc, df, delta);
  };
  SC.powerAnalysis = function (o) {
    var d = Math.abs(o.d), alpha = o.alpha || 0.05, power = o.power || 0.8, tails = o.tails || 2;
    need(d > 0 && alpha > 0 && alpha < 1 && power > 0 && power < 1, 'Effect size > 0, alpha aur power 0–1 ke darmiyan.');
    var n = 2, pw = 0; while (n < 100000) { pw = SC.powerT(d, n, alpha, tails); if (pw >= power) break; n++; }
    var za = zinv(1 - alpha / tails), zb = zinv(power), nApprox = 2 * Math.pow((za + zb) / d, 2);
    var curve = []; [0.2, 0.3, 0.5, 0.8, 1.0].forEach(function (dd) { var nn = 2; while (nn < 100000 && SC.powerT(dd, nn, alpha, tails) < power) nn++; curve.push({ d: dd, n: nn }); });
    return { d: d, alpha: alpha, power: power, tails: tails, nPerGroup: n, total: 2 * n, achieved: pw, nApprox: nApprox, za: za, zb: zb, curve: curve };
  };

  /* ---------- 10. Descriptive ---------- */
  SC.descriptive = function (x) {
    need(x.length >= 3, 'Kam az kam 3 values chahiye.');
    var n = x.length, m = mean(x), s = sd(x), sorted = x.slice().sort(function (a, b) { return a - b; });
    var m2 = 0, m3 = 0, m4 = 0; x.forEach(function (v) { var d = v - m; m2 += d * d; m3 += d * d * d; m4 += d * d * d * d; });
    m2 /= n; m3 /= n; m4 /= n;
    var g1 = m3 / Math.pow(m2, 1.5), G1 = g1 * Math.sqrt(n * (n - 1)) / (n - 2);
    var g2 = m4 / (m2 * m2) - 3, G2 = n > 3 ? ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * g2 + 6) : NaN;
    var seSkew = Math.sqrt(6 * n * (n - 1) / ((n - 2) * (n + 1) * (n + 3))), seKurt = n > 3 ? 2 * seSkew * Math.sqrt((n * n - 1) / ((n - 3) * (n + 5))) : NaN;
    var freq = {}, modeVal = null, best = 0; x.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; if (freq[v] > best) { best = freq[v]; modeVal = v; } });
    var se = s / Math.sqrt(n), tc = tinv(0.975, n - 1);
    return { n: n, mean: m, median: quantile7(sorted, 0.5), mode: best > 1 ? modeVal : null, sd: s, variance: s * s, se: se, min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0], q1: quantile7(sorted, 0.25), q3: quantile7(sorted, 0.75), iqr: quantile7(sorted, 0.75) - quantile7(sorted, 0.25), skew: G1, seSkew: seSkew, kurt: G2, seKurt: seKurt, ciLow: m - tc * se, ciHigh: m + tc * se, sum: sum(x), sorted: sorted };
  };

  return SC;
});
