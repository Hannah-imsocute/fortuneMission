import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const staticRoot = fileURLToPath(new URL('./src/main/resources/static', import.meta.url));
const fortuneApi = new URL('http://54.117.57.27:8080/api/fortunes');
const proxyUrl = process.env.FORTUNE_HTTP_PROXY;
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendError(response, status, message) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify({ message }));
}

async function forwardFortune(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    sendError(response, 405, '운세 API는 POST 요청을 지원해요.');
    return;
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 16 * 1024) {
      response.setHeader('Connection', 'close');
      sendError(response, 413, '운세 요청 크기가 너무 커요.');
      return;
    }
    chunks.push(chunk);
  }
  if (response.destroyed) return;

  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 320_000);
  const disconnect = () => controller.abort();
  response.once('close', disconnect);

  try {
    const upstream = await new Promise((resolve, reject) => {
      const upstreamRequest = httpRequest(proxyUrl || fortuneApi, {
        method: 'POST',
        path: proxyUrl ? fortuneApi.href : fortuneApi.pathname,
        headers: {
          Host: fortuneApi.host,
          'Content-Type': request.headers['content-type'] || 'application/json',
          'Content-Length': size,
          Accept: 'application/json',
        },
        signal: controller.signal,
      }, resolve);
      upstreamRequest.on('error', reject);
      upstreamRequest.end(Buffer.concat(chunks));
    });
    response.writeHead(upstream.statusCode, {
      'Content-Type': upstream.headers['content-type'] || 'application/json',
      'Cache-Control': 'no-store',
    });
    await pipeline(upstream, response);
  } catch {
    if (response.destroyed) return;
    if (controller.signal.aborted) {
      sendError(response, 504, '운세 서버의 응답 시간이 초과됐어요.');
    } else {
      sendError(response, 502, 'EC2 운세 서버에 연결하지 못했어요. 잠시 후 다시 시도해주세요.');
    }
  } finally {
    clearTimeout(deadline);
    response.off('close', disconnect);
  }
}

const server = createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/api/fortunes') {
      await forwardFortune(request, response);
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      sendError(response, 405, '이 경로에서는 파일 조회만 가능해요.');
      return;
    }

    const file = resolve(staticRoot, pathname === '/' ? 'index.html' : '.' + pathname);
    const contentType = contentTypes[extname(file)];
    const info = file.startsWith(staticRoot + sep) && contentType
      ? await stat(file).catch(() => null)
      : null;
    if (!info?.isFile()) {
      sendError(response, 404, '페이지를 찾을 수 없어요.');
      return;
    }

    response.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    });
    if (request.method === 'HEAD') response.end();
    else await pipeline(createReadStream(file), response);
  } catch {
    if (!response.headersSent && !response.destroyed) {
      sendError(response, 500, '로컬 서버에서 요청을 처리하지 못했어요.');
    }
  }
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? 'Port 3001 is already in use. Stop the previous local server and try again.'
    : error.message);
  process.exitCode = 1;
});
server.listen(3001, '127.0.0.1', () => console.log('Fortune Mission: http://localhost:3001'));
