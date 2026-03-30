import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimit = new Map<string, { count: number, resetTime: number }>();

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/reset-password')) {
    const ip = request.ip || 'anonymous';
    const now = Date.now();
    const limit = rateLimit.get(ip) || { count: 0, resetTime: now + 60000 };

    if (now > limit.resetTime) {
      limit.count = 0;
      limit.resetTime = now + 60000;
    }

    if (limit.count >= 5) {
      return new NextResponse('Too many requests', { status: 429 });
    }

    limit.count++;
    rateLimit.set(ip, limit);
  }
  return NextResponse.next();
}
