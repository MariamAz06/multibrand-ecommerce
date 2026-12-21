const fs = require('fs')
const p =
  'C:/Users/user/.cursor/projects/c-Users-user-OneDrive-Bureau-projet/agent-transcripts/8c1b54d0-e756-4a23-8813-a58c9b578e5c/8c1b54d0-e756-4a23-8813-a58c9b578e5c.jsonl'
const lines = fs.readFileSync(p, 'utf8').trim().split('\n')
const l = JSON.parse(lines[130])
const t = l.message.content[0].text
const i = t.indexOf('### Phase 2')
console.log(t.slice(i, i + 2800))
