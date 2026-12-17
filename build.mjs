import { build, context } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('dist', {recursive:true});
copyFileSync('node_modules/phaser/dist/phaser.min.js','dist/phaser.min.js');
const options={
  entryPoints:['src/main.ts'], bundle:true, minify:true, target:'es2020',
  outfile:'dist/bundle.js', alias:{phaser:'./src/engine.cjs'}
};
if(process.argv.includes('--serve')){
  const ctx=await context(options);
  await ctx.watch();
  const {port}=await ctx.serve({servedir:'.',host:'127.0.0.1',port:8080});
  console.log('http://127.0.0.1:'+port);
}else await build(options);
