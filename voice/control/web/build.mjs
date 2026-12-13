import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const source=readFileSync(new URL('../src/story.ts',import.meta.url),'utf8');
const model=stripTypeScriptTypes(source,{mode:'strip'}).replace(/^export /gm,'');
const view=readFileSync(new URL('view.js',import.meta.url),'utf8');
writeFileSync(new URL('../../web/after-the-call/control.js',import.meta.url),
  '/* Generated from calls-plus/control/src/story.ts and control/web/view.js. */\n(()=>{\n"use strict";\n'+model+'\n'+view+'\n})();\n');
