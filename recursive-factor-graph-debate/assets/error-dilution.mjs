import { makeDilutionExample } from './error-dilution-model.mjs';

const graph = document.getElementById('dilution-graph');
if (graph) {
  const example = makeDilutionExample();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const lead = 650, step = 1050, finish = lead + example.depth * step, cycle = finish + 3100;
  const chosen = new Set(example.path);
  let view, frame = 0, previous = 0, elapsed = 0, resizeFrame = 0, drawnWidth = 0;
  let visible = false, printing = false;
  const clamp = n => Math.max(0, Math.min(1, n));
  const smooth = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const el = (tag, attrs = {}, text) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const set = (node, attrs) => Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  const color = error => {
    const neutral = [227, 230, 220], teal = [60, 129, 120];
    const t = clamp(error / example.errors[0]);
    return `rgb(${neutral.map((c, i) => Math.round(mix(c, teal[i], t))).join(',')})`;
  };
  const decimal = n => n.toFixed(3);
  const subscript = (x, y, symbol, index, attrs = {}, suffix = '') => {
    const node = el('text', { x, y, ...attrs });
    node.append(el('tspan', { 'font-style': 'italic' }, symbol));
    node.append(el('tspan', { 'baseline-shift': 'sub', 'font-size': '.67em' }, index));
    if (suffix) node.append(el('tspan', {}, suffix));
    return node;
  };

  function draw() {
    stop();
    drawnWidth = graph.clientWidth;
    const width = Math.max(280, drawnWidth), stacked = width < 570;
    const height = stacked ? 438 : 318;
    const treeWidth = stacked ? width - 24 : width * .57;
    const treeLeft = 12, rootY = 47, leafY = stacked ? 220 : 255;
    const radius = [13, 9, 6.5, 4.5, 3.1, stacked ? 1.9 : 2.2];
    const positions = example.nodes.map(node => ({ x: 0, y: mix(rootY, leafY, node.depth / example.depth) }));
    const bands = [[.02, .28], [.35, .68], [.78, .98]];
    const leaves = example.levels.at(-1), perBand = leaves.length / example.degree;
    leaves.forEach((id, index) => {
      const band = Math.floor(index / perBand), offset = index % perBand;
      positions[id].x = treeLeft + treeWidth * mix(bands[band][0], bands[band][1], offset / (perBand - 1));
    });
    for (let round = example.depth - 1; round >= 0; round--) {
      for (const id of example.levels[round]) {
        positions[id].x = example.nodes[id].children.reduce((sum, child) => sum + positions[child].x, 0) / example.nodes[id].children.length;
      }
    }
    positions[0].x = treeLeft + treeWidth * .43;

    const svg = el('svg', {
      viewBox: `0 0 ${width} ${height}`, width, height, role: 'img',
      'aria-labelledby': 'dilution-svg-title dilution-svg-description'
    });
    svg.append(
      el('title', { id: 'dilution-svg-title' }, 'A fixed root error is diluted along a debate'),
      el('desc', { id: 'dilution-svg-description' }, 'Exact announcement errors on a zero-field tree with degree three and rho 1.6. The root error stays 0.600. At successive depths the errors are 0.252, 0.158, 0.099, 0.062, and 0.039. At depth five the error is below the judge’s tolerance 0.050. The highlighted branch is one possible debate; every branch obeys the same recursion.')
    );
    const scene = el('g'), edgeLayer = el('g'), pathLayer = el('g'), nodeLayer = el('g'), packetLayer = el('g');
    scene.append(edgeLayer, pathLayer, nodeLayer, packetLayer);
    svg.append(scene);

    const edgeViews = example.nodes.slice(1).map(node => {
      const a = positions[node.parent], b = positions[node.id];
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      const from = { x: a.x + dx / length * radius[node.depth - 1], y: a.y + dy / length * radius[node.depth - 1] };
      const to = { x: b.x - dx / length * radius[node.depth], y: b.y - dy / length * radius[node.depth] };
      const line = el('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: '#a8b9ae', 'stroke-width': node.depth < 3 ? 1.1 : .7, opacity: .22 });
      edgeLayer.append(line);
      const onPath = chosen.has(node.id);
      let emphasis;
      if (onPath) {
        emphasis = el('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: 'var(--teal)', 'stroke-width': 1.8, opacity: 0 });
        pathLayer.append(emphasis);
      }
      const packet = el('circle', { r: node.depth < 3 ? 3 : 1.9, fill: color(example.errors[node.depth]), opacity: 0 });
      packetLayer.append(packet);
      return { round: node.depth, from, to, line, emphasis, packet };
    });
    const nodeViews = example.nodes.map(node => {
      const p = positions[node.id], group = el('g');
      const circle = el('circle', {
        cx: p.x, cy: p.y, r: radius[node.depth], fill: color(example.errors[node.depth]),
        stroke: '#687b7080', 'stroke-width': .65,
        'data-depth': node.depth, 'data-announcement-error': example.errors[node.depth]
      });
      group.append(circle);
      nodeLayer.append(group);
      return { round: node.depth, group, circle, onPath: chosen.has(node.id) };
    });
    const root = positions[0];
    nodeLayer.append(el('text', { x: root.x, y: root.y + .5, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#fcfcfa', style: 'fill:#fcfcfa', 'font-size': 16, 'font-style': 'italic' }, 't'));
    scene.append(
      el('text', { x: root.x + 23, y: root.y - 13, class: 'dilution-note' }, 'Root error'),
      subscript(root.x + 23, root.y + 9, 'δ', 0, { class: 'dilution-value dilution-label' }, ' = ' + decimal(example.errors[0])),
      el('text', { x: treeLeft, y: stacked ? 243 : 283, class: 'dilution-note' }, 'One branch is followed; every branch has the same errors.')
    );
    const cursor = el('circle', { cx: root.x, cy: root.y, r: 17, fill: 'none', stroke: 'var(--teal)', 'stroke-width': 1.1 });
    scene.append(cursor);

    const plot = stacked
      ? { left: 40, right: width - 32, top: 285, bottom: 389 }
      : { left: treeWidth + 57, right: width - 27, top: 57, bottom: 239 };
    const px = r => mix(plot.left, plot.right, r / example.depth);
    const py = error => mix(plot.bottom, plot.top, error / example.errors[0]);
    const points = example.errors.map((error, r) => ({ x: px(r), y: py(error) }));
    const plotGroup = el('g');
    const epsilonY = py(example.tolerance);
    plotGroup.append(el('rect', { x: plot.left, y: epsilonY, width: plot.right - plot.left, height: plot.bottom - epsilonY, fill: 'var(--teal-wash)' }));
    for (const value of [0, .3, .6]) {
      plotGroup.append(
        el('line', { x1: plot.left, y1: py(value), x2: plot.right, y2: py(value), stroke: 'var(--line)', 'stroke-width': .6 }),
        el('text', { x: plot.left - 9, y: py(value) + 3, 'text-anchor': 'end', class: 'dilution-tick' }, value.toFixed(1))
      );
    }
    for (let r = 0; r <= example.depth; r++) plotGroup.append(el('text', { x: px(r), y: plot.bottom + 18, 'text-anchor': 'middle', class: 'dilution-tick' }, String(r)));
    plotGroup.append(
      subscript(plot.left - 16, plot.top - 19, 'δ', 'r', { 'font-size': 16 }),
      el('text', { x: plot.right, y: plot.top - 19, 'text-anchor': 'end', class: 'dilution-note' }, 'ρ = 1.6'),
      el('text', { x: plot.right, y: plot.bottom + 37, 'text-anchor': 'end', class: 'dilution-note' }, 'Round r'),
      el('line', { x1: plot.left, y1: epsilonY, x2: plot.right, y2: epsilonY, stroke: '#84998c', 'stroke-width': .9, 'stroke-dasharray': '3 4' }),
      el('text', { x: plot.right + 6, y: epsilonY + 3, 'font-size': 12, fill: 'var(--muted)' }, 'ε'),
      el('polyline', { points: points.map(p => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: '#a8b9ae', 'stroke-width': 1.2, opacity: .28 })
    );
    const trace = el('polyline', { fill: 'none', stroke: 'var(--teal)', 'stroke-width': 1.8, 'stroke-linejoin': 'round' });
    plotGroup.append(trace);
    const dots = points.map((p, r) => {
      const dot = el('circle', { cx: p.x, cy: p.y, r: 3.4, fill: color(example.errors[r]), stroke: 'var(--teal)', 'stroke-width': .8, opacity: .2, 'data-round': r, 'data-error': example.errors[r] });
      plotGroup.append(dot);
      return dot;
    });
    const plotCursor = el('circle', { cx: px(0), cy: py(example.errors[0]), r: 4.5, fill: 'var(--paper)', stroke: 'var(--teal)', 'stroke-width': 1.4 });
    const current = subscript(plot.left, plot.bottom + 37, 'δ', 0, { 'font-size': 15 }, ' = 0.600');
    plotGroup.append(plotCursor, current);
    scene.append(plotGroup);
    graph.replaceChildren(svg);
    view = { svg, scene, positions, radius, edgeViews, nodeViews, cursor, points, trace, dots, plotCursor, current };
    paint(motion.matches || printing ? finish + 500 : elapsed % cycle);
    play();
  }

  function paint(time) {
    const progress = Math.max(0, Math.min(example.depth, (time - lead) / step));
    const completed = Math.min(example.depth, Math.floor(progress));
    const next = Math.min(example.depth, completed + 1), travel = smooth(progress - completed);
    const fade = 1 - smooth((time - (cycle - 450)) / 450);
    const accepted = completed === example.depth;
    view.svg.dataset.phase = accepted ? 'accepted' : 'diluting';
    view.svg.dataset.round = completed;
    view.svg.dataset.rootError = example.errors[0];
    view.svg.dataset.currentError = example.errors[completed];
    set(view.scene, { opacity: fade });
    for (const node of view.nodeViews) {
      const revealed = node.round === 0 ? 1 : smooth(progress - node.round + 1);
      set(node.group, { opacity: mix(.22, node.onPath ? 1 : .7, revealed) });
    }
    for (const edge of view.edgeViews) {
      const revealed = smooth(progress - edge.round + 1);
      set(edge.line, { opacity: mix(.17, .48, revealed) });
      if (edge.emphasis) set(edge.emphasis, { opacity: revealed * .85 });
      const active = progress >= edge.round - 1 && progress < edge.round && time >= lead;
      if (active) {
        const local = smooth(progress - edge.round + 1);
        set(edge.packet, {
          cx: mix(edge.from.x, edge.to.x, local), cy: mix(edge.from.y, edge.to.y, local),
          opacity: Math.min(1, local * 10, (1 - local) * 10)
        });
      } else edge.packet.setAttribute('opacity', 0);
    }
    const from = view.positions[example.path[completed]], to = view.positions[example.path[next]];
    set(view.cursor, {
      cx: mix(from.x, to.x, travel), cy: mix(from.y, to.y, travel),
      r: mix(view.radius[completed] + 4, view.radius[next] + 4, travel), opacity: time < lead ? .55 : 1
    });
    const a = view.points[completed], b = view.points[next];
    const frontier = { x: mix(a.x, b.x, travel), y: mix(a.y, b.y, travel) };
    const revealed = [...view.points.slice(0, completed + 1), frontier];
    set(view.trace, { points: revealed.map(p => `${p.x},${p.y}`).join(' ') });
    view.dots.forEach((dot, r) => dot.setAttribute('opacity', r <= completed ? 1 : .2));
    set(view.plotCursor, { cx: frontier.x, cy: frontier.y });
    const value = decimal(example.errors[completed]);
    view.current.children[1].textContent = completed;
    view.current.children[2].textContent = ` = ${value}${accepted ? ' < ε' : ''}`;
  }

  function stop() { cancelAnimationFrame(frame); frame = 0; previous = 0; }
  function play() {
    if (frame || !view || !visible || document.hidden || printing || motion.matches) return;
    const tick = now => {
      if (previous) elapsed += Math.min(now - previous, 100);
      previous = now;
      paint(elapsed % cycle);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  motion.addEventListener('change', () => { stop(); elapsed = 0; paint(motion.matches ? finish + 500 : 0); play(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else play(); });
  window.addEventListener('beforeprint', () => { printing = true; stop(); paint(finish + 500); });
  window.addEventListener('afterprint', () => { printing = false; paint(motion.matches ? finish + 500 : elapsed % cycle); play(); });
  draw();
  new ResizeObserver(() => {
    if (Math.abs(graph.clientWidth - drawnWidth) < .5) return;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(draw);
  }).observe(graph);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) play(); else stop();
  }, { threshold: .25 }).observe(graph);
}
