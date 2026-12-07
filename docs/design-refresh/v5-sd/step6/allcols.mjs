import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND, parse } from '../hair7.mjs'
const [out,...ss]=process.argv.slice(2), L=[]
for (const s of ss) for (const d of ['SE','NE']) for (let k=0;k<26;k++) L.push({d,k,top:4,hair:+s,T:parse(CAND[+s][d])})
fs.writeFileSync(out, grid(L,26,4))
