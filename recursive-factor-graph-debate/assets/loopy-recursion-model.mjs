// The illustrated messages are exact child-state fields, not loopy-BP iterates.
export const vertices = [
  { id: 0, symbol: 'i', index: null, x: .48, level: 0, theta: .18 },
  { id: 1, symbol: 'j', index: 1, x: .04, level: 1, theta: -.48 },
  { id: 2, symbol: 'j', index: 2, x: .25, level: 1, theta: .18 },
  { id: 3, symbol: 'j', index: 3, x: .48, level: 1, theta: .42 },
  { id: 4, symbol: 'j', index: 4, x: .74, level: 1, theta: .30 },
  { id: 5, symbol: 'j', index: 5, x: .96, level: 1, theta: -.15 },
  { id: 6, symbol: 'k', index: 1, x: .02, level: 2, theta: .65 },
  { id: 7, symbol: 'k', index: 2, x: .22, level: 2, theta: -.55 },
  { id: 8, symbol: 'k', index: 3, x: .40, level: 2, theta: .85 },
  { id: 9, symbol: 'k', index: 4, x: .59, level: 2, theta: -.25 },
  { id: 10, symbol: 'k', index: 5, x: .78, level: 2, theta: .35 },
  { id: 11, symbol: 'k', index: 6, x: .98, level: 2, theta: -.40 }
];

// psi_ab(s,t) = J st + aBias s + bBias t; labels inherit the id order.
export const edges = [
  [0, 1, .75, .04, .10], [0, 2, .90, -.06, .14],
  [0, 3, .55, .03, -.10], [0, 4, .80, .08, -.08],
  [0, 5, .60, -.04, .05],
  [1, 6, .42, .02, .05], [2, 7, .55, -.04, .02],
  [3, 8, .65, .05, -.04], [3, 9, -.40, .04, .02],
  [4, 10, .48, .06, -.05], [5, 11, .50, -.03, .08],
  [2, 3, .46, .04, -.02], [3, 4, .40, -.02, .03],
  [7, 8, .38, .02, -.04]
].map(([a, b, J, aBias, bBias]) => ({ a, b, J, aBias, bBias, id: `${a}-${b}` }));

export const survivingEdges = state => edges.filter(edge => state.alive.includes(edge.a) && state.alive.includes(edge.b));
export const neighbors = (state, target) => survivingEdges(state)
  .filter(edge => edge.a === target || edge.b === target)
  .map(edge => edge.a === target ? edge.b : edge.a).sort((a, b) => a - b);

export function childState(state, target, chosen) {
  const theta = [...state.theta];
  const adjacent = neighbors(state, target);
  if (!adjacent.includes(chosen)) throw new Error('The chosen vertex must be a current neighbor.');
  for (const neighbor of adjacent) {
    if (neighbor === chosen) continue;
    const edge = edges.find(edge => (edge.a === target && edge.b === neighbor) || (edge.b === target && edge.a === neighbor));
    const neighborBias = edge.a === neighbor ? edge.aBias : edge.bBias;
    theta[neighbor] += neighborBias + (neighbor < chosen ? 1 : -1) * edge.J;
  }
  return { alive: state.alive.filter(id => id !== target), theta };
}

// Exact enumeration is small here (12 vertices), and avoids assigning one
// common cavity distribution to neighbors that require different child states.
export function effectiveField(state, target) {
  const localEdges = survivingEdges(state);
  const spins = [];
  const logAdd = (a, b) => a === -Infinity ? b : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));
  let plus = -Infinity, minus = -Infinity;
  for (let bits = 0; bits < 2 ** state.alive.length; bits++) {
    let energy = 0;
    state.alive.forEach((id, index) => {
      spins[id] = (bits >> index & 1) ? 1 : -1;
      energy += state.theta[id] * spins[id];
    });
    for (const edge of localEdges) {
      energy += edge.J * spins[edge.a] * spins[edge.b] + edge.aBias * spins[edge.a] + edge.bBias * spins[edge.b];
    }
    if (spins[target] === 1) plus = logAdd(plus, energy);
    else minus = logAdd(minus, energy);
  }
  return .5 * (plus - minus);
}

export function messageSteps(edge, receiver, field) {
  const receiverBias = edge.a === receiver ? edge.aBias : edge.bBias;
  const senderBias = edge.a === receiver ? edge.bBias : edge.aBias;
  const shifted = field + senderBias;
  const coupled = Math.atanh(Math.tanh(edge.J) * Math.tanh(shifted));
  return [field, shifted, coupled, receiverBias + coupled];
}

function makeRound(state, target) {
  const messages = neighbors(state, target).map(sender => {
    const edge = edges.find(edge => (edge.a === target && edge.b === sender) || (edge.b === target && edge.a === sender));
    const field = effectiveField(childState(state, target, sender), sender);
    return { sender, edge, field, steps: messageSteps(edge, target, field) };
  });
  return { target, state, messages, field: effectiveField(state, target) };
}

export function makeScenario() {
  const initial = { alive: vertices.map(vertex => vertex.id), theta: vertices.map(vertex => vertex.theta) };
  const selected = 3;
  const next = childState(initial, 0, selected);
  return {
    initial, next, selected,
    rounds: [makeRound(initial, 0), makeRound(next, selected)],
    updates: neighbors(initial, 0).filter(id => id !== selected)
      .map(id => ({ id, delta: next.theta[id] - initial.theta[id] }))
  };
}
