// Cache the promise, not the resolved key — dedupes concurrent callers.
// Stashed on window so sibling module copies (chunk splitting) share it.
declare global {
  interface Window { __keyPromise?: Promise<CryptoKey> }
}

function getKey(): Promise<CryptoKey> {
  const g = globalThis as typeof globalThis & { __keyPromise?: Promise<CryptoKey> }
  if (g.__keyPromise) return g.__keyPromise
  g.__keyPromise = (async () => {
    const res = await fetch('/key.wasm')
    if (!res.ok) throw new Error('key.wasm missing')
    const bytes = await res.arrayBuffer()
    const { instance } = await WebAssembly.instantiate(bytes, {})
    const mem = instance.exports.memory as WebAssembly.Memory
    const ptr = (instance.exports.keyPtr as CallableFunction)() as number
    const len = (instance.exports.keyLen as CallableFunction)() as number
    const raw = new Uint8Array(mem.buffer, ptr, len).slice()
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  })()
  return g.__keyPromise
}

function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s)
  const buf = new ArrayBuffer(bin.length)
  const out = new Uint8Array(buf)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function decryptPayload<T>(e: string): Promise<T> {
  const [ivB64, ctB64] = e.split('.')
  const key = await getKey()
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(ivB64) },
    key,
    fromB64(ctB64),
  )
  return JSON.parse(new TextDecoder().decode(plaintext))
}

export async function fetchApi<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) throw new Error(`API ${res.status}`)
  const body = await res.json()
  if (body && typeof body === 'object' && typeof body.e === 'string') {
    return decryptPayload<T>(body.e)
  }
  return body as T
}
