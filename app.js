const express = require('express');
const path = require('path');
const session = require('express-session');
const { randomBytes } = require('node:crypto');
const userRoutes = require('./routes/userRoutes');
const boardRoutes = require('./routes/boardRoutes');

function createApp() {
  const app = express();

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && !process.env.SESSION_SECRET) {
    throw new Error('배포 환경에 SESSION_SECRET을 설정하세요.');
  }
  if (isProduction) app.set('trust proxy', 1);

  app.set('views', path.join(__dirname, 'views'));
  app.set('view engine', 'ejs');
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(session({
    secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: 86400000 }
  }));
  app.use('/users', userRoutes);
  app.use('/board', boardRoutes);

  app.get('/', (req, res) => {
    res.render('home', { user: req.session.user });
  });

  return app;
}

module.exports = { createApp };
