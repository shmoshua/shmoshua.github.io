// The zero-field T_{3,5} construction in Theorem 4.3. Errors are effective fields.
export function makeDilutionExample() {
  const degree = 3, depth = 5, rho = 1.6, tolerance = .05;
  const coupling = Math.atanh(rho / (degree - 1));
  const errors = [.6];
  for (let round = 0; round < depth; round++) {
    const children = round === 0 ? degree : degree - 1;
    const argument = Math.tanh(errors[round] / children) / Math.tanh(coupling);
    if (argument >= 1) throw new RangeError('The child announcement is outside the inverse-message domain.');
    errors.push(Math.atanh(argument));
  }

  const nodes = [{ id: 0, parent: null, depth: 0, children: [] }];
  const levels = [[0]];
  for (let round = 1; round <= depth; round++) {
    const level = [];
    for (const parent of levels[round - 1]) {
      const count = round === 1 ? degree : degree - 1;
      for (let child = 0; child < count; child++) {
        const id = nodes.length;
        nodes.push({ id, parent, depth: round, children: [] });
        nodes[parent].children.push(id);
        level.push(id);
      }
    }
    levels.push(level);
  }
  // One possible sequence of Bob's choices; every branch has the same errors.
  const choices = [1, 0, 1, 0, 1], path = [0];
  for (const choice of choices) path.push(nodes[path.at(-1)].children[choice]);
  return { degree, depth, rho, tolerance, coupling, errors, nodes, levels, path };
}
