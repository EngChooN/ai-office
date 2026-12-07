import fs from 'node:fs'
import { grid } from '../look4.mjs'
const L=[{d:'NE',k:0,top:4}]
for (let s=0;s<8;s++) L.push({d:'NE',k:0,top:4,hair:s})
fs.writeFileSync(process.argv[2], grid(L,9,8))
