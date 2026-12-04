const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const app = require('../index');

function startServer(expressApp) {
  return new Promise((resolve, reject) => {
    const server = expressApp.listen(0, '127.0.0.1', () => {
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

describe('myWebBoard Express app', () => {
  let server;
  let baseUrl;

  before(async () => {
    ({ server, baseUrl } = await startServer(app));
  });

  after(async () => {
    if (server) {
      await closeServer(server);
    }
  });

  it('GET / returns 200 with a link to /users/reg', async () => {
    const res = await fetch(`${baseUrl}/`);
    const body = await res.text();

    assert.equal(res.status, 200);
    assert.match(body, /href="\/users\/reg"/);
  });

  it('GET /users/reg returns 200 with registration form and required fields', async () => {
    const res = await fetch(`${baseUrl}/users/reg`);
    const body = await res.text();

    assert.equal(res.status, 200);
    assert.match(body, /<form[^>]*action="\/users\/reg"[^>]*method="post"/i);

    for (const field of ['userid', 'passwd', 'name', 'email']) {
      const inputPattern = new RegExp(
        `<input[^>]*name="${field}"[^>]*required[^>]*>`,
        'i'
      );
      assert.match(body, inputPattern, `필수 입력 필드(${field})가 포함되어야 합니다.`);
    }
  });

  it('POST /users/reg returns 501 with unimplemented message', async () => {
    const form = new URLSearchParams({
      userid: 'testuser',
      passwd: 'secret',
      name: '테스터',
      email: 'test@example.com',
    });

    const res = await fetch(`${baseUrl}/users/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const body = await res.text();

    assert.equal(res.status, 501);
    assert.match(body, /회원 정보 저장 기능은 아직 구현되지 않았습니다\./);
  });

  it('views/register.ejs form fields match db/create-user-table.sql columns', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const viewHtml = fs.readFileSync(
      path.join(repoRoot, 'views', 'register.ejs'),
      'utf8'
    );
    const schemaSql = fs.readFileSync(
      path.join(repoRoot, 'db', 'create-user-table.sql'),
      'utf8'
    );

    const formFields = [...viewHtml.matchAll(/<input[^>]*\bname="([^"]+)"/gi)].map(
      (match) => match[1]
    );
    const sqlColumns = [...schemaSql.matchAll(/^\s*`([^`]+)`\s+/gm)].map(
      (match) => match[1]
    );

    assert.deepEqual(formFields, ['userid', 'passwd', 'name', 'email']);
    for (const field of formFields) {
      assert.ok(
        sqlColumns.includes(field),
        `폼 필드(${field})가 db/create-user-table.sql 컬럼에 존재해야 합니다.`
      );
    }
  });

  it('GET /users/reg renders 200 even when cwd is outside the repository', async () => {
    const originalCwd = process.cwd();
    const indexPath = require.resolve('../index');
    let externalServer;

    try {
      process.chdir(os.tmpdir());
      delete require.cache[indexPath];
      const externalApp = require(indexPath);

      const started = await startServer(externalApp);
      externalServer = started.server;

      const res = await fetch(`${started.baseUrl}/users/reg`);
      const body = await res.text();

      assert.equal(res.status, 200);
      assert.match(body, /action="\/users\/reg"/);
    } finally {
      if (externalServer) {
        await closeServer(externalServer);
      }
      process.chdir(originalCwd);
    }
  });
});
