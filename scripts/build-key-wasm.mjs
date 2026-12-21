// Generates public/key.wasm holding the raw 32-byte AES-GCM key.
// Uses a pre-compiled WASM template; last 32 bytes are the key payload.
// ponytail: obfuscation only — the key leaves WASM the moment JS calls it.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv() {
  for (const name of ['.env.local', '.env']) {
    const p = join(ROOT, name)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
}
loadEnv()

const raw = process.env.API_ENC_KEY ?? ''
if (!raw) {
  console.error('[key-wasm] API_ENC_KEY not set, skipping')
  process.exit(0)
}
const keyBytes = new TextEncoder().encode(raw.padEnd(32, '0').slice(0, 32))

// Pre-compiled WASM (from `wat2wasm`) for:
//   (module
//     (memory (export "memory") 1)
//     (data (i32.const 0) "<32 zero bytes>")
//     (func (export "keyPtr") (result i32) i32.const 0)
//     (func (export "keyLen") (result i32) i32.const 32))
// Last 32 bytes of this blob are the data-segment payload — overwrite them.
const TEMPLATE_HEX =
  '0061736d010000000105016000017f03030200000503010001071c03066d656d6f' +
  '72790200066b65795074720000066b65794c656e00010a0b02040041000b040041' +
  '200b0b26010041000b20' +
  '0000000000000000000000000000000000000000000000000000000000000000'
const template = Buffer.from(TEMPLATE_HEX.replace(/\s/g, ''), 'hex')

if (template.length !== 108) {
  console.error(`[key-wasm] template is ${template.length} bytes, expected 108`)
  process.exit(1)
}

const wasm = Buffer.from(template)
keyBytes.forEach((b, i) => { wasm[wasm.length - 32 + i] = b })

// Sanity: must compile and export the right functions
const mod = await WebAssembly.compile(wasm)
const instance = await WebAssembly.instantiate(mod, {})
const ptr = instance.exports.keyPtr()
const len = instance.exports.keyLen()
const mem = new Uint8Array(instance.exports.memory.buffer, ptr, len)
for (let i = 0; i < 32; i++) {
  if (mem[i] !== keyBytes[i]) {
    console.error(`[key-wasm] byte ${i} mismatch: ${mem[i]} vs ${keyBytes[i]}`)
    process.exit(1)
  }
}

const outDir = join(ROOT, 'public')
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'key.wasm'), wasm)
console.log(`[key-wasm] wrote public/key.wasm (${wasm.length} bytes)`)
