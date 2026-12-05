// Writes what Tex knows next to the function that answers for him, and prints
// the fingerprint of the result: the same one the published function reports,
// so it is easy to tell whether what is live matches what is here.
// Run with: npm run tex   (Node runs TypeScript directly from 22.18 on)
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildKnowledge, knowledgeModule } from '../src/tex/knowledge.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
writeFileSync(join(root, 'supabase/functions/ventriculos-tex/knowledge.ts'), knowledgeModule())
// Read only now, so it picks up the file that was just written.
const { fingerprint } = await import('../supabase/functions/ventriculos-tex/prompt.ts')
console.log(`tex knowledge ok (${buildKnowledge().length} characters), fingerprint ${await fingerprint()}`)
