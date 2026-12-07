import fs from 'node:fs'
import { grid } from '../look4.mjs'
const L=[]
for (const h of [1,2,3]) for (const d of ['SE','NE']) for (let s=0;s<8;s++) L.push({d,k:0,top:4,hair:s,head:h})
fs.writeFileSync(process.argv[2], grid(L,16,5))
