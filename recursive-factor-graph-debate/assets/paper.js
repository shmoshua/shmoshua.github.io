/* Local KaTeX assets keep the mathematical text independent of a CDN. */
document.querySelectorAll('.article-section').forEach(section => {
  renderMathInElement(section, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false },
      { left: '$', right: '$', display: false }
    ],
    throwOnError: false,
    trust: false,
    output: 'htmlAndMathml'
  });
});

// Give equation numbers their own column; long formulas scroll independently.
document.querySelectorAll('.math-block').forEach(block => {
  const tag = block.querySelector('.katex-display > .katex > .katex-html > .katex-tag');
  if (!tag) return;
  const number = document.createElement('span');
  number.className = 'equation-number katex';
  number.setAttribute('aria-hidden', 'true'); // The number is already in MathML.
  number.append(tag);
  block.append(number);
});

// Include collapsed proofs in print, then restore the reader's disclosure state.
let proofsOpenedForPrint = [];
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('.proof-disclosure:not([open])').forEach(proof => {
    proofsOpenedForPrint.push(proof);
    proof.open = true;
  });
});
window.addEventListener('afterprint', () => {
  proofsOpenedForPrint.forEach(proof => { proof.open = false; });
  proofsOpenedForPrint = [];
});
