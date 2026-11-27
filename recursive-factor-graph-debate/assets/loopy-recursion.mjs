import { vertices, edges, makeScenario } from './loopy-recursion-model.mjs';

const graph = document.getElementById('loopy-recursion-graph');
if (graph) {
  const scenario = makeScenario();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const cycle = 12000;
  let view, frame = 0, resizeFrame = 0, visible = false, elapsed = 0, previous = 0, drawnWidth = 0;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const signed = value => (value < -.005 ? '−' : '+') + Math.abs(value).toFixed(2);
  const color = value => {
    const neutral = [227, 230, 220], end = value < 0 ? [157, 125, 152] : [60, 129, 120];
    const t = Math.min(1, Math.abs(value) / 2);
    return `rgb(${neutral.map((c, i) => Math.round(mix(c, end[i], t))).join(',')})`;
  };
  const el = (tag, attrs = {}, text) => {
    const element = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const set = (element, attrs) => Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
  const point = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
  const lineAttrs = (a, b) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  const edgeEnds = (a, b, ra = 13, rb = 13) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return [point(a, b, ra / length), point(a, b, 1 - rb / length)];
  };
  const nodeLabel = (vertex, p, size = 13) => {
    const isRoot = vertex.id === 0;
    const label = el('text', { x: p.x + (isRoot ? 0 : 1), y: p.y + (isRoot ? 0 : -1), 'text-anchor': 'middle', 'dominant-baseline': isRoot ? 'central' : 'middle', 'font-size': size });
    label.append(el('tspan', { 'font-style': 'italic' }, vertex.symbol));
    if (vertex.index !== null) label.append(el('tspan', { 'baseline-shift': 'sub', 'font-size': 8.5 }, vertex.index));
    return label;
  };

  function draw() {
    cancelAnimationFrame(frame); frame = 0; previous = 0;
    drawnWidth = graph.clientWidth;
    const width = Math.max(300, drawnWidth), height = 332;
    const positions = vertices.map(vertex => ({ x: 24 + vertex.x * (width - 48), y: [45, 163, 285][vertex.level] }));
    const svg = el('svg', {
      viewBox: `0 0 ${width} ${height}`, width, height, role: 'img',
      'aria-label': 'A two-level graph with cycles. Messages reach i; j subscript 3 is selected. Vertex i and all its incident edges disappear. Unchosen edge factors are absorbed into unary fields. Messages then reach j subscript 3 from j subscript 2, j subscript 4, k subscript 3, and k subscript 4.'
    });
    const scene = el('g'), lines = el('g'), factors = el('g'), unary = el('g'), nodes = el('g'), packets = el('g'), annotations = el('g');
    scene.append(lines, factors, unary, nodes, packets, annotations);
    svg.append(scene);
    const edgeViews = new Map();
    edges.forEach(edge => {
      const [a, b] = edgeEnds(positions[edge.a], positions[edge.b], edge.a === 0 ? 16 : 13, 13);
      const factorAt = point(a, b, .53);
      const line = el('line', { ...lineAttrs(a, b), stroke: '#bbc7bf', 'stroke-width': 1.5, 'data-edge': edge.id });
      const factor = el('rect', { x: factorAt.x - 4, y: factorAt.y - 4, width: 8, height: 8, rx: .6, fill: 'var(--paper)', stroke: '#a0afa3', 'stroke-width': .85 });
      lines.append(line); factors.append(factor);
      edgeViews.set(edge.id, { edge, a, b, factorAt, line, factor });
    });
    const nodeViews = vertices.map(vertex => {
      const p = positions[vertex.id];
      const group = el('g', { 'data-vertex': vertex.id });
      const circle = el('circle', { cx: p.x, cy: p.y, r: vertex.id === 0 ? 16 : 13, fill: color(vertex.theta), stroke: '#687b7070', 'stroke-width': .8 });
      const value = el('text', { x: p.x, y: p.y + 29, 'text-anchor': 'middle', class: 'loop-value loop-legible' }, signed(vertex.theta));
      // Values are local fields throughout; the separately labelled readout is effective.
      group.append(circle, nodeLabel(vertex, p, vertex.id === 0 ? 16 : 13));
      if (vertex.id !== 0) group.append(value);
      nodes.append(group);
      const pulse = el('circle', { cx: p.x, cy: p.y, r: 17, fill: 'none', stroke: 'var(--teal)', 'stroke-width': 1, opacity: 0 });
      annotations.append(pulse);
      let unaryView;
      if (vertex.level <= 1) {
        const offset = vertex.id === 0 ? -74 : vertex.id <= 3 ? -20 : 20;
        const q = { x: p.x + offset, y: p.y - (vertex.id === 0 ? 25 : 26) };
        const [from, to] = edgeEnds(q, p, 4, vertex.id === 0 ? 16 : 13);
        const g = el('g');
        const connection = el('line', { ...lineAttrs(from, to), stroke: '#aab8ae', 'stroke-width': 1 });
        const square = el('rect', { x: q.x - 4, y: q.y - 4, width: 8, height: 8, rx: .6, fill: color(vertex.theta), stroke: '#869b8b', 'stroke-width': .7 });
        const delta = el('text', { x: p.x, y: p.y - 44, class: 'loop-delta loop-legible', 'text-anchor': 'middle', opacity: 0 });
        g.append(connection, square, delta); unary.append(g);
        if (vertex.id === 0) g.append(el('text', { x: q.x - 8, y: q.y - 9, class: 'loop-value' }, `θ(i) = ${signed(vertex.theta)}`));
        unaryView = { group: g, square, delta };
      }
      return { group, circle, value, pulse, unary: unaryView };
    });

    const roundViews = scenario.rounds.map((round, index) => {
      const messageViews = round.messages.map(message => {
        const edgeView = edgeViews.get(message.edge.id);
        const [from, to] = edgeEnds(positions[message.sender], positions[round.target], 13, round.target === 0 ? 16 : 13);
        const packet = el('circle', { r: 4.5, opacity: 0, stroke: 'var(--paper)', 'stroke-width': 1.2 });
        const value = el('text', { x: edgeView.factorAt.x, y: edgeView.factorAt.y - 13, 'text-anchor': 'middle', class: 'loop-value loop-legible', opacity: 0 }, signed(message.steps[3]));
        packets.append(packet); annotations.append(value);
        return { ...message, from, to, packet, value };
      });
      const p = positions[round.target];
      const readout = el('g', { opacity: index === 0 ? 1 : 0, 'data-effective-field': round.target });
      const readoutX = index === 0 ? Math.min(width - 105, p.x + 29) : p.x + 38;
      const readoutY = p.y - (index === 0 ? 0 : 44);
      const readoutAnchor = index === 0 ? 'start' : 'middle';
      readout.append(
        el('text', { x: readoutX, y: readoutY - 16, 'text-anchor': readoutAnchor, class: 'loop-note' }, 'Effective field'),
        el('text', { x: readoutX, y: readoutY + 5, 'text-anchor': readoutAnchor, 'font-size': width < 480 ? 16 : 19, class: 'loop-legible' }, `${index === 0 ? 'h(i)' : 'h(j₃)'} = ${signed(round.field)}`)
      );
      const halo = el('circle', { cx: p.x, cy: p.y, r: index === 0 ? 21 : 19, fill: 'none', stroke: 'var(--teal)', 'stroke-width': 1, opacity: 0 });
      annotations.append(halo, readout);
      return { messageViews, readout, halo };
    });
    const challenge = el('circle', { r: 3.2, fill: 'var(--teal)', opacity: 0 });
    packets.append(challenge);
    graph.replaceChildren(svg);
    view = { svg, scene, positions, edgeViews, nodeViews, roundViews, challenge };
    paint(motion.matches ? 9400 : elapsed % cycle);
    play();
  }

  function paint(time) {
    const absorption = smooth((time - 4500) / 1800);
    const childRound = smooth((time - 6400) / 500);
    const selection = smooth((time - 3400) / 700);
    const reset = smooth((time - 11100) / 800);
    const activeRound = time < 6400 ? 0 : 1;
    const phase = time < 3400 ? 'root-messages' : time < 4500 ? 'choose' : time < 6400 ? 'absorb' : time < 11100 ? 'child-messages' : 'reset';
    view.svg.dataset.phase = phase;
    view.svg.dataset.round = activeRound;
    view.svg.dataset.elapsed = Math.round(time);
    view.svg.dataset.removedVertex = absorption === 1 ? '0' : '';
    set(view.scene, { opacity: smooth(time / 260) * (1 - reset) });

    view.edgeViews.forEach(edgeView => {
      const { edge, a, b, factorAt, line, factor } = edgeView;
      if (edge.a === 0) {
        if (edge.b === scenario.selected) {
          // The selected edge is removed too, but contributes no new unary factor.
          set(line, { ...lineAttrs(a, point(a, b, 1 - absorption)), opacity: 1 - absorption, stroke: selection > .1 ? '#5b9182' : '#bbc7bf', 'stroke-width': 1.5 + selection * .7 });
          set(factor, { x: factorAt.x - 4, y: factorAt.y - 4, opacity: 1 - absorption });
        } else {
          const local = smooth((time - 4500 - (edge.b % 3) * 80) / 1500);
          const front = point(a, b, local);
          const movingFactor = point(factorAt, b, local);
          set(line, { ...lineAttrs(front, b), opacity: local < 1 ? 1 : 0, stroke: '#92aa9c', 'stroke-width': 1.7 });
          set(factor, { x: movingFactor.x - 4, y: movingFactor.y - 4, fill: time < 4500 ? 'var(--paper)' : color(scenario.next.theta[edge.b] - scenario.initial.theta[edge.b]), opacity: 1 - smooth((local - .86) / .14) });
        }
      } else {
        const nextActive = edge.a === scenario.selected || edge.b === scenario.selected;
        const sideways = vertices[edge.a].level === vertices[edge.b].level;
        const disconnected = [1, 5].includes(edge.a);
        const opacity = mix(sideways ? 1 : .8, nextActive ? 1 : disconnected ? .35 : .65, childRound);
        set(line, { ...lineAttrs(a, b), opacity, stroke: nextActive && childRound > .5 ? '#9bb4a7' : sideways ? '#a4b9aa' : '#bbc7bf', 'stroke-width': nextActive && childRound > .5 ? 1.8 : 1.5 });
        set(factor, { x: factorAt.x - 4, y: factorAt.y - 4, opacity, fill: 'var(--paper)' });
      }
    });

    view.nodeViews.forEach((nodeView, id) => {
      const update = scenario.updates.find(update => update.id === id);
      const travel = update ? clamp((time - 4500 - (id % 3) * 80) / 1500) : 0;
      const arrival = smooth((travel - .65) / .35);
      const theta = scenario.initial.theta[id] + (update ? update.delta * arrival : 0);
      const disconnected = [1, 5, 6, 11].includes(id);
      const opacity = id === 0 ? 1 - absorption : disconnected ? mix(1, .45, childRound) : 1;
      set(nodeView.group, { opacity });
      set(nodeView.circle, { fill: color(theta), 'data-local-field': theta.toFixed(5) });
      nodeView.value.textContent = signed(theta);
      if (nodeView.unary) {
        set(nodeView.unary.group, { opacity: id === 0 ? 1 - absorption : opacity });
        set(nodeView.unary.square, { fill: color(theta), 'stroke-width': .7 + Math.sin(arrival * Math.PI) * 1.2 });
        if (update) {
          nodeView.unary.delta.textContent = signed(update.delta);
          set(nodeView.unary.delta, { opacity: arrival * (1 - smooth((time - 7000) / 650)), fill: color(update.delta * 2) });
        }
      }
      const impact = update ? clamp((travel - .65) / .35) : 0;
      set(nodeView.pulse, { r: 15 + impact * 13, opacity: Math.sin(impact * Math.PI) * .65, stroke: color(theta * 2) });
    });

    view.roundViews.forEach((roundView, index) => {
      const start = index === 0 ? 600 : 6900;
      const roundOpacity = index === 0 ? 1 - smooth((time - 3400) / 900) : childRound;
      roundView.messageViews.forEach((message, messageIndex) => {
        const progress = (time - start - messageIndex * 130) / 1550;
        const phaseInFactor = clamp((progress - .37) / .23) * 3;
        const step = Math.floor(phaseInFactor), blend = phaseInFactor - step;
        const field = mix(message.steps[step], message.steps[Math.min(3, step + 1)], blend);
        const location = point(message.from, message.to, clamp(progress));
        const packetOpacity = progress > 0 && progress < 1 ? Math.min(1, progress * 12, (1 - progress) * 12) * roundOpacity : 0;
        set(message.packet, { cx: location.x, cy: location.y, fill: color(field), opacity: packetOpacity });
        set(message.value, { opacity: smooth((progress - .45) / .2) * roundOpacity });
      });
      const arrived = smooth((time - start - 1750) / 650);
      set(roundView.readout, { opacity: arrived * (index === 0 ? 1 - absorption : childRound) });
      const halo = index === 0 ? (1 - absorption) * (.25 + .35 * Math.sin(arrived * Math.PI)) : selection * (.5 + .2 * Math.sin(arrived * Math.PI));
      set(roundView.halo, { opacity: halo, r: index === 0 ? 21 + Math.sin(arrived * Math.PI) * 3 : 18 + selection * 3 });
    });

    const challengeProgress = (time - 3750) / 600;
    const challengePoint = point(view.positions[0], view.positions[scenario.selected], clamp(challengeProgress));
    set(view.challenge, { cx: challengePoint.x, cy: challengePoint.y, opacity: challengeProgress > 0 && challengeProgress < 1 ? Math.sin(challengeProgress * Math.PI) : 0 });
  }

  function stop() {
    cancelAnimationFrame(frame); frame = 0; previous = 0;
  }
  function play() {
    if (frame || !view || !visible || document.hidden || motion.matches) return;
    const tick = now => {
      if (previous) elapsed += Math.min(80, now - previous);
      previous = now;
      paint(elapsed % cycle);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  motion.addEventListener('change', () => {
    stop(); paint(motion.matches ? 9400 : elapsed % cycle); play();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else play(); });
  draw();
  new ResizeObserver(() => {
    if (Math.abs(graph.clientWidth - drawnWidth) < .5) return;
    cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(draw);
  }).observe(graph);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) play(); else stop();
  }, { threshold: .2 }).observe(graph);
}
