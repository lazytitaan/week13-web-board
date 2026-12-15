const express = require('express');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const router = express.Router();
const deriveKey = promisify(scrypt);

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(password, salt, 32);
  return salt + ':' + hash.toString('hex');
}

async function matchesPassword(password, stored) {
  if (typeof stored !== 'string' || !/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(stored)) return false;
  const [salt, hex] = stored.split(':');
  const hash = await deriveKey(password, salt, 32);
  return timingSafeEqual(hash, Buffer.from(hex, 'hex'));
}

router.route('/reg')
  .get((req, res) => {
    res.render('register');
  })
  .post(async(req,res) => {
    const {userid, passwd, name, email} = req.body || {};
    if (![userid, passwd, name, email].every(value => typeof value === 'string' && value.trim()) ||
        userid.length > 20 || passwd.length > 128 || name.length > 20 || email.length > 50) {
      return res.status(400).send('필수 입력값과 길이를 확인해 주세요.');
    }
    //mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    //사용자 존재 여부 조회
    try{
      const sql = 'SELECT userid FROM user WHERE userid = ?';
      const [rows] = await dbConn.execute(sql, [userid]);
      if(rows.length > 0){
        console.error('중복 아이디');
        return res.render('register_res', {error: true, msg: '중복 아이디입니다.'});
      }
    } catch(err){
      console.error('회원 조회 오류:', err.code);
      return res.status(500).send('회원가입 처리 중 오류가 발생했습니다.');
    }
    // 사용자 추가
    try{
      const sql = 'INSERT INTO user (userid, passwd, name, email, reg_date) VALUES (?, ?, ?, ?, NOW())';
      const hash = await hashPassword(passwd);
      await dbConn.execute(sql, [userid, hash, name, email]);
      return res.render('register_res', {error: false, name: name});
    } catch(err){
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).render('register_res', { error: true, msg: '중복 아이디입니다.' });
      }
      console.error('회원 추가 오류:', err.code);
      return res.status(500).send('회원가입 처리 중 오류가 발생했습니다.');
    }
  });

router.route('/login')
  .get((req, res) => res.render('login', { message: '' }))
  .post(async (req, res, next) => {
    const { userid, passwd } = req.body || {};
    const invalid = () => res.status(401).render('login', { message: '아이디나 비밀번호를 확인해 주세요.' });
    if (typeof userid !== 'string' || typeof passwd !== 'string' ||
        !userid || !passwd || userid.length > 20 || passwd.length > 128) {
      return invalid();
    }

    try {
      const dbConn = require('../db/dbConnect');
      const [rows] = await dbConn.execute(
        'SELECT userid, passwd, name FROM user WHERE userid = ?', [userid]
      );
      const user = rows[0];
      if (!user || !(await matchesPassword(passwd, user.passwd))) return invalid();

      req.session.regenerate(err => {
        if (err) return next(err);
        req.session.userid = user.userid;
        req.session.name = user.name;
        req.session.save(err => {
          if (err) return next(err);
          res.redirect('/');
        });
      });
    } catch (err) {
      console.error('로그인 처리 오류:', err.code);
      res.status(500).send('로그인 처리 중 오류가 발생했습니다.');
    }
  });

router.get('/info', (req, res) => {
  if (!req.session.userid) return res.status(401).send('로그인이 필요합니다.');
  return res.render('user_info', { userid: req.session.userid, name: req.session.name });
});

router.post('/logout', (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

module.exports = router;
