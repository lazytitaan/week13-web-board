require('dotenv').config();
const express = require('express');
const path = require('path');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/users', userRoutes);

app.get('/', (req, res) => {
  res.send('<h1>myWebBoard</h1><a href="/users/reg">회원가입</a>');
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`서버 실행 중: 포트 ${PORT}`);
  });
}

module.exports = app;
