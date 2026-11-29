const mysql = require('mysql2/promise');

// 접속 정보는 .env 파일에서 읽는다. 이 파일을 불러올 때 DB 연결 풀을 만든다.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool;
