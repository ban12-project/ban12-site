import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { showBanknote } from '../banknote';

// Keep the original out of public/ and the page payload. Only serve it with its preview or approved page.
export function GET() {
  if (!showBanknote) return new Response(null, { status: 404 });
  return new Response(readFileSync(join(process.cwd(), 'docs/ten-yuan.webp')), {
    headers: { 'Content-Type': 'image/webp', 'X-Robots-Tag': 'noindex' },
  });
}
