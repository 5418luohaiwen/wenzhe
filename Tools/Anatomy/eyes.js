/* 双眼模型。R 和 L 始终指人物本人的右眼与左眼，画面左边为 R。
 * 每只眼使用同一套朝鼻侧或耳侧的局部坐标，镜像组只负责左右方向。
 * 角度按演示需要设置，不表示临床测量结果。
 */
(() => {
  'use strict';

  const root = document.getElementById('eye-nm7');
  const one = (s, el = root) => el.querySelector(s);
  const all = (s, el = root) => [...el.querySelectorAll(s)];
  const press = (query, match) => all(query).forEach(b => b.setAttribute('aria-pressed', String(match(b))));
  // 中文在上，英文另起一行。内容没变就不重写。
  const bi = (el, zh, en) => {
    if (el.dataset.zh === zh && el.dataset.en === en) return;
    el.dataset.zh = zh;
    el.dataset.en = en;
    el.textContent = zh;
    if (!en) return;
    const line = document.createElement('span');
    line.className = 'en-line';
    line.lang = 'en';
    line.textContent = en;
    el.append(line);
  };
  const sideName = {
    R: '右眼',
    L: '左眼',
    both: '双侧同名肌'
  };
  const nerve = {
    III: '动眼神经 · Oculomotor',
    IV: '滑车神经 · Trochlear',
    VI: '外展神经 · Abducens'
  };
  // 每行分别为支配神经、中文、英文、作用、局部姿态 [水平、垂直、旋转、抬睑]。
  // 水平正值朝耳朵，垂直正值向下，旋转正值表示眼球上缘向耳侧倾。
  const ms = {
    mr: ['III', '内直肌', 'Medial rectus', '眼球转向鼻子。', [-22, 0, 0, 0]],
    lr: ['VI', '外直肌', 'Lateral rectus', '眼球转向耳朵。', [22, 0, 0, 0]],
    sr: ['III', '上直肌', 'Superior rectus', '主要向上，略偏鼻侧，黄线向鼻侧倾。', [-5, -17, -9, 0]],
    ir: ['III', '下直肌', 'Inferior rectus', '主要向下，略偏鼻侧，黄线向耳侧倾。', [-5, 17, 9, 0]],
    so: ['IV', '上斜肌', 'Superior oblique', '黄线向鼻侧倾，眼球向下、略偏耳侧。', [6, 12, -24, 0]],
    io: ['III', '下斜肌', 'Inferior oblique', '黄线向耳侧倾，眼球向上、略偏耳侧。', [6, -12, 24, 0]],
    lp: ['III', '上睑提肌', 'Levator palpebrae superioris', '上眼皮抬起，眼球保持平视。', [0, 0, 0, 1]]
  };
  const actionEn = {
    mr: 'Turns the eye toward the nose (adduction).',
    lr: 'Turns the eye toward the ear (abduction).',
    sr: 'Mainly turns the eye up and slightly toward the nose; the yellow line tilts toward the nose (intorsion).',
    ir: 'Mainly turns the eye down and slightly toward the nose; the yellow line tilts toward the ear (extorsion).',
    so: 'The yellow line tilts toward the nose (intorsion); the eye turns down and slightly toward the ear.',
    io: 'The yellow line tilts toward the ear (extorsion); the eye turns up and slightly toward the ear.',
    lp: 'Lifts the upper eyelid while the eye keeps looking straight ahead.'
  };
  const nerveEn = {
    III: 'oculomotor nerve',
    IV: 'trochlear nerve',
    VI: 'abducens nerve'
  };
  const lower = k => ms[k][2].toLowerCase();
  const keys = Object.keys(ms),
    center = [0, 0, 0, 0],
    rad = Math.PI / 180;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const smooth = x => x * x * (3 - 2 * x);
  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  };
  const asPath = (e, v) => e.setAttribute('d', v);
  const NS = 'http://www.w3.org/2000/svg';
  const make = (g, t, k) => {
    const e = document.createElementNS(NS, t);
    for (const [a, b] of Object.entries(k)) e.setAttribute(a, b);
    g.appendChild(e);
    return e;
  };
  let seed = 235;
  const rand = () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
  const fibers = one('.en-fibers');
  for (let j = 0; j < 180; j++) {
    const a = 2 * j + rand(),
      b = 20 + rand() * 11,
      e = 39 + rand() * 10;
    make(fibers, 'path', {
      d: 'M0 -' + b + ' Q' + (rand() * 6 - 3) + ' -34 0 -' + e,
      stroke: j % 3 === 0 ? 'var(--fiber)' : 'var(--deep)',
      'stroke-width': .35 + rand() * .95,
      opacity: .2 + rand() * .55,
      transform: 'rotate(' + a + ')'
    });
  }

  // 每个实例含正面眼和肌肉图。两幅图同时读取同一眼球转角。
  function createEye(sideKey) {
    const face = one('[data-face="' + sideKey + '"]'),
      map = one('[data-map="' + sideKey + '"]');
    let randSeed = sideKey === 'R' ? 192 : 335;
    const rand = () => {
      randSeed = randSeed * 16807 % 2147483647;
      return randSeed / 2147483647;
    };
    const brow = one('.en-brow-hair', face);
    for (let j = 0; j < 56; j++) {
      const f = j / 56,
        x = 43 + 238 * f,
        y = 42 - 21 * Math.sin(f * 2.91) - 4 * f;
      const l = 7 + f * 15 + rand() * 6;
      make(brow, 'path', {
        d: 'M' + x + ' ' + (y + rand() * 5) + ' q' + l * .3 + ' ' + (-11 + f * 10) + ' ' + l + ' ' + (-10 + f * f * 19),
        opacity: .17 + rand() * .38
      });
    }
    const regs = [one('.en-rotation', map), one('.en-rotation', face)];
    const glints = [one('.en-glint', map), one('.en-glint', face)];
    const openings = all('.en-opening', face),
      upper = one('.en-upper', face),
      lower = one('.en-lower', face),
      crease = one('.en-crease', face),
      under = one('.en-lowercrease', face),
      lashes = one('.en-lashes', face);
    const side = one('.en-sidelid'),
      band = one('.en-sideband'),
      thread = one('.en-sidefiber');
    function lids(d, k) {
      const t = 63 + (d < 0 ? .81 : .58) * d - 25 * k;
      const b = 145 + (d > 0 ? .43 : .18) * d;
      const up = 'M21 121 C52 108 90 ' + t + ' 159 ' + t + ' C218 ' + t + ' 256 87 308 97';
      const low = 'M308 97 C268 119 232 ' + b + ' 155 ' + b + ' Q91 ' + b + ' 48 130 Q30 133 21 121';
      openings.forEach(n => asPath(n, up + ' ' + low.slice(8) + ' Z'));
      asPath(upper, up);
      asPath(lower, low);
      const fold = Math.min(15, Math.max(5, (t - 23) * .42));
      asPath(crease, 'M38 97 C80 ' + (t - fold - 3) + ' 134 ' + (t - fold - 4) + ' 177 ' + (t - fold) + ' Q236 ' + (t - fold + 4) + ' 295 81');
      asPath(under, 'M68 149 C160 ' + (b + 27) + ' 230 ' + (b + 13) + ' 285 123');
      let s = '';
      for (let i = 0; i < 36; i++) {
        const u = (i + .5) / 36,
          j = u < .49,
          tt = j ? u / .49 : (u - .49) / .51;
        const x = j ? bez(21, 52, 90, 159, tt) : bez(159, 218, 256, 308, tt);
        const y = j ? bez(121, 108, t, t, tt) : bez(t, t, 87, 97, tt);
        const dx = 21 * u - 6,
          dy = -2 - 6 * Math.sin(u * Math.PI * .86) - 3 * u - 1.8 * Math.sin(i * 2.3);
        s += 'M' + x + ' ' + y + ' q' + dx * .82 + ' ' + dy * .18 + ' ' + dx + ' ' + dy;
      }
      asPath(lashes, s);
      // 侧面图跟随正在演示的一侧，双侧时采用左眼。
      if (sideKey !== (selectedSide === 'R' ? 'R' : 'L')) return;
      const v = 67 + (d < 0 ? .26 : .17) * d - 14 * k;
      asPath(side, 'M27 ' + v + ' Q12 41 39 24 L62 24 Q33 44 33 ' + (v - 1) + 'Z');
      asPath(band, 'M27 ' + (v - 5) + ' Q28 22 81 19 C118 16 165 23 225 43 L225 47 Q103 21 73 28 Q36 33 30 ' + (v - 4) + ' Z');
      asPath(thread, 'M31 ' + (v - 13) + ' Q40 2 207 40');
    }

    // 把旋转后的虹膜平面投影成椭圆，保持瞳孔和 12 点黄线一起旋转。
    const centers = [[165, 105, 78, 30.7], [162, 104, 120, 51]];
    function draw(p) {
      const yaw = p[0] * rad,
        pitch = p[1] * rad,
        roll = p[2] * rad;
      const x = Math.sin(yaw) * Math.cos(pitch),
        y = Math.sin(pitch),
        z = Math.cos(yaw) * Math.cos(pitch);
      const h = 1 / (1 + z),
        a = 1 - h * x * x,
        b = -h * x * y,
        d = 1 - h * y * y,
        co = Math.cos(roll),
        si = Math.sin(roll);
      centers.forEach(([cx, cy, r, ir], i) => {
        const distance = Math.sqrt(r * r - ir * ir),
          u = cx + distance * x,
          v = cy + distance * y,
          s = ir / 50;
        regs[i].setAttribute('transform', 'matrix(' + [s * (a * co + b * si), s * (b * co + d * si), s * (b * co - a * si), s * (d * co - b * si), u, v].join(' ') + ')');
        glints[i].setAttribute('transform', 'translate(' + (cx + (u - cx) * .87) + ' ' + (cy + (v - cy) * .86) + ') scale(' + s + ')');
        if (i === 1) lids(v - cy, p[3]);
      });
    }
    return draw;
  }
  const renderEye = {
    R: createEye('R'),
    L: createEye('L')
  };
  let pose = {
      R: center,
      L: center
    },
    frame = 0;
  function paint(next) {
    pose = next;
    renderEye.R(next.R);
    renderEye.L(next.L);
  }
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * smooth(Math.max(0, Math.min(t, 1))));
  function transition(target, diagonal = false) {
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      paint(target);
      return;
    }
    const origin = pose,
      home = {
        R: center,
        L: center
      };
    const reset = [...origin.R, ...origin.L].some(x => Math.abs(x) > .01) ? 260 : 0;
    const isHome = [...target.R, ...target.L].every(v => v === 0);
    const len = diagonal ? 1130 : 810;
    const start = performance.now();
    function update(now) {
      const delta = Math.max(0, now - start);
      if (delta < reset) paint({
        R: blend(origin.R, center, delta / reset),
        L: blend(origin.L, center, delta / reset)
      });else if (isHome) {
        paint(home);
        return;
      } else if (delta >= reset + len) {
        paint(target);
        return;
      } else {
        const u = (delta - reset) / len;
        const step = p => {
          if (!diagonal) return blend(center, p, u);
          const horizontal = [p[0], 0, 0, 0];
          return u < .45 ? blend(center, horizontal, u / .45) : blend(horizontal, p, (u - .48) / .52);
        };
        paint({
          R: step(target.R),
          L: step(target.L)
        });
      }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
  }
  let mode = 'gaze',
    selectedSide = 'both',
    cn = 'III',
    key = '',
    gx = 0,
    gy = 0;
  // 九个眼位按受试者命名。斜向时突出在这个眼位主要负责上转或下转的肌肉。
  function gazeFor(s) {
    const h = s === 'R' ? -gx : gx;
    const horiz = h > 0 ? 'lr' : 'mr';
    const straight = gy < 0 ? 'sr' : 'ir',
      oblique = gy < 0 ? 'io' : 'so';
    const main = gy === 0 ? gx === 0 ? [] : [horiz] : gx === 0 ? [straight, oblique] : [h > 0 ? straight : oblique];
    const task = gy && gx ? (h > 0 ? '先朝耳侧，再' : '先朝鼻侧，再') + (gy < 0 ? '向上' : '向下') : gx ? h > 0 ? '转向耳朵' : '转向鼻子' : gy ? gy < 0 ? '共同上转' : '共同下转' : '正视前方';
    const up = gy < 0 ? 'up' : 'down';
    const taskEn = gy && gx ? 'Toward the ' + (h > 0 ? 'ear' : 'nose') + ', then ' + up : gx ? 'Toward the ' + (h > 0 ? 'ear' : 'nose') : gy ? 'Working together: ' + up : 'Looking straight ahead';
    return {
      main,
      taskEn,
      pose: [h * 20, gy * 15, 0, 0],
      task
    };
  }
  function singleFor(s) {
    const active = selectedSide === 'both' || selectedSide === s;
    const main = !active ? [] : key ? [key] : keys.filter(k => ms[k][0] === cn);
    const description = {
      so: '向下、稍向耳侧',
      io: '向上、稍向耳侧',
      ir: '向下、稍向鼻侧',
      sr: '向上、稍向鼻侧',
      mr: '朝鼻侧',
      lr: '朝耳侧',
      lp: '只抬上眼皮'
    };
    const descriptionEn = {
      so: 'Down, slightly toward the ear',
      io: 'Up, slightly toward the ear',
      ir: 'Down, slightly toward the nose',
      sr: 'Up, slightly toward the nose',
      mr: 'Toward the nose',
      lr: 'Toward the ear',
      lp: 'Lifts the upper lid only'
    };
    const taskEn = !active ? 'For comparison' : key ? descriptionEn[key] : main.length + (main.length === 1 ? ' muscle' : ' muscles');
    const task = !active ? '作为对照' : key ? description[key] : 'CN ' + cn + ' · ' + main.length + ' 块';
    return {
      main,
      taskEn,
      pose: key && active ? ms[key][4] : center,
      task
    };
  }
  function sync() {
    const gaze = mode === 'gaze';
    press('[data-mode]', b => b.dataset.mode === mode);
    press('[data-side]', b => b.dataset.side === selectedSide);
    press('[data-nerve]', b => b.dataset.nerve === cn);
    press('[data-which]', b => b.dataset.which === key);
    press('[data-gaze]', b => b.dataset.gaze === gx + ',' + gy);
    one('#gaze-control').hidden = !gaze;
    one('#muscle-control').hidden = gaze;
    one('.eye-lid').hidden = gaze || !(key === 'lp' || !key && cn === 'III');
    one('[data-action=play]').disabled = gaze ? !(gx || gy) : !key;
    all('[data-which]').forEach(b => {
      const m = ms[b.dataset.which];
      b.classList.toggle('linked', m[0] === cn);
      b.title = m[2] + ' · CN ' + m[0];
      b.setAttribute('aria-label', m[1] + ' ' + b.title);
    });
    const target = {};
    for (const s of ['R', 'L']) {
      const p = gaze ? gazeFor(s) : singleFor(s);
      target[s] = p.pose;
      const cell = one('#' + s.toLowerCase() + '-caption');
      const title = document.createElement('b'),
        english = document.createElement('i'),
        note = document.createElement('small');
      const main = p.main;
      title.textContent = main.length > 2 ? '动眼神经' : main.length ? main.map(m => ms[m][1]).join(' + ') : '平视';
      english.lang = 'en';
      english.textContent = main.length > 2 ? 'Oculomotor nerve' : main.length ? main.map(m => ms[m][2]).join(' + ') : 'Primary gaze';
      bi(note, p.task + (main.length === 1 && (gaze || key) ? ' · ' + ms[main[0]][0] : ''), p.taskEn);
      cell.replaceChildren(title, english, note);
      const map = one('[data-map="' + s + '"]');
      all('[data-part]', map).forEach(g => g.classList.toggle('en-lit', main.includes(g.dataset.part)));
      all('[data-short]', map).forEach(b => b.classList.toggle('lit', main.includes(b.dataset.short)));
    }
    one('.en-cut [data-part="lp"]').classList.toggle('en-lit', !gaze && cn === 'III' && (!key || key === 'lp'));
    let title = '',
      desc = '',
      lesson = '',
      titleEn = '',
      descEn = '',
      lessonEn = '';
    if (gaze) {
      const name = one('[data-gaze][aria-pressed="true"] span').firstChild.textContent;
      title = gx || gy ? '本人' + (gx && gy ? '向' : '') + name + '看' : '从平视开始';
      const upEn = gy < 0 ? 'up' : 'down',
        sideEn = gx < 0 ? 'right' : 'left';
      titleEn = gx || gy ? 'Looking ' + [gy && upEn, gx && sideEn].filter(Boolean).join(' and ') : 'Start from straight ahead';
      if (gx && gy) {
        desc = '先水平转，再' + (gy < 0 ? '抬眼' : '往下看') + '。朝耳侧的眼睛主要用' + ms[gy < 0 ? 'sr' : 'ir'][1] + '，朝鼻侧的眼睛主要用' + ms[gy < 0 ? 'io' : 'so'][1] + '。';
        lesson = '蓝色突出第二步的主要作用肌。两眼维持水平方向时，内直肌和外直肌也在参与。左、右眼的合力让视线落在同一个方向。';
        descEn = 'The eyes turn sideways first, then ' + upEn + '. The eye turned toward the ear mainly uses the ' + lower(gy < 0 ? 'sr' : 'ir') + '; the eye turned toward the nose mainly uses the ' + lower(gy < 0 ? 'io' : 'so') + '.';
        lessonEn = 'Blue marks the main muscle for the second step. The medial and lateral recti also work to hold the eyes to the side. Together, the muscles of both eyes keep the two lines of sight pointing the same way.';
      } else if (gx) {
        desc = (gx < 0 ? '右' : '左') + '眼的外直肌把眼球拉向耳朵，' + (gx < 0 ? '左' : '右') + '眼的内直肌把眼球拉向鼻子。两眼在画面中往同一边转。';
        lesson = '看正侧方时，一边由外展神经（VI）支配外直肌，另一边由动眼神经（III）支配内直肌。';
        descEn = 'The lateral rectus of the ' + sideEn + ' eye pulls it toward the ear, and the medial rectus of the ' + (gx < 0 ? 'left' : 'right') + ' eye pulls it toward the nose. On screen, both eyes turn the same way.';
        lessonEn = 'When looking to the side, the abducens nerve (VI) drives the lateral rectus of one eye and the oculomotor nerve (III) drives the medial rectus of the other.';
      } else if (gy) {
        desc = '每只眼的' + (gy < 0 ? '上直肌和下斜肌一起把视线抬高' : '下直肌和上斜肌一起把视线压低') + '。两块肌肉的水平与旋转作用相互抵消。';
        lesson = '试试斜向按钮，观察朝鼻侧和朝耳侧的眼睛分别由哪块肌肉主导上下运动。';
        descEn = 'In each eye, the ' + (gy < 0 ? 'superior rectus and inferior oblique together raise' : 'inferior rectus and superior oblique together lower') + ' the gaze. Their sideways and rotating effects cancel out.';
        lessonEn = 'Try a diagonal button to see which muscle leads the up-and-down movement in the eye turned toward the nose and in the eye turned toward the ear.';
      } else {
        desc = '试试“右上”。看似相同的上转，左右眼用到的主要肌肉不同。';
        lesson = '点击图上的肌肉可单独观察它的作用。想对比两侧同名肌，切到“神经与单肌”后选“双侧同名肌”。';
        descEn = 'Try “Up-right”. Both eyes look up together, but each eye relies on a different main muscle.';
        lessonEn = 'Click a muscle in the picture to see its action alone. To compare the same muscle on both sides, switch to “Nerves & muscles” and choose “Both eyes”.';
      }
    } else {
      title = key ? ms[key][1] + ' · ' + ms[key][2] : 'CN ' + cn + ' · ' + nerve[cn];
      desc = key ? ms[key][3] + ' ' + nerve[cn].split(' · ')[0] + '（' + cn + '）支配。' : keys.filter(k => ms[k][0] === cn).map(k => ms[k][1]).join('、') + '。选一块肌肉看动作。';
      lesson = selectedSide === 'both' ? '双侧同名肌用于左右对比。两侧的“朝鼻子”和“朝耳朵”在画面上互为镜像。日常一起看同一目标时，请看“双眼配合”。' : '另一只眼保持平视作对照。单肌演示从平视位开始，方便观察某一块肌肉的作用。';
      descEn = key ? actionEn[key] + ' Supplied by the ' + nerveEn[cn] + ' (CN ' + cn + ').' : keys.filter(k => ms[k][0] === cn).map((k, i) => i ? lower(k) : ms[k][2]).join(', ') + '. Choose a muscle to see its action.';
      lessonEn = selectedSide === 'both' ? 'The same muscle is shown on both sides for comparison, so “toward the nose” and “toward the ear” are mirror images on screen. To see how the eyes follow one target in daily life, go to “Binocular gaze”.' : 'The other eye keeps looking straight ahead for comparison. Each demo starts from straight ahead, so the action of one muscle is easy to see.';
    }
    bi(one('#eye-title'), title, titleEn);
    bi(one('#eye-desc'), desc, descEn);
    bi(one('#eye-lesson'), lesson, lessonEn);
    transition(target, Boolean(gaze && gx && gy));
  }
  function selectMuscle(m, side) {
    mode = 'single';
    if (side) selectedSide = side;
    key = m;
    cn = ms[key][0];
    sync();
  }
  all('[data-mode]').forEach(b => b.onclick = () => {
    mode = b.dataset.mode;
    sync();
  });
  all('[data-gaze]').forEach(b => b.onclick = () => {
    [gx, gy] = b.dataset.gaze.split(',').map(Number);
    sync();
  });
  all('[data-side]').forEach(b => b.onclick = () => {
    selectedSide = b.dataset.side;
    sync();
  });
  all('[data-nerve]').forEach(b => b.onclick = () => {
    cn = b.dataset.nerve;
    key = '';
    sync();
  });
  all('[data-which]').forEach(b => b.onclick = () => selectMuscle(b.dataset.which));
  all('[data-map]').forEach(map => {
    all('[data-part],[data-short]', map).forEach(b => b.addEventListener('click', () => selectMuscle(b.dataset.part || b.dataset.short, map.dataset.map)));
  });
  one('.en-cut [data-part]').addEventListener('click', () => selectMuscle('lp'));
  one('[data-action=center]').onclick = () => {
    if (mode === 'gaze') gx = gy = 0;else key = '';
    sync();
  };
  one('[data-action=play]').onclick = sync;
  paint(pose);
  sync();
})();
