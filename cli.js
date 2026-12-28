#!/usr/bin/env node
// Connects a stdio MCP client to the hosted byul.ai MCP server. Messages pass through unchanged,
// so tools, limits and protocol versions always match the server and this package rarely needs an update.
import { createInterface } from 'node:readline';

const TIMEOUT_MS = 60_000;
const DEFAULT_URL = 'https://data.byul.ai/mcp';

const fail = (message) => {
  console.error(`[byul-mcp] ${message}`);
  process.exit(1);
};

const key = process.env.BYUL_API_KEY?.trim();
if (!key) fail('BYUL_API_KEY is not set. Create a key at https://byul.ai/developers/dashboard and add it to the "env" of this server.');

let url;
try {
  url = new URL(process.env.BYUL_MCP_URL || DEFAULT_URL);
} catch {
  fail('BYUL_MCP_URL is not a valid URL.');
}
// The key is sent to this address, so plain http is only allowed on this computer.
if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) fail('BYUL_MCP_URL must use https.');

/** Set after initialize. Newer clients send the version with every request instead. */
let negotiatedVersion;
const running = new Map();

const write = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

/** Header values must be ASCII. Other text uses the base64 form from the MCP specification. */
const headerValue = (text) => (/^[\x21-\x7e]([\x20-\x7e]*[\x21-\x7e])?$/.test(text) ? text : `=?base64?${Buffer.from(text).toString('base64')}?=`);

function headersFor(message) {
  const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const perRequest = message.params?._meta?.['io.modelcontextprotocol/protocolVersion'];
  const version = perRequest ?? negotiatedVersion;
  if (version) headers['mcp-protocol-version'] = version;
  if (perRequest) {
    headers['mcp-method'] = message.method;
    const name = message.params.name ?? message.params.uri;
    if (typeof name === 'string') headers['mcp-name'] = headerValue(name);
  }
  return headers;
}

/** Reads the JSON-RPC messages from a JSON or an event stream response. */
async function* messagesFrom(response) {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const text = await response.text();
    if (text) yield JSON.parse(text);
    return;
  }
  const decoder = new TextDecoder();
  let buffer = '';
  const parse = (event) => event.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).replace(/^ /, '')).join('\n');
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop();
    for (const data of events.map(parse)) if (data) yield JSON.parse(data);
  }
  const rest = parse(buffer);
  if (rest) yield JSON.parse(rest);
}

async function forward(message) {
  const isRequest = message.id !== undefined && message.method !== undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`No response within ${TIMEOUT_MS / 1000} seconds.`)), TIMEOUT_MS);
  if (isRequest) running.set(message.id, controller);
  let answered = false;
  try {
    const response = await fetch(url, { method: 'POST', headers: headersFor(message), body: JSON.stringify(message), signal: controller.signal, redirect: 'error' });
    for await (const reply of messagesFrom(response)) {
      if (!isRequest) continue;
      // Errors raised before the request is read (for example an invalid key) come back with id null.
      if (reply.error && reply.id == null) reply.id = message.id;
      // The server explains how to send the key as a header. Here it comes from the environment.
      if (response.status === 401 && reply.error) reply.error.message += '. With @byul/mcp, set the key as BYUL_API_KEY in the "env" of this server and restart the app.';
      if (reply.id === message.id && reply.method === undefined) {
        answered = true;
        if (message.method === 'initialize') negotiatedVersion = reply.result?.protocolVersion;
      }
      write(reply);
    }
    if (isRequest && !answered) throw new Error(`The server answered with HTTP ${response.status} and no result.`);
  } catch (error) {
    if (!isRequest || answered || controller.signal.reason === 'cancelled') return;
    const reason = error instanceof SyntaxError ? 'The server sent a response that is not valid JSON.' : (error.cause?.message ?? error.message);
    write({ jsonrpc: '2.0', id: message.id, error: { code: -32000, message: `Could not get a response from ${url.host}: ${reason}` } });
  } finally {
    clearTimeout(timer);
    running.delete(message.id);
  }
}

// Requests may run side by side, but nothing is sent until initialize has been answered.
let ready = Promise.resolve();
createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'The message is not valid JSON.' } });
    return;
  }
  if (message.method === 'notifications/cancelled') {
    running.get(message.params?.requestId)?.abort('cancelled');
    return;
  }
  const sent = ready.then(() => forward(message));
  if (message.method === 'initialize') ready = sent;
});
