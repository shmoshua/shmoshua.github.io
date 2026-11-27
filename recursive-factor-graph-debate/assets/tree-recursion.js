/* Each child summarizes a branch by its cavity field.
   aChild = a_{j->i} enters F_J; aRoot = a_{i->j} is added afterwards. */
(() => {
  const graph = document.getElementById('recursion-graph');
  if (!graph) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const branches = [
    { j: 1, h: -.85, J: .55, aChild: .12, aRoot: .06 },
    { j: 2, h: .55, J: .70, aChild: -.16, aRoot: .08 },
    { j: 3, h: 1.15, J: .45, aChild: .18, aRoot: -.12 },
    { j: 4, h: -.35, J: -.40, aChild: .10, aRoot: .10 },
    { j: 5, h: .75, J: .60, aChild: -.10, aRoot: -.04 },
    { j: 6, h: -1.10, J: .50, aChild: .22, aRoot: .05 }
  ];
  const theta = .18;
  let drawing, frame = 0, visible = false, resizeFrame = 0, drawnWidth = 0;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, text) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const signed = value => (value < -.005 ? '−' : '+') + Math.abs(value).toFixed(2);
  const color = value => {
    const neutral = [227, 230, 220];
    const end = value < 0 ? [157, 125, 152] : [60, 129, 120];
    const t = Math.min(1, Math.abs(value) / 2);
    return 'rgb(' + neutral.map((c, i) => Math.round(c + (end[i] - c) * t)).join(',') + ')';
  };
  const calculate = branch => {
    const shifted = branch.h + branch.aChild;
    const coupled = Math.atanh(Math.tanh(branch.J) * Math.tanh(shifted));
    return [branch.h, shifted, coupled, coupled + branch.aRoot];
  };
  const values = branches.map(calculate);
  const rootField = theta + values.reduce((total, steps) => total + steps[3], 0);
  const point = (line, t) => ({
    x: line.x1 + (line.x2 - line.x1) * t,
    y: line.y1 + (line.y2 - line.y1) * t
  });
  const setPacket = (packet, line, t, value) => {
    if (t < 0 || t > 1) { packet.setAttribute('opacity', 0); return; }
    const position = point(line, t);
    packet.setAttribute('cx', position.x);
    packet.setAttribute('cy', position.y);
    packet.setAttribute('fill', color(value));
    packet.setAttribute('opacity', Math.min(1, t * 14, (1 - t) * 14));
  };
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!drawing) return;
    drawing.svg.dataset.motion = 'still';
    drawing.branches.forEach(branch => branch.packet.setAttribute('opacity', 0));
    drawing.unaryPacket.setAttribute('opacity', 0);
    drawing.rootHalo.setAttribute('opacity', 0);
  }
  function play() {
    if (frame || !drawing || motion.matches || !visible || document.hidden) return;
    const start = performance.now(), duration = 2400, cycleDuration = 3900;
    drawing.svg.dataset.motion = 'running';
    let lastCycle = -1;
    const tick = now => {
      const time = now - start, cycle = Math.floor(time / cycleDuration);
      const elapsed = time % cycleDuration;
      if (cycle !== lastCycle) {
        drawing.svg.dataset.flowCycle = cycle;
        lastCycle = cycle;
      }
      drawing.branches.forEach((view, index) => {
        const t = (elapsed - index * 70) / duration;
        // The three transformations occur around the connecting factor.
        const phase = Math.max(0, Math.min(3, (t - view.factorT + .12) / .08));
        const k = Math.floor(phase), mix = phase - k, steps = values[index];
        const value = steps[k] + (steps[Math.min(3, k + 1)] - steps[k]) * mix;
        setPacket(view.packet, view.line, t, value);
      });
      setPacket(drawing.unaryPacket, drawing.unaryLine, (elapsed - 1650) / 800, theta);
      const arrival = Math.max(0, Math.min(1, (elapsed - 2050) / 1050));
      drawing.rootHalo.setAttribute('opacity', Math.sin(arrival * Math.PI) * .4);
      drawing.rootHalo.setAttribute('r', 20 + arrival * 7);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function draw() {
    stop();
    drawnWidth = graph.clientWidth;
    const w = Math.max(280, drawnWidth), h = 225;
    const rootX = w * .46, rootY = 52, childY = h - 36;
    const rootRadius = 16, childRadius = 13;
    const svg = el('svg', {
      viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img',
      'aria-label': 'Children j subscript 1 through j subscript 6 send messages through their pairwise factors to root i. With unary field ' +
        signed(theta) + ', the root effective field is ' + signed(rootField) + '.'
    });
    svg.append(el('title', {}, 'Tree recursion: cavity fields combine at the root'));
    const defs = el('defs'), edges = el('g'), factors = el('g');
    const nodes = el('g'), packets = el('g', { 'aria-hidden': true });
    svg.append(defs, edges, factors, nodes, packets);
    const views = branches.map((branch, index) => {
      const x = 23 + (w - 46) * [0, .19, .37, .59, .79, 1][index];
      const dx = rootX - x, dy = rootY - childY, length = Math.hypot(dx, dy);
      const line = {
        x1: x + dx / length * childRadius, y1: childY + dy / length * childRadius,
        x2: rootX - dx / length * rootRadius, y2: rootY - dy / length * rootRadius
      };
      const factorT = w < 480 ? .28 : .43;
      const gradient = el('linearGradient', {
        id: 'recursion-gradient-' + index, gradientUnits: 'userSpaceOnUse', ...line
      });
      [factorT - .12, factorT - .04, factorT + .04, factorT + .12].forEach((offset, step) => {
        gradient.append(el('stop', { offset, 'stop-color': color(values[index][step]) }));
      });
      defs.append(gradient);
      edges.append(el('line', { ...line, class: 'recursion-edge', stroke: 'url(#recursion-gradient-' + index + ')' }));
      const factorPoint = point(line, factorT);
      factors.append(el('rect', {
        x: factorPoint.x - 5, y: factorPoint.y - 5, width: 10, height: 10, rx: 1,
        fill: 'var(--paper)', stroke: '#a0afa3', 'stroke-width': 1
      }));
      factors.append(el('text', {
        x: factorPoint.x, y: factorPoint.y - 14, 'text-anchor': 'middle',
        class: 'recursion-svg-value', 'paint-order': 'stroke', stroke: 'var(--paper)',
        'stroke-width': 4, 'stroke-linejoin': 'round'
      }, signed(values[index][3])));
      const group = el('g', { class: 'recursion-branch', 'data-recursion-child': 'j_' + branch.j });
      const label = el('text', { x: x + 1.5, y: childY - 1, 'dominant-baseline': 'middle', 'text-anchor': 'middle', 'font-size': 13 });
      label.append(
        el('tspan', { 'font-style': 'italic' }, 'j'),
        el('tspan', { 'baseline-shift': 'sub', 'font-size': 8.5 }, branch.j)
      );
      group.append(
        el('circle', { cx: x, cy: childY, r: childRadius, fill: color(branch.h), stroke: '#687b704d', 'stroke-width': .7 }),
        label,
        el('text', { x, y: childY + 29, 'text-anchor': 'middle', class: 'recursion-svg-value' }, signed(branch.h))
      );
      nodes.append(group);
      const packet = el('circle', { r: 4.5, opacity: 0, stroke: 'var(--paper)', 'stroke-width': 1.2 });
      packets.append(packet);
      return { line, factorT, packet };
    });
    const unaryX = Math.max(28, rootX - 98), unaryY = 25;
    const udx = rootX - unaryX, udy = rootY - unaryY, unaryLength = Math.hypot(udx, udy);
    const unaryLine = {
      x1: unaryX + udx / unaryLength * 5, y1: unaryY + udy / unaryLength * 5,
      x2: rootX - udx / unaryLength * rootRadius, y2: rootY - udy / unaryLength * rootRadius
    };
    edges.append(el('line', { ...unaryLine, stroke: '#aeb8b0', 'stroke-width': 1.2, class: 'recursion-unary-edge' }));
    nodes.append(
      el('rect', { x: unaryX - 5, y: unaryY - 5, width: 10, height: 10, rx: 1, fill: color(theta), stroke: '#7a8b7e', 'stroke-width': .7 }),
      el('text', { x: unaryX - 11, y: unaryY - 11, 'font-size': 12 }, 'θ(i) = ' + signed(theta))
    );
    const unaryPacket = el('circle', { r: 3.5, opacity: 0, stroke: 'var(--paper)', 'stroke-width': 1 });
    const rootHalo = el('circle', { cx: rootX, cy: rootY, r: 20, opacity: 0, fill: 'none', stroke: 'var(--teal)', 'stroke-width': 1 });
    packets.append(unaryPacket);
    svg.append(
      rootHalo,
      el('circle', { cx: rootX, cy: rootY, r: rootRadius, fill: color(rootField), stroke: '#687b70', 'stroke-width': .8, 'data-field': rootField }),
      el('text', { x: rootX, y: rootY + 1, 'dominant-baseline': 'middle', 'text-anchor': 'middle', 'font-size': 16, 'font-style': 'italic' }, 'i'),
      el('text', { x: rootX + 28, y: rootY - 17, class: 'recursion-svg-note' }, 'Effective field'),
      el('text', { x: rootX + 28, y: rootY + 5, 'font-size': 19 }, 'h(i) = ' + signed(rootField))
    );
    graph.replaceChildren(svg);
    drawing = { svg, branches: views, unaryLine, unaryPacket, rootHalo };
    play();
  }
  motion.addEventListener('change', () => { stop(); play(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else play(); });
  draw();
  new ResizeObserver(() => {
    if (Math.abs(graph.clientWidth - drawnWidth) < .5) return;
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(draw);
  }).observe(graph);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) play(); else stop();
  }, { threshold: .3 }).observe(graph);
})();
