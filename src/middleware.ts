import { NextRequest } from 'next/server'
import { guard } from '@/lib/api-guard'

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

export function middleware(req: NextRequest) {
  const blocked = guard(req)
  if (blocked) return blocked
}
