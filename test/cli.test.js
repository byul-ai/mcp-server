import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../cli.js', import.meta.url));
let server;
let url;
const seen = [];

before(async () => {
  server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = JSON.parse(text);
    seen.push({ headers: req.headers, body });
    const json = (status, value) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
    if (req.headers.authorization !== 'Bearer good') return json(401, { jsonrpc: '2.0', error: { code: -32000, message: 'The API key is not valid.' }, id: null });
    if (body.id === undefined) return res.writeHead(202).end();
    if (body.method === 'initialize') return json(200, { jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-11-25' } });
    if (body.method === 'stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const event = `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { text: '뉴스' } })}\r\n\r\n`;
      const bytes = Buffer.from(event);
      const cut = bytes.indexOf(Buffer.from('뉴')) + 1;
      res.write(bytes.subarray(0, cut));
      return setTimeout(() => res.end(bytes.subarray(cut)), 30);
    }
    if (body.method === 'html') return res.writeHead(502, { 'content-type': 'text/html' }).end('<html>');
    if (body.method === 'slow') return setTimeout(() => json(200, { jsonrpc: '2.0', id: body.id, result: {} }), 400);
    return json(200, { jsonrpc: '2.0', id: body.id, result: { ok: true } });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  // Node.js 18 runs a top-level after() only at exit, so the server must not keep the process alive.
  server.unref();
  url = `http://127.0.0.1:${server.address().port}/mcp`;
});

function run(messages, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI], { env: { PATH: process.env.PATH, BYUL_API_KEY: 'good', BYUL_MCP_URL: url, ...env } });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => { err += chunk; });
    child.on('close', (code) => resolve({ code, err, replies: out.split('\n').filter(Boolean).map((line) => JSON.parse(line)) }));
    child.stdin.on('error', () => {});
    child.stdin.end(messages.map((message) => (typeof message === 'string' ? message : JSON.stringify(message))).join('\n'));
  });
}
const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });

test('sends the negotiated version after initialize and stays silent for notifications', async () => {
  seen.length = 0;
  const { code, replies } = await run([request(1, 'initialize', {}), { jsonrpc: '2.0', method: 'notifications/initialized' }, request(2, 'tools/list')]);
  assert.equal(code, 0);
  assert.deepEqual(replies.map((reply) => reply.id), [1, 2]);
  assert.equal(seen[0].headers['mcp-protocol-version'], undefined);
  assert.equal(seen.find((item) => item.body.id === 2).headers['mcp-protocol-version'], '2025-11-25');
});

test('adds the routing headers for clients that send the version with every request', async () => {
  seen.length = 0;
  await run([request(1, 'tools/call', { name: 'get_usage', _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } })]);
  const { headers } = seen[0];
  assert.deepEqual([headers['mcp-protocol-version'], headers['mcp-method'], headers['mcp-name']], ['2026-07-28', 'tools/call', 'get_usage']);
});

test('reads event streams, even when a character is split between chunks', async () => {
  const { replies } = await run([request('a', 'stream')]);
  assert.deepEqual(replies, [{ jsonrpc: '2.0', id: 'a', result: { text: '뉴스' } }]);
});

test('returns an invalid key error with the id of the request', async () => {
  const { replies } = await run([request(7, 'initialize', {})], { BYUL_API_KEY: 'bad' });
  assert.equal(replies[0].id, 7);
  assert.match(replies[0].error.message, /not valid.*BYUL_API_KEY/);
});

test('answers when the server is down, sends HTML or the input is not JSON', async () => {
  const down = await run([request(1, 'tools/list')], { BYUL_MCP_URL: 'http://127.0.0.1:1/mcp' });
  assert.equal(down.replies[0].id, 1);
  assert.match(down.replies[0].error.message, /127\.0\.0\.1:1/);
  const html = await run([request(2, 'html')]);
  assert.match(html.replies[0].error.message, /not valid JSON/);
  const broken = await run(['{oops']);
  assert.equal(broken.replies[0].error.code, -32700);
});

test('does not answer a cancelled request', async () => {
  const child = spawn(process.execPath, [CLI], { env: { PATH: process.env.PATH, BYUL_API_KEY: 'good', BYUL_MCP_URL: url } });
  let out = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  child.stdin.write(`${JSON.stringify(request(1, 'slow'))}\n`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  child.stdin.end(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } })}\n`);
  await new Promise((resolve) => child.on('close', resolve));
  assert.equal(out, '');
});

test('stops with a clear message without a key, and never sends the key over plain http', async () => {
  const missing = await run([], { BYUL_API_KEY: '' });
  assert.equal(missing.code, 1);
  assert.match(missing.err, /byul\.ai\/developers\/dashboard/);
  const http = await run([], { BYUL_MCP_URL: 'http://example.com/mcp' });
  assert.equal(http.code, 1);
  assert.match(http.err, /https/);
});
