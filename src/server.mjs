import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { EvidenceStore } from './evidence-store.mjs';
import { decideVendorPayment, normalizeVendorRequest } from './policy.mjs';
import { createTelegraphClient } from './telegraph.mjs';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const publicRoot = resolve(projectRoot, 'public');
const config = await loadConfig({ cwd: projectRoot });
const evidenceStore = new EvidenceStore(config.dataDir);
const telegraph = config.evmPrivateKey
  ? createTelegraphClient(config)
  : null;

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(`${JSON.stringify(body)}\n`);
}

async function readJsonBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 64 * 1024) {
      const error = new Error('Request body exceeds 64 KiB.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/status') {
    const recent = await evidenceStore.recent(100);
    sendJson(response, 200, {
      service: 'VendorPay Guard',
      mode: telegraph ? 'live' : 'configuration-required',
      payer: telegraph?.address ?? null,
      paymentNetwork: config.paymentNetwork,
      paymentNetworkName: config.paymentNetworkName,
      paymentScheme: config.paymentScheme,
      nodeUrl: config.nodeUrl,
      maxIntelligenceSpendUusdc: config.maxIntelligenceSpendUusdc,
      totals: {
        evaluations: recent.length,
        allowed: recent.filter((entry) => entry.decision === 'allow').length,
        blocked: recent.filter((entry) => entry.decision === 'block').length,
        review: recent.filter((entry) => entry.decision === 'review').length,
        intelligenceSpendUsd: recent.reduce(
          (total, entry) => total + Number(entry.intelligence?.costUsd ?? 0),
          0,
        ),
      },
    });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/evidence') {
    const limit = Number(url.searchParams.get('limit') ?? '20');
    sendJson(response, 200, { entries: await evidenceStore.recent(limit) });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/evaluate') {
    if (!telegraph) {
      sendJson(response, 503, {
        error:
          'Live payer is not configured. Set EVM_PRIVATE_KEY to a funded testnet wallet.',
      });
      return;
    }

    const vendorRequest = normalizeVendorRequest(await readJsonBody(request));
    const intelligence = await telegraph.evaluateTransaction(
      JSON.stringify({
        vendor: vendorRequest.vendor,
        amount_usd: vendorRequest.amountUsd,
        purpose: vendorRequest.purpose,
        evidence: vendorRequest.transaction,
      }),
    );
    const decision = decideVendorPayment(vendorRequest, intelligence.response);
    const entry = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      vendorRequest,
      decision: decision.decision,
      decisionReason: decision.reason,
      observedRisk: {
        score: decision.riskScore,
        level: decision.riskLevel,
      },
      intelligence: {
        payer: intelligence.address,
        minerId: intelligence.minerId,
        signalHash: intelligence.signalHash,
        costUsd: intelligence.costUsd,
        durationMs: intelligence.durationMs,
        receipt: intelligence.receipt,
        paymentResponse: intelligence.paymentResponse,
        answer: intelligence.response,
      },
      vendorAuthorization:
        decision.decision === 'allow'
          ? 'approved-for-execution-by-calling-system'
          : 'not-approved',
    };
    await evidenceStore.append(entry);
    sendJson(response, 200, entry);
    return;
  }

  sendJson(response, 404, { error: 'API route not found.' });
}

async function serveStatic(response, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  const relativePath = decoded === '/' ? '/index.html' : decoded;
  const filePath = resolve(publicRoot, `.${relativePath}`);
  if (filePath !== publicRoot && !filePath.startsWith(`${publicRoot}${sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const file = await stat(filePath);
    if (!file.isFile()) throw new Error('not a file');
    response.writeHead(200, {
      'content-type':
        MIME_TYPES[extname(filePath).toLowerCase()] ??
        'application/octet-stream',
      'content-length': file.size,
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
      'content-security-policy':
        "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1');
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url);
      return;
    }
    await serveStatic(response, url.pathname);
  } catch (error) {
    console.error(error);
    sendJson(response, error.statusCode ?? 500, {
      error: error.message ?? 'Unexpected server error.',
    });
  }
});

server.listen(config.port, '127.0.0.1', () => {
  console.log(
    `VendorPay Guard listening on http://127.0.0.1:${config.port} (${telegraph ? 'live payer configured' : 'payer not configured'})`,
  );
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
