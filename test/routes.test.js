const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const app = require('../app');

function request(server, { method = 'GET', path: reqPath = '/', body = null, headers = {} }) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        agent: false,
        headers: {
          Connection: 'close',
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('error', reject);

    if (body !== null) {
      req.write(body);
    }
    req.end();
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    server.close(resolve);
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
  });
}

describe('기본 라우트 테스트', () => {
  let server;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
  });

  after(async () => {
    if (server) {
      await closeServer(server);
    }
  });

  it('require("./app")는 포트를 바인딩하지 않고 Express 앱 인스턴스를 반환한다', () => {
    assert.equal(typeof app, 'function');
    assert.equal(typeof app.use, 'function');
    assert.equal(typeof app.get, 'function');
    assert.equal(typeof app.listen, 'function');
    assert.equal(app.get('views'), path.resolve(__dirname, '..', 'views'));
  });

  it('GET / 요청 시 200과 myWebBoard 및 /users/reg 링크를 반환한다', async () => {
    const res = await request(server, { path: '/' });
    assert.equal(res.statusCode, 200);
    assert.match(res.body, /myWebBoard/);
    assert.match(res.body, /href="\/users\/reg"/);
  });

  it('GET /users/reg 요청 시 200과 회원가입 폼을 렌더링한다', async () => {
    const res = await request(server, { path: '/users/reg' });
    assert.equal(res.statusCode, 200);
    assert.match(res.body, /action="\/users\/reg"/);
    assert.match(res.body, /method="post"/i);
    assert.match(res.body, /name="userid"/);
    assert.match(res.body, /name="passwd"/);
    assert.match(res.body, /name="name"/);
    assert.match(res.body, /name="email"/);
  });

  it('저장소 루트가 아닌 작업 디렉터리(cwd)에서도 GET /users/reg가 200으로 렌더링된다', async () => {
    const originalCwd = process.cwd();
    const appPath = require.resolve('../app');
    const cachedApp = require.cache[appPath];
    let tempServer;

    try {
      process.chdir(os.tmpdir());
      delete require.cache[appPath];
      const freshApp = require('../app');

      tempServer = http.createServer(freshApp);
      await new Promise((resolve, reject) => {
        tempServer.once('error', reject);
        tempServer.listen(0, '127.0.0.1', resolve);
      });

      const res = await request(tempServer, { path: '/users/reg' });
      assert.equal(res.statusCode, 200);
      assert.match(res.body, /action="\/users\/reg"/);
      assert.match(res.body, /name="userid"/);
    } finally {
      if (tempServer) {
        await closeServer(tempServer);
      }
      process.chdir(originalCwd);
      if (cachedApp) {
        require.cache[appPath] = cachedApp;
      }
    }
  });

  it('POST /users/reg 요청 시 501과 미구현 안내 문구를 반환한다', async () => {
    const res = await request(server, {
      method: 'POST',
      path: '/users/reg',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'userid=testuser&passwd=secret&name=tester&email=test%40example.com',
    });
    assert.equal(res.statusCode, 501);
    assert.match(res.body, /아직 구현되지 않았습니다/);
  });

  it('존재하지 않는 경로 요청 시 404를 반환한다', async () => {
    const res = await request(server, { path: '/non-existent-route' });
    assert.equal(res.statusCode, 404);
  });
});
