const esbuild = require("esbuild");

function defaults(c) {
  return {
    entryPoints: ['lib/index.ts'],
    bundle: true,
    minify: true,
    outfile: `dist/${c.out}`,
    format: `${c.format}`,
    platform: "node",
    target: "node18",
  }
}

const arr = [{ out: 'index.cjs', format: 'cjs' }, { out: 'index.mjs', format: 'esm' }]

const promises = arr.map(c => {
  return esbuild.build(defaults(c))
});

Promise.all(promises).catch(console.error)
