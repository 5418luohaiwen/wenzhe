/* 交互咽喉图。所有坐标均为教学示意，纵切图面向右。
 * t 是本轮归一化时间，播放节奏刻意放慢，不能换算成生理时长或声带振动频率。
 * 动画中只有一个时钟，三个视图使用同一帧的运动参数。
 */
(() => {
  'use strict';

  const root = document.getElementById('ep41');
  const one = (q, el = root) => el.querySelector(q),
    all = (q, el = root) => [...el.querySelectorAll(q)];
  const id = k => one('#' + k);
  const ns = 'http://www.w3.org/2000/svg';
  const attr = (el, params) => {
    for (const [k, v] of Object.entries(params)) el.setAttribute(k, String(v));
    return el;
  };
  const add = (node, tag, params = {}) => {
    const e = document.createElementNS(ns, tag);
    node.append(e);
    return attr(e, params);
  };
  const path = (el, d) => attr(typeof el === 'string' ? id(el) : el, {
    d
  });
  const move = (node, x, y, scale = 1) => attr(node, {
    transform: 'translate(' + x + ' ' + y + ') scale(' + scale + ')'
  });
  const show = (el, yes) => el.style.display = yes ? '' : 'none';
  const write = (el, s) => {
    if (el.textContent !== s) el.textContent = s;
  };
  // 中文在上，英文另起一行。动画逐帧调用，内容没变就不重写。
  const bi = (el, zh, en, tag = 'span') => {
    if (el.dataset.zh === zh && el.dataset.en === en) return;
    el.dataset.zh = zh;
    el.dataset.en = en;
    el.textContent = zh;
    const line = document.createElement(tag);
    if (tag === 'span') line.className = 'en-line';
    line.lang = 'en';
    line.textContent = en;
    el.append(line);
  };
  // 图上英文标注，竖线处可换行，行尾连字符只在换行时保留。
  const whole = s => s.replace('-|', '').replace('|', ' ');
  const lines = (el, parts, x, y, step) => {
    const sig = parts.join('|') + x + ',' + y;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;
    el.replaceChildren();
    parts.forEach((s, i) => add(el, 'tspan', {
      x,
      y: y + i * step
    }).textContent = s);
  };
  const mix = (a, b, t) => a + (b - a) * t,
    clamp = t => Math.max(0, Math.min(t, 1));
  const ease = (t, a, b) => {
    let u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  const pulse = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
  const sq = x => x * x;
  const gauss = (x, m, s) => Math.exp(-.5 * sq((x - m) / s));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finder = one('.ep-find'),
    clock = id('clock'),
    play = id('play');
  let mode = 'drink',
    t = .545,
    nasal = true,
    inhale = false,
    playing = false,
    hasPlayed = false,
    frame = 0;

  // 静态椎体、动态咽缩肌纤维、舌内纹理与气管软骨。
  for (let i = 0; i < 7; i++) {
    const seg = add(id('spine'), 'g', {
      transform: 'translate(' + (104 + i * 1.1) + ' ' + (92 + i * 73) + ') rotate(' + (-6 + 1.45 * i) + ' 22 30)'
    });
    const shape = i === 0 ? 'M0 7 Q18 -4 40 4 L46 23Q45 36 34 33L27 27L20 60L3 60Z' : 'M2 6 Q17 3 38 1 Q45 -1 46 9L47 50 Q46 61 40 62Q16 60 1 65Z';
    add(seg, 'path', {
      d: shape,
      stroke: '#af7448',
      'stroke-width': 1.35,
      fill: 'url(#ivory)'
    });
    add(seg, 'path', {
      d: shape,
      transform: 'translate(4 6) scale(.8 .8)',
      fill: 'url(#marrow)'
    });
    if (i > 0) add(seg, 'path', {
      d: 'M1 -7 Q24 -12 44 -10L41 1L2 6Z',
      fill: 'url(#cart)',
      stroke: '#815c47'
    });
  }
  const constrict = Array.from({
    length: 23
  }, () => add(id('constrictors'), 'path'));
  const trRings = Array.from({
    length: 7
  }, () => add(id('tracheal-rings'), 'path'));
  for (let j = 0; j < 18; j++) {
    add(id('tongueFibers'), 'path', {
      d: 'M' + (233 + 1.3 * j) + ' ' + (219 + 5 * j) + ' Q' + (273 + j * 4) + ' ' + (165 + j * 6) + ' ' + (379 + j * 1.5) + ' ' + (195 + 4.6 * j),
      fill: 'none',
      stroke: j % 3 ? '#ffcfb3' : '#87372d',
      'stroke-width': j % 3 ? 1.4 : 1,
      opacity: j % 3 ? .36 : .28
    });
    add(id('tongueFibers'), 'path', {
      d: 'M' + (280 + j * 4) + ' 314 Q' + (273 + j * 4) + ' 218 ' + (248 + j * 8) + ' 156',
      fill: 'none',
      stroke: '#943e35',
      'stroke-width': .8,
      opacity: .2
    });
  }
  const jets = Array.from({
    length: 12
  }, () => add(id('airjets'), 'path', {
    d: 'M-10 -5L0 0 -10 5'
  }));
  // 头端和尾端沿水团中心线前行。含水、推送、绕过喉口、进入食管依次发生。
  const waterPath = add(one('.sideview defs'), 'path');
  waterPath.setAttribute('d', 'M361 181 C323 174 254 172 222 194 Q190 211 190 270 C190 303 199 351 199 405 Q198 445 201 490 L205 616');
  const total = waterPath.getTotalLength();
  const point = u => waterPath.getPointAtLength(total * clamp(u));
  function envelope(t) {
    const knots = [[0, .162], [.12, .17], [.27, .29], [.405, .458], [.55, .65], [.69, .827], [.83, 1.045], [.95, 1.23], [1, 1.28]];
    for (let j = 1; j < knots.length; j++) {
      const [a, u] = knots[j - 1],
        [b, v] = knots[j];
      if (t <= b) return mix(u, v, clamp((t - a) / (b - a)));
    }
    return 1.28;
  }
  function frameState() {
    const drink = mode === 'drink',
      voice = mode === 'voice',
      air = mode === 'air';
    const nose = air && nasal,
      openMouth = voice || air && !nasal;
    const lift = drink ? pulse(t, .207, .41, .685, .91) : 0;
    const close = drink ? pulse(t, .161, .338, .733, .88) : 0;
    const tip = drink ? pulse(t, .26, .434, .664, .835) : 0;
    const velum = drink ? pulse(t, .125, .34, .699, .889) : nose ? 0 : 1;
    const oes = drink ? pulse(t, .382, .55, .729, .813) : 0;
    const flow = voice ? .5 - .5 * Math.cos(t * 16 * Math.PI + .8) : 0;
    const gap = voice ? .31 * clamp((flow - .2) / .8) : drink ? .8 * (1 - close) : (inhale ? .82 : .65) + (inhale ? .17 : .15) * Math.sin(Math.PI * t);
    const head = envelope(t),
      tail = head - mix(.144, .188, ease(t, .13, .45));
    return {
      drink,
      voice,
      air,
      nose,
      openMouth,
      lift,
      close,
      tip,
      velum,
      oes,
      gap,
      head,
      tail,
      front: point(head).y,
      back: point(tail).y,
      dx: 17 * lift,
      dy: -36 * lift
    };
  }
  function water(p) {
    const on = p.drink && p.tail < 1;
    show(id('liquid'), on);
    show(id('glimmer'), on);
    if (on) {
      const a = [],
        b = [],
        r = [];
      for (let i = 0; i <= 50; i++) {
        const f = i / 50,
          u = mix(p.tail, p.head, f);
        if (u > 1 || u < 0) continue;
        const q = point(u),
          q0 = point(u - .001),
          q1 = point(u + .001);
        if (q.y > 600) continue;
        const theta = Math.atan2(q1.y - q0.y, q1.x - q0.x);
        const radius = Math.pow(Math.max(0, Math.sin(f * Math.PI)), .48) * (8.8 + 2.2 * ease(q.y, 205, 270) - 1.5 * ease(q.y, 359, 438));
        const nx = -Math.sin(theta) * radius,
          ny = Math.cos(theta) * radius;
        a.push([q.x + nx, q.y + ny]);
        b.unshift([q.x - nx, q.y - ny]);
        if (i > 4 && i < 45) r.push([q.x + nx * .42, q.y + ny * .42]);
      }
      path('liquid', a.length > 1 ? 'M' + a.concat(b).join('L') + 'Z' : 'M0 0');
      path('glimmer', r.length > 1 ? 'M' + r.join('L') : 'M0 0');
    }
    // 局部俯视图强调横向分流，侧视图本身不能分辨左右。
    const lateral = p.drink && t > .315 && t < .739;
    const span = id('left-channel').getTotalLength();
    for (const el of [id('lateral-flow'), id('lateral-glow')]) {
      show(el, lateral);
      if (lateral) {
        const end = clamp((t - .315) / .275),
          start = clamp((t - .465) / .274);
        attr(el, {
          'stroke-dasharray': Math.max(0, (end - start) * span) + ' ' + span * 2,
          'stroke-dashoffset': -start * span,
          opacity: pulse(t, .315, .366, .666, .739)
        });
      }
    }
  }
  // 推动水团的咽壁收缩自上而下传播。会厌倒伏时咽腔中段显出的水是侧方投影。
  function minWall(y, p) {
    const push = p.drink ? pulse(t, .24, .42, .669, .82) * gauss(y, p.back - 45, 29) : 0;
    return 169 + 5 * ease(y, 230, 351) + Math.min(14, Math.max(0, y - 332) * .25) + push * 18;
  }
  function pharynx(p) {
    const wall = [];
    for (let y = 115; y <= 389; y += 5) wall.push([minWall(y, p), y]);
    path('posterior', 'M249 75 C202 75 170 79 169 115 L' + wall.join('L') + ' L213 430L232 374 L286 331L286 280 L310 224 L344 128 L278 86Z');
    path('wallFibers', 'M170 95 Q162 108 163 124 L' + wall.map(([x, y]) => [x - 5, y]).join('L'));
    constrict.forEach((el, i) => {
      const y = 138 + 11 * i;
      path(el, 'M156 ' + y + 'Q161 ' + (y + 7) + ' ' + (minWall(y, p) - 4) + ' ' + (y + 5));
    });
  }
  function mouth(p) {
    const v = p.velum,
      down = p.openMouth ? 1 : 0,
      pal = (a, b) => mix(a, b, v);
    move(id('lower-jaw'), -2 * down, down * 19);
    path('lip-gap', down ? 'M396 203Q415 206 424 201L449 193L447 222L420 225L393 221L379 225L368 232L370 201Z' : 'M0 0');
    // 软腭接触咽后壁，隔开鼻咽。舌面从前向后贴向硬腭。
    path('palate', 'M278 148 C' + pal(245, 234) + ' ' + pal(153, 156) + ' ' + pal(246, 201) + ' ' + pal(193, 119) + ' ' + pal(232, 170) + ' ' + pal(207, 123) + ' Q' + pal(221, 160) + ' ' + pal(221, 132) + ' ' + pal(234, 171) + ' ' + pal(225, 141) + ' C' + pal(255, 214) + ' ' + pal(220, 143) + ' ' + pal(253, 234) + ' ' + pal(170, 168) + ' 278 167Z');
    path('palate-detail', 'M270 156 Q' + pal(242, 215) + ' ' + pal(169, 130) + ' ' + pal(235, 178) + ' ' + pal(214, 131));
    const front = p.drink ? pulse(t, .094, .257, .599, .83) : 0;
    const mid = p.drink ? pulse(t, .18, .379, .643, .864) : 0;
    const back = p.drink ? pulse(t, .255, .452, .620, .802) : 0;
    const base = p.drink ? pulse(t, .328, .516, .593, .755) : 0;
    const x = 225 - 18 * base,
      y = 222 - 33 * back + 20 * down;
    const upper = 'M376 ' + (199 - 21 * front + 31 * down) + ' C358 ' + (189 - 28 * front + 30 * down) + ' 310 ' + (186 - 25 * mid + 37 * down) + ' 286 ' + (191 - 26 * mid + 35 * down) + ' Q' + (241 - 8 * back) + ' ' + (196 - 42 * back + 24 * down) + ' ' + x + ' ' + y;
    path('tongueShape', upper + ' C' + (213 - 5 * base) + ' ' + (245 - 19 * base) + ' ' + (239 - 7 * base) + ' ' + (266 - 13 * p.lift) + ' ' + (250 + 3 * p.lift) + ' ' + (291 - 26 * p.lift) + ' Q' + (265 + 10 * p.lift) + ' ' + (333 - 32 * p.lift) + ' ' + (300 + 10 * p.lift) + ' ' + (309 - 29 * p.lift) + ' Q345 287 366 ' + (248 + 19 * down) + ' C368 ' + (223 + 22 * down) + ' 383 ' + (218 + 27 * down) + ' 376 ' + (199 - 21 * front + 31 * down) + 'Z');
    path('tongue-glow', upper);
    return [pal(248, 221), pal(187, 143)];
  }
  function tubes(p) {
    const {
      dx,
      dy,
      oes,
      front,
      back,
      drink
    } = p;
    // 食管上口随喉上提，静止时近于闭合。水过后扩张区域向胸部移动。
    const gate = 438 + dy * .76,
      ys = gate - 53;
    const a = [],
      b = [],
      m = [],
      n = [];
    for (let i = 0; i <= 63; i++) {
      const y = mix(ys, 600, i / 63),
        q = clamp((y - 405) / 200),
        x = 199 + 6 * q * q;
      const passing = drink ? ease(y, back - 21, back + 7) * (1 - ease(y, front - 12, front + 13)) * pulse(t, .411, .56, .8, .919) : 0;
      const aperture = 1.3 + Math.max(13 * oes * gauss(y, gate, 29), 12.7 * passing, 13 * (1 - ease(y, ys, gate - 3)));
      const width = Math.max(18 + 3 * oes, aperture + 7);
      a.push([x - aperture, y]);
      b.unshift([x + aperture, y]);
      m.push([x - width, y]);
      n.unshift([x + width, y]);
    }
    const tubeWall = 'M' + m.concat(n).join('L') + 'Z';
    path('eso-muscle', tubeWall);
    path('wall-texture', tubeWall);
    path('esophagus', 'M' + a.concat(b).join('L') + 'Z');
    path('esoph-edge', 'M' + a.join('L') + ' M' + b.join('L'));
    path('sphincter', 'M175 ' + (gate - 24) + ' Q' + (194 - 10 * oes) + ' ' + (gate - 14) + ' ' + (195 - 12 * oes) + ' ' + gate + ' Q' + (196 - 12 * oes) + ' ' + (gate + 14) + ' 177 ' + (gate + 25) + ' Q171 ' + gate + ' 175 ' + (gate - 24) + 'Z');
    const xa = 236 + dx,
      xb = 278 + dx,
      y0 = 448 + dy;
    path('trachea', 'M' + xa + ' ' + y0 + ' Q235 522 242 600 H288 Q277 524 ' + xb + ' ' + y0 + 'Z');
    trRings.forEach((ring, i) => {
      const f = (i + .53) / 7,
        x = mix(xb, 287, f) - 2 * Math.sin(f * Math.PI),
        y = mix(y0 + 5, 599, f);
      path(ring, 'M' + (x - 3) + ' ' + y + 'q9 -3 15 -1q4 6 0 12q-7 3 -15 0Z');
    });
    return gate;
  }
  function larynx(p) {
    const {
      dx,
      dy,
      tip,
      close,
      gap
    } = p;
    move(id('voice-box'), dx, dy);
    attr(id('arytenoid'), {
      transform: 'rotate(' + close * 27 + ' 232 390)'
    });
    path('true-fold', 'M242 ' + (387 - 1.9 * gap) + ' Q264 ' + (381 + 4 * gap) + ' 282 391 Q284 396 272 397 L239 394Z');
    // 以会厌柄为基点，沿弯曲的软骨中心线生成厚度，游离缘向后下方翻转。
    const ang = mix(-2.115, -3.42, tip);
    const ridge = [],
      a = [],
      b = [];
    for (let j = 0; j <= 36; j++) {
      const q = j / 36;
      const bend = .121 * Math.sin(q * Math.PI * 1.6) * (1 - .6 * tip);
      const theta = ang + bend;
      const len = (98 - 19 * tip) * q;
      const x = 280 + len * Math.cos(theta),
        y = 349 + len * Math.sin(theta);
      const radius = 3.8 * (1 - q) + 7.9 * Math.pow(Math.sin(Math.PI * q), .55) * (.35 + q);
      const offX = radius * Math.sin(theta),
        offY = -radius * Math.cos(theta);
      a.push([x + offX, y + offY]);
      b.unshift([x - offX, y - offY]);
      ridge.push([x, y]);
    }
    path('epiglottis', 'M' + a.concat(b).join('L') + 'Z');
    path('epiridge', 'M' + ridge.slice(3, 34).join('L'));
    return [ridge[23][0] + dx, ridge[23][1] + dy];
  }
  // 两幅局部图分别展示喉入口和更深的真声带平面。
  function detail(p) {
    const g = p.gap,
      f = p.tip;
    const y = 87 + 67 * f,
      w = 41 + 13 * f;
    path('top-leaf', 'M135 36 C170 18 201 41 ' + (135 + w) + ' ' + (y - 17) + ' Q162 ' + (y + 13) + ' 135 ' + y + ' Q108 ' + (y + 13) + ' ' + (135 - w) + ' ' + (y - 17) + ' C69 41 100 18 135 36Z');
    path('top-ridge', 'M135 44Q128 ' + (y - 24) + ' 135 ' + (y - 8));
    attr(id('food-entry'), {
      ry: 1.7 + p.oes * 8
    });
    const a = 135 - 24 * g,
      b = 135 + 24 * g;
    path('inlet-fold', 'M135 73 L' + a + ' 135 Q' + (a - 12) + ' 130 106 112L120 74Z M135 73L' + b + ' 135 Q' + (b + 12) + ' 130 164 112L150 74Z');
    const dx = 43 * g,
      x = dx * 1.04;
    const shape = 'M0 -63 Q' + x * .38 + ' -30 ' + dx + ' 49';
    path('hole', shape + ' Q0 ' + (49 + g * 7) + ' ' + -dx + ' 49Q' + -x * .38 + ' -30 0 -63Z');
    path(one('.fold-border'), shape);
    path(one('.fold-tissue'), shape + ' Q' + (dx + 16) + ' 58 ' + (dx + 17) + ' 37Q' + (x * .48 + 23) + ' -32 3 -63Z');
    path(one('.fold-surround'), 'M0 -68 Q43 -75 72 -12 Q94 36 ' + (dx + 10) + ' 56 Q' + (23 + x * .42) + ' -32 0 -68');
    move(one('.joint'), dx, 0);
    bi(id('cord-caption'), ...(p.voice ? ['声带靠拢，气流使它们振动', 'Folds together; airflow makes them vibrate'] : p.air ? inhale ? ['声带分开，声门变宽', 'Folds apart; the glottis widens'] : ['声带分开，空气可以通过', 'Folds apart; air can pass'] : g < .04 ? ['两条声带靠拢，声门关闭', 'Folds together; the glottis is closed'] : g > .65 ? ['声门开放', 'The glottis is open'] : ['声门正在开合', 'The glottis is opening or closing']));
    bi(id('inlet-caption'), ...(p.drink ? f > .76 ? ['会厌翻下，水可沿两侧梨状隐窝通过', 'Epiglottis folded down; water can pass through the piriform recesses'] : f > .1 ? ['会厌正在翻转', 'The epiglottis is tilting'] : ['绿色为会厌，两侧为梨状隐窝', 'Green: epiglottis; on each side: piriform recess'] : ['会厌立起，喉口开放', 'Epiglottis upright; the laryngeal inlet is open']));
  }
  function breath(p) {
    show(id('airpath'), !p.drink);
    show(id('airjets'), !p.drink);
    show(id('sound'), p.voice);
    if (p.drink) return;
    const route = 'M265 595 Q257 488 257 422Q257 375 249 357 C228 321 194 295 197 241 ';
    const d = route + (p.nose ? 'C191 182 185 143 227 139 Q303 132 365 130 Q395 125 414 151 Q420 163 441 170' : 'C203 194 224 186 264 197 Q330 210 438 211');
    const airway = id('airpath');
    if (airway.getAttribute('d') !== d) path(airway, d);
    const len = airway.getTotalLength(),
      dir = p.air && inhale ? -1 : 1;
    jets.forEach((el, j) => {
      let u = (j / jets.length + t * 1.75) % 1;
      if (dir === -1) u = 1 - u;
      const q = airway.getPointAtLength(len * u),
        a = airway.getPointAtLength(len * clamp(u - .004)),
        b = airway.getPointAtLength(len * clamp(u + .004));
      const angle = Math.atan2(dir * (b.y - a.y), dir * (b.x - a.x)) * 180 / Math.PI;
      const alpha = p.voice && u > .28 && u < .45 ? .26 + 2.4 * p.gap : 1;
      attr(el, {
        transform: 'translate(' + q.x + ' ' + q.y + ') rotate(' + angle + ')',
        opacity: alpha
      });
    });
    all('#sound path').forEach((el, j) => attr(el, {
      opacity: .15 + .8 * (.5 + .5 * Math.sin(t * 16 * Math.PI - 1.6 * j))
    }));
  }
  // 标线随运动更新。定位菜单可点出未在主图常驻标注的结构。
  const captions = {
    nose: '鼻腔',
    mouth: '口腔',
    soft: '软腭',
    tongue: '舌',
    np: '鼻咽',
    op: '口咽',
    lp: '喉咽',
    constrict: '咽下缩肌',
    oe: '食管',
    ep: '会厌',
    inlet: '喉口',
    la: '喉',
    vc: '声带',
    glottis: '声门裂',
    tr: '气管',
    hyoid: '舌骨',
    thyroid: '甲状软骨',
    cricoid: '环状软骨',
    ary: '杓状软骨',
    ues: '食管上括约肌',
    hard: '硬腭'
  };
  const labelData = [['np', 'Naso-|pharynx', 78, false], ['soft', 'Soft|palate', 144, false], ['op', 'Oro-|pharynx', 208, false], ['lp', 'Laryngo-|pharynx', 280, false], ['ues', 'UES', 448, false], ['oe', 'Esophagus', 549, false], ['nose', 'Nasal|cavity', 72, true], ['hard', 'Hard|palate', 132, true], ['mouth', 'Oral|cavity', 197, true], ['tongue', 'Tongue', 257, true], ['ep', 'Epiglottis', 307, true], ['hyoid', 'Hyoid bone', 356, true], ['vc', 'Vocal folds', 405, true], ['la', 'Larynx', 454, true], ['tr', 'Trachea', 532, true]];
  function createLabel(parent, key, en, right) {
    const g = add(parent, 'g', {
      'data-point': key,
      role: 'group',
      'aria-label': captions[key] + ' ' + whole(en)
    });
    const line = add(g, 'path', {
      fill: 'none',
      stroke: key === 'ep' ? '#0f715d' : '#845f4c',
      'stroke-width': key === 'ep' ? 1.65 : 1.05
    });
    const dot = add(g, 'circle', {
      r: 2.7,
      stroke: 'white',
      fill: key === 'ep' ? '#087e65' : '#73503c',
      'stroke-width': 1
    });
    const cn = add(g, 'text', {
      'text-anchor': right ? 'start' : 'end',
      class: 'name-zh'
    });
    cn.textContent = key === 'ues' ? '食管入口' : captions[key];
    const english = add(g, 'text', {
      'text-anchor': right ? 'start' : 'end',
      class: 'name-en'
    });
    g.addEventListener('click', () => {
      finder.value = finder.value === key ? '' : key;
      draw();
    });
    return {
      g,
      line,
      dot,
      cn,
      english
    };
  }
  const labels = labelData.map(([key, en, y, right]) => createLabel(id('leaders'), key, en, right));
  const side = one('.sideview');
  function annotate(p, vel, leaf, gate) {
    const {
      dx,
      dy
    } = p;
    const coords = {
      nose: [320, 129],
      mouth: [327, p.openMouth ? 203 : 177],
      hard: [342, 151],
      soft: vel,
      tongue: [302, 245],
      np: [188, 115],
      op: [190, 217],
      lp: [192, 310],
      constrict: [164, 347],
      oe: [203, 549],
      ep: leaf,
      inlet: [244 + dx, 333 + dy],
      la: [267 + dx, 411 + dy],
      vc: [260 + dx, 390 + dy],
      glottis: [260 + dx, 387 + dy],
      tr: [260, 546],
      hyoid: [301 + dx, 312 + dy],
      thyroid: [293 + dx, 363 + dy],
      cricoid: [226 + dx, 424 + dy],
      ary: [230 + dx + 10 * p.close, 368 + dy],
      ues: [199, gate]
    };
    const small = side.clientWidth < 488;
    attr(side, {
      viewBox: small ? '4 0 552 610' : '-18 0 623 610'
    });
    labelData.forEach(([key, en, y, right], i) => {
      const [px, py] = coords[key],
        {
          g,
          line,
          dot,
          cn,
          english
        } = labels[i];
      const x = right ? y > 333 ? small ? 390 : 397 : y < 161 ? small ? 476 : 482 : y < 237 ? small ? 480 : 493 : small ? 465 : 473 : small ? 94 : 90;
      const d = right ? 1 : -1;
      const end = x - 6 * d,
        elbow = end - 18 * d;
      path(line, 'M' + px + ' ' + py + ' L' + elbow + ' ' + y + ' H' + end);
      attr(dot, {
        cx: px,
        cy: py
      });
      const parts = small ? en.split('|') : [whole(en)];
      attr(cn, {
        x,
        y: y - (parts.length > 1 ? 10 : 3)
      });
      lines(english, parts, x, y + (small ? parts.length > 1 ? 8 : 15 : 13), 17);
      g.classList.toggle('chosen', key === finder.value);
    });
    const key = finder.value;
    show(id('target'), !!key);
    if (key) move(id('target'), ...coords[key], small ? 1.2 : 1);
    const specific = key === 'glottis' ? [' · 声带之间的缝隙见声带俯视图。', ' · See the gap between the folds in “Vocal folds from above”.'] : key === 'ues' ? [' · 吞咽时入口短暂开放。', ' · Opens briefly during a swallow.'] : ['', ''];
    if (key) {
      const [zh, en] = finder.selectedOptions[0].textContent.split(' · ');
      bi(id('locator-note'), '已定位 ' + zh + specific[0], 'Located: ' + en + specific[1]);
    } else {
      write(id('locator-note'), '');
      delete id('locator-note').dataset.zh;
    }
  }
  // 喉骨架沿中线对称补全，文字独立排版。
  const bones = one('.ep-bones');
  for (const k of ['sk-half', 'small-half']) {
    const half = one('.ep-' + k),
      copy = half.cloneNode(true);
    attr(copy, {
      transform: 'translate(392 0) scale(-1 1)'
    });
    half.after(copy);
  }
  function skeleton() {
    const layer = one('.ep-sk-labels'),
      compact = bones.clientWidth < 490;
    layer.replaceChildren();
    const pad = compact ? 75 : 112,
      ww = 392 + 2 * pad;
    attr(bones, {
      viewBox: '0 0 ' + ww + ' 458'
    });
    move(one('.ep-sk'), pad, 0);
    const L = [['会厌软骨', 'Epiglottic|cartilage', 154, 52], ['楔状软骨', 'Cuneiform|cartilage', 132, 158], ['小角软骨', 'Corniculate|cartilage', 143, 201], ['杓状软骨', 'Arytenoid|cartilage', 152, 242], ['环状软骨', 'Cricoid|cartilage', 164, 313]];
    const R = [['舌骨', 'Hyoid bone', 327, 83], ['喉口', 'Laryngeal|inlet', 208, 148], ['甲状软骨', 'Thyroid|cartilage', 305, 193], ['声带', 'Vocal folds', 218, 227], ['气管', 'Trachea', 266, 391]];
    [L, R].forEach((a, i) => a.forEach(([cn, en, px, py], j) => {
      const x = i ? ww - pad - 22 : pad + 24,
        y = (i ? [29, 105, 205, 293, 391] : [38, 125, 203, 280, 384])[j];
      const end = i ? x - 7 : x + 7,
        q = add(layer, 'g', {
          'text-anchor': i ? 'start' : 'end'
        });
      add(q, 'path', {
        d: 'M' + (px + pad) + ' ' + py + ' L' + (end + (i ? -9 : 9)) + ' ' + y + ' H' + end,
        stroke: '#907c6e',
        fill: 'none',
        'stroke-width': 1.2
      });
      add(q, 'circle', {
        cx: px + pad,
        cy: py,
        r: 2.8,
        fill: '#654c39',
        stroke: '#fff'
      });
      add(q, 'text', {
        x,
        y: y - 3,
        style: 'font-size:' + (compact ? 19 : 15) + 'px'
      }).textContent = cn;
      lines(add(q, 'text', {
        class: 'ep-en',
        style: 'font-size:' + (compact ? 16 : 12.4) + 'px'
      }), en.split('|'), x, y + (compact ? 15 : 13), compact ? 17 : 14);
    }));
  }
  const stageNames = ['含住一口水', '舌把水向后送', '保护气道', '水绕过喉口', '水进入食管', '呼吸恢复'];
  const events = ['水位于舌面与硬腭之间，喉口开放。', '舌面从前向后抬高，软腭也开始升起。', '软腭封住鼻咽，喉向前上方移动，声带靠拢，吞咽时呼吸短暂停顿。', '会厌向后下方翻转，水从受保护的喉口旁经过。', '食管入口短暂开放，水向下移动，经过的食管壁逐渐合拢。', '会厌回立，喉回落，声带分开。'];
  const stageNamesEn = ['Holding a sip of water', 'The tongue pushes water back', 'Protecting the airway', 'Water passes the laryngeal inlet', 'Water enters the esophagus', 'Breathing resumes'];
  const eventsEn = ['Water sits between the tongue and the hard palate. The laryngeal inlet is open.', 'The tongue rises from front to back, and the soft palate starts to lift.', 'The soft palate seals off the nasopharynx, the larynx moves up and forward, and the vocal folds close. Breathing pauses briefly.', 'The epiglottis tilts back and down, and water passes beside the protected laryngeal inlet.', 'The entrance to the esophagus opens briefly. Water moves down, and the wall closes behind it.', 'The epiglottis stands up again, the larynx drops back, and the vocal folds part.'];
  function stateText(p) {
    const phase = [.132, .31, .447, .628, .86, 1.1].findIndex(v => t < v);
    for (const [i, b] of all('[data-phase]').entries()) attr(b, {
      'aria-pressed': String(phase === i)
    });
    const word = p.drink ? stageNames[phase] : p.voice ? '发“啊”音' : (p.nose ? '经鼻' : '经口') + (inhale ? '吸气' : '呼气');
    const wordEn = p.drink ? stageNamesEn[phase] : p.voice ? 'Saying “ah”' : (inhale ? 'Inhaling' : 'Exhaling') + ' through the ' + (p.nose ? 'nose' : 'mouth');
    const msgEn = p.drink ? eventsEn[phase] : p.voice ? 'Air from the lungs flows up through the closed vocal folds and makes them vibrate quickly. The sound leaves through the mouth.' : inhale ? (p.nose ? 'Nasal cavity → nasopharynx → oropharynx' : 'Oral cavity → oropharynx') + ' → laryngopharynx → larynx → trachea → lungs' : 'Lungs → trachea → larynx → laryngopharynx → oropharynx → ' + (p.nose ? 'nasopharynx → nasal cavity' : 'oral cavity');
    let msg = p.drink ? events[phase] : p.voice ? '气流从肺部向上穿过靠拢的声带，使它们快速振动，声音经口传出。' : inhale ? (p.nose ? '鼻腔 → 鼻咽 → 口咽' : '口腔 → 口咽') + ' → 喉咽 → 喉 → 气管 → 肺' : '肺 → 气管 → 喉 → 喉咽 → 口咽 → ' + (p.nose ? '鼻咽 → 鼻腔' : '口腔');
    bi(id('stage-label'), word, wordEn);
    bi(id('stage-text'), msg, msgEn);
    bi(id('sw-lesson'), p.drink ? '蓝色代表水。看侧面，水沿气管后方进入食管。再看喉口俯视图，两个标点指向喉口两侧的沟（梨状隐窝），水可以从这里绕过喉口。两侧水量不一定相等。' : p.voice ? '发声时，声带靠近中线，呼出的气流使声带不断开合。这里把振动大幅放慢，方便看清声门缝隙变化。' : '观察气管前方的一列软骨环，再看后方平时扁平的食管。这里分别演示经鼻或经口的主要气流路线。', p.drink ? 'Blue is water. In the side view, water runs behind the trachea into the esophagus. In the view from above, the two markers point to the grooves on each side of the laryngeal inlet (piriform recesses), where water can go around it. The amount on each side is not always equal.' : p.voice ? 'During speech, the vocal folds move close to the midline and exhaled air keeps opening and closing them. The vibration is greatly slowed here so the changing gap is easy to see.' : 'Look at the row of cartilage rings along the front of the trachea, then at the esophagus behind it, which is normally flat. This shows the main airflow route through the nose or the mouth.');
    clock.value = Math.round(t * 1000);
    clock.setAttribute('aria-valuetext', Math.round(t * 100) + '% · ' + word + ' ' + wordEn);
  }
  function draw() {
    if (mode === 'atlas') return;
    const p = frameState();
    pharynx(p);
    const vel = mouth(p),
      gate = tubes(p),
      leaf = larynx(p);
    water(p);
    breath(p);
    detail(p);
    annotate(p, vel, leaf, gate);
    stateText(p);
  }
  function labelPlay() {
    const next = playing ? '暂停' : t >= .999 ? '重播' : hasPlayed ? '继续' : '播放';
    bi(play, next, {
      暂停: 'Pause',
      重播: 'Replay',
      继续: 'Resume',
      播放: 'Play'
    }[next], 'small');
    play.setAttribute('aria-label', !playing && !hasPlayed ? '从头播放' : next);
  }
  function stop() {
    playing = false;
    cancelAnimationFrame(frame);
    labelPlay();
  }
  function run(fromStart = false) {
    stop();
    if (fromStart || t >= .999 || !hasPlayed) t = 0;
    hasPlayed = true;
    playing = true;
    const start = performance.now(),
      from = t;
    const duration = {
      drink: 7300,
      air: 4800,
      voice: 5900
    }[mode] / Number(id('speed').value);
    labelPlay();
    function tick(now) {
      if (!playing) return;
      t = clamp(from + Math.max(now - start, 0) / duration);
      draw();
      if (t >= 1) stop();else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function seek(value) {
    stop();
    t = clamp(value / 1000);
    hasPlayed = true;
    draw();
    labelPlay();
  }
  function choose(next) {
    stop();
    mode = next;
    hasPlayed = false;
    all('[data-action]').forEach(b => attr(b, {
      'aria-pressed': String(b.dataset.action === mode)
    }));
    const atlas = mode === 'atlas';
    id('atlas').hidden = !atlas;
    id('motion').hidden = atlas;
    id('locate').hidden = atlas;
    id('resp').hidden = mode !== 'air';
    id('phases').hidden = mode !== 'drink';
    if (atlas) {
      skeleton();
      return;
    }
    root.style.setProperty('--stream', mode === 'drink' ? '#0b83d7' : mode === 'air' ? '#008880' : '#8154c4');
    for (const [k, v] of Object.entries({
      nose: nasal,
      mouth: !nasal,
      in: inhale,
      out: !inhale
    })) attr(id(k), {
      'aria-pressed': String(v)
    });
    t = mode === 'drink' ? .545 : .23;
    draw();
    labelPlay();
    if (!reduced.matches) run(true);
  }
  play.onclick = () => playing ? stop() : run();
  id('restart').onclick = () => run(true);
  clock.addEventListener('input', () => seek(+clock.value));
  clock.addEventListener('pointerdown', () => {
    if (playing) stop();
  });
  finder.onchange = draw;
  all('[data-action]').forEach(b => b.onclick = () => choose(b.dataset.action));
  all('[data-phase]').forEach(b => b.onclick = () => seek(+b.dataset.phase));
  id('speed').onchange = () => {
    if (playing) run();
  };
  id('mouth').onclick = () => {
    nasal = false;
    choose('air');
  };
  id('nose').onclick = () => {
    nasal = true;
    choose('air');
  };
  id('in').onclick = () => {
    inhale = true;
    choose('air');
  };
  id('out').onclick = () => {
    inhale = false;
    choose('air');
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) stop();
  });
  let previousWidth = -1;
  new ResizeObserver(() => {
    const w = root.clientWidth;
    if (w !== previousWidth) {
      previousWidth = w;
      mode === 'atlas' ? skeleton() : draw();
    }
  }).observe(root);
  draw();
  labelPlay();
})();
