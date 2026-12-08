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

router.get('/list{/:page}', requireLogin, async (req, res) => {
  const requestedPage = Number(req.params.page ?? 0);
  const pageCount = 5;

  try {
    const dbConn = require('../db/dbConnect');
    const [results] = await dbConn.query('SELECT COUNT(*) AS cnt FROM board');
    const totalCount = results[0].cnt;
    const totalPage = Math.ceil(totalCount / pageCount);
    const lastPage = Math.max(0, totalPage - 1);
    const page = Number.isSafeInteger(requestedPage)
      ? Math.min(Math.max(0, requestedPage), lastPage)
      : 0;
    const offset = page * pageCount;
    const [rows] = await dbConn.execute(
      'SELECT idx, userid, title, reg_date, hit FROM board ORDER BY idx DESC LIMIT ?, ?',
      [offset, pageCount]
    );
    return res.render('list', { rows, page, totalPage });
  } catch (err) {
    console.error('게시판 목록 조회 오류:', err.code);
    return res.status(500).send('게시판 목록을 불러오지 못했습니다.');
  }
});

router.get('/view/:idx', requireLogin, async (req, res) => {
  const { idx } = req.params;
  if (!/^\d+$/.test(idx) || !Number.isSafeInteger(Number(idx)) || Number(idx) < 1) {
    return res.status(404).send('글을 찾을 수 없습니다.');
  }

  try {
    const dbConn = require('../db/dbConnect');
    const [rows] = await dbConn.execute(
      'SELECT userid, title, reg_date, hit, content FROM board WHERE idx = ?',
      [Number(idx)]
    );
    const [row] = rows;
    if (!row) return res.status(404).send('글을 찾을 수 없습니다.');
    return res.render('view', { row });
  } catch (err) {
    console.error('글 조회 오류:', err.code);
    return res.status(500).send('글을 불러오지 못했습니다.');
  }
});

module.exports = router;
