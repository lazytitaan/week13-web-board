const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const { createApp } = require('../app');

function listenOnRandomPort(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
    server.on('error', reject);
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe('기본 라우트 및 앱 생성 검증', () => {
  let server;
  let baseUrl;

  before(async () => {
    const started = await listenOnRandomPort(createApp());
    server = started.server;
    baseUrl = started.baseUrl;
  });

  after(async () => {
    if (server) await closeServer(server);
  });

  it('GET / 는 비로그인 상태에서 200 OK와 회원가입/로그인 링크를 렌더링한다', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();

    assert.equal(res.status, 200);
    assert.match(html, /href="\/users\/reg"/);
    assert.match(html, /href="\/users\/login"/);
  });

  it('GET /users/reg 는 200 OK와 회원가입 폼을 렌더링한다', async () => {
    const res = await fetch(`${baseUrl}/users/reg`);
    const html = await res.text();

    assert.equal(res.status, 200);
    assert.match(html, /<form[^>]*action="\/users\/reg"[^>]*method="post"/i);
    assert.match(html, /name="userid"/);
    assert.match(html, /name="passwd"/);
    assert.match(html, /name="name"/);
    assert.match(html, /name="email"/);
  });

  it('GET /users/login 은 200 OK와 로그인 폼을 렌더링한다', async () => {
    const res = await fetch(`${baseUrl}/users/login`);
    const html = await res.text();

    assert.equal(res.status, 200);
    assert.match(html, /<form[^>]*action="\/users\/login"[^>]*method="post"/i);
    assert.match(html, /name="userid"/);
    assert.match(html, /name="passwd"/);
  });

  it('비로그인 상태에서 GET /users/info 는 401을 반환한다', async () => {
    const res = await fetch(`${baseUrl}/users/info`);
    const body = await res.text();

    assert.equal(res.status, 401);
    assert.match(body, /로그인이 필요합니다/);
  });

  it('비로그인 상태에서 GET /board/write 는 /users/login 으로 302 리다이렉트한다', async () => {
    const res = await fetch(`${baseUrl}/board/write`, { redirect: 'manual' });

    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/users/login');
  });

  it('POST /users/reg 는 필수 입력 누락 시 400을 반환한다', async () => {
    const res = await fetch(`${baseUrl}/users/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ userid: 'tester' })
    });

    assert.equal(res.status, 400);
  });

  it('POST /users/reg 는 입력 길이 초과 시 400을 반환한다', async () => {
    const res = await fetch(`${baseUrl}/users/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        userid: 'a'.repeat(21),
        passwd: 'password123',
        name: '홍길동',
        email: 'test@example.com'
      })
    });

    assert.equal(res.status, 400);
  });

  it('POST /users/login 은 빈 입력 시 401을 반환한다', async () => {
    const res = await fetch(`${baseUrl}/users/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ userid: '', passwd: '' })
    });
    const html = await res.text();

    assert.equal(res.status, 401);
    assert.match(html, /아이디나 비밀번호를 확인해 주세요/);
  });

  it('POST /users/logout 은 / 로 302 리다이렉트한다', async () => {
    const res = await fetch(`${baseUrl}/users/logout`, {
      method: 'POST',
      redirect: 'manual'
    });

    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), '/');
  });

  it('작업 디렉터리가 저장소 루트 밖이어도 views 렌더링이 정상 동작한다', async () => {
    const originalCwd = process.cwd();
    let externalServer;

    try {
      process.chdir(os.tmpdir());
      const started = await listenOnRandomPort(createApp());
      externalServer = started.server;

      const res = await fetch(`${started.baseUrl}/`);
      const html = await res.text();

      assert.equal(res.status, 200);
      assert.match(html, /myWebBoard/);
      assert.match(html, /href="\/users\/reg"/);
    } finally {
      if (externalServer) await closeServer(externalServer);
      process.chdir(originalCwd);
    }
  });

  it('NODE_ENV=production 에서 SESSION_SECRET 미설정 시 createApp() 이 오류를 발생시킨다', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.SESSION_SECRET;

    try {
      process.env.NODE_ENV = 'production';
      delete process.env.SESSION_SECRET;

      assert.throws(() => createApp(), /SESSION_SECRET/);
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
      if (prevSecret === undefined) {
        delete process.env.SESSION_SECRET;
      } else {
        process.env.SESSION_SECRET = prevSecret;
      }
    }
  });
});
