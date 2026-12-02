import React from './wp-element-react.js';
export function createRoot(container) {
  const element = window.wp.element;
  if (typeof element.createRoot === 'function') return element.createRoot(container);
  if (typeof element.render === 'function') return { render: (node) => element.render(node, container), unmount: () => element.unmountComponentAtNode && element.unmountComponentAtNode(container) };
  throw new Error('This WordPress version does not expose a React root renderer.');
}
