const express = require('express');
const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/users/login');
  next();
}

router.route('/write')
  .get(requireLogin, (req, res) => res.render('write'))
  .post(requireLogin, async (req, res) => {
    const { title, content } = req.body || {};
    if (typeof title !== 'string' || typeof content !== 'string' ||
        !title.trim() || title.length > 256 || !content.trim() ||
        Buffer.byteLength(content, 'utf8') > 65535) {
      return res.status(400).send('제목과 본문을 확인해 주세요.');
    }

    const { userid } = req.session.user;
    try {
      const dbConn = require('../db/dbConnect');
      const sql = 'INSERT INTO board (userid, title, content, hit, reg_date, reg_ip) VALUES (?, ?, ?, 0, NOW(), ?)';
      await dbConn.execute(sql, [userid, title, content, req.ip || '']);
      return res.status(201).render('write_res');
    } catch (err) {
      console.error('글쓰기 처리 오류:', err.code);
      return res.status(500).send('글을 저장하지 못했습니다.');
    }
  });

module.exports = router;
