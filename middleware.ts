import { NextResponse } from 'next/server'
import { fetch_switch_mode } from './config.js'

export const config = {
  matcher: [
    '/api/trending/:path*',
    '/api/discover/:path*',
    '/api/search/:path*',
    '/api/person/:path*',
    '/api/images/:path*',
    '/api/trailer',
    '/api/more-like-this',
  ],
}

export function middleware() {
  if (fetch_switch_mode === 'csr') {
    return new NextResponse(null, { status: 404 })
  }
  return NextResponse.next()
}
