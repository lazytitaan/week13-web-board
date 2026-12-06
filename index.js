require('dotenv').config();
const { createApp } = require('./app');

const app = createApp();
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`서버 실행 중: 포트 ${PORT}`);
});
