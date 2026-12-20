// The Node markup tests import components with side-effect stylesheets.
// Resolve the files normally. Next.js compiles their contents at build time.
const { registerHooks } = require('node:module');
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css') && !url.endsWith('.module.css')) {
      return { format: 'commonjs', source: '', shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
