const fs=require('node:fs')
const esbuild=require('esbuild')
const js=fs.readFileSync('reader.js','utf8')
const result=esbuild.transformSync('const R=('+js+')',{minify:true,target:'es2020'})
const fn=result.code.trim().replace(/^const R=/,'').replace(/;$/,'')
if(!fn.includes('function'))throw Error(fn.slice(0,100))
// Keep existing demonstration artwork/audio unchanged. The compact reader is built separately.
fs.writeFileSync('reader-min.js','// Generated compact reader; see reader.js.\nwindow.readerMin='+JSON.stringify(fn)+';\n')
