const {render,wav}=require('./samples.js')
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto')
const dir=process.argv[2]||'audio'
fs.mkdirSync(dir,{recursive:true})
for(const mode of ['unchecked','clear','fenced']){
  const {pcm,...report}=render(mode)
  const bytes=wav(pcm)
  const file=path.join(dir,mode+'.wav')
  if(fs.existsSync(file)&&!fs.readFileSync(file).equals(bytes))throw Error('Refusing to replace a different file '+file)
  fs.writeFileSync(file,bytes)
  console.log(JSON.stringify({file,...report,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}))
}

