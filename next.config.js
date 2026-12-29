/**
 * Proxy the agent's API through Next so the browser only ever talks to one origin.
 *
 * Without this the page would fetch http://localhost:8010 directly, which is a
 * cross-origin request: the backend would need CORS headers, and the streaming
 * endpoint would need them on the stream too. Rewriting instead keeps every
 * request same-origin, so /api/agent/ask is an ordinary POST and EventSource
 * needs no special case.
 *
 * AGENT_API matches api_port in backend/app/config.py (8010, because 8000 is
 * taken on this machine by an unrelated service). Change both or neither.
 */
const AGENT_API = process.env.AGENT_API || 'http://localhost:8010';

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [{ source: '/api/agent/:path*', destination: `${AGENT_API}/:path*` }];
  },
};

module.exports = nextConfig;
