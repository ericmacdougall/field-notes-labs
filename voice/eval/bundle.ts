// Maintainer tool. Generate the self-contained classic script using the same logic as the tests.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
const src=readFileSync(new URL('release.ts',import.meta.url),'utf8')
const js=stripTypeScriptTypes(src,{mode:'strip'}).replace(/^export\s+/gm,'')
const view=readFileSync(new URL('view.js',import.meta.url),'utf8')
mkdirSync(new URL('../web/after-the-call/',import.meta.url),{recursive:true})
writeFileSync(new URL('../web/after-the-call/eval.js',import.meta.url),
  "// Generated from the delivery release lab. No remote requests.\n;(()=>{\n'use strict'\nif(customElements.get('release-bench'))return\n"+js+'\n'+view+'\n})()\n')

