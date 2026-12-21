import { NextRequest, NextResponse } from 'next/server'

const ALLOWED_HOSTS = new Set([
  'localhost:3000',
  '127.0.0.1:3000',
  'yorwatch.vercel.app',
])

// ponytail: in-memory per-instance bucket. Leaks across Vercel cold starts and
// across concurrent lambda instances. Upgrade to Upstash/Redis if abuse persists.
const WINDOW_MS = 60_000
const MAX_REQ = 60
const buckets = new Map<string, { count: number; resetAt: number }>()

function clientIp(req: NextRequest): string {
  const xff = req.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return req.headers.get('x-real-ip') ?? 'unknown'
}

function hostOf(url: string | null): string | null {
  if (!url) return null
  try {
    return new URL(url).host
  } catch {
    return null
  }
}

export function checkOrigin(req: NextRequest): boolean {
  const originHost = hostOf(req.headers.get('origin'))
  const refererHost = hostOf(req.headers.get('referer'))
  const host = originHost ?? refererHost
  if (!host) return false
  return ALLOWED_HOSTS.has(host)
}

export function rateLimit(ip: string): boolean {
  const now = Date.now()
  const b = buckets.get(ip)
  if (!b || b.resetAt < now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  if (b.count >= MAX_REQ) return false
  b.count += 1
  return true
}

export function guard(req: NextRequest): NextResponse | null {
  if (!checkOrigin(req)) {
    return new NextResponse(null, { status: 403 })
  }
  if (!rateLimit(clientIp(req))) {
    return new NextResponse(JSON.stringify({ error: 'rate_limited' }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    })
  }
  return null
}

const KEY_RAW = process.env.API_ENC_KEY ?? process.env.API_ENC_KEY ?? ''
let cachedKey: CryptoKey | null = null

async function getKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey
  if (!KEY_RAW) throw new Error('API_ENC_KEY not set')
  const raw = new TextEncoder().encode(KEY_RAW.padEnd(32, '0').slice(0, 32))
  cachedKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
  return cachedKey
}

function b64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

export async function encryptJson(data: unknown): Promise<NextResponse> {
  const key = await getKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = new TextEncoder().encode(JSON.stringify(data))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)
  return NextResponse.json({ e: `${b64(iv)}.${b64(ciphertext)}` })
}
