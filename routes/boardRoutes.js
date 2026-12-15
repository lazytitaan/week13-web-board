const express = require('express');
const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/users/login');
  const page = Number(req.query.page ?? 0);
  res.locals.page = Number.isSafeInteger(page) && page >= 0 ? page : 0;
  next();
}

router.use(requireLogin);

router.param('idx', (req, res, next, value) => {
  const idx = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(idx) || idx < 1) {
    return res.status(404).send('글을 찾을 수 없습니다.');
  }
  next();
});

router.route('/write')
  .get((req, res) => res.render('write'))
  .post(async (req, res) => {
    const { title, content } = req.body || {};
    if (!validPost(title, content)) {
      return res.status(400).send('제목과 본문을 확인해 주세요.');
    }

    const { userid } = req.session.user;
    try {
      const dbConn = require('../db/dbConnect');
      const sql = 'INSERT INTO board (userid, title, content, hit, reg_date, reg_ip) VALUES (?, ?, ?, 0, NOW(), ?)';
      await dbConn.execute(sql, [userid, title, content, req.ip || '']);
      return res.redirect('/board/list');
    } catch (err) {
      console.error('글쓰기 처리 오류:', err.code);
      return res.status(500).send('글을 저장하지 못했습니다.');
    }
  });

router.get('/list{/:page}', async (req, res) => {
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

// 글 보기
router.get('/view/:idx', async (req, res) => {
  const idx = Number(req.params.idx);
  const userid = req.session.user.userid;
  const dbConn = require('../db/dbConnect');

  try {
    // 글쓴이가 열었을 때는 조회수를 올리지 않는다.
    await dbConn.query('update board set hit = hit + 1 where idx = ? and userid <> ?', [idx, userid]);
    const [rows] = await dbConn.query('select * from board where idx = ?', [idx]);
    const row = rows[0];
    if (!row) return res.status(404).send('게시글이 존재하지 않습니다.');
    return res.render('view', {row, userid});
  } catch (err) {
    console.error('글 조회 오류:', err);
    return res.status(500).send('글을 불러오지 못했습니다.');
  }
});

function validPost(title, content) {
  return typeof title === 'string' && title.trim() && title.length <= 256 &&
    typeof content === 'string' && content.trim() && Buffer.byteLength(content, 'utf8') <= 65535;
}

// 수정·삭제 전 글 작성자 확인
async function checkWriter(req, res, next) {
  const dbConn = require('../db/dbConnect');
  try {
    const [rows] = await dbConn.query('select * from board where idx = ?', [req.params.idx]);
    const row = rows[0];
    if (!row) return res.status(404).send('게시글이 존재하지 않습니다.');
    if (row.userid !== req.session.user.userid) {
      return res.status(403).send('작성자만 수정하거나 삭제할 수 있습니다.');
    }
    res.locals.row = row;
    next();
  } catch (err) {
    console.error('작성자 확인 오류:', err);
    return res.status(500).send('게시글을 불러오지 못했습니다.');
  }
}

// 글 수정
router.route('/edit/:idx')
  .get(checkWriter, (req, res) => {
    return res.render('edit');
  })
  .post(checkWriter, async (req, res) => {
    const {title, content} = req.body || {};
    if (!validPost(title, content)) {
      return res.status(400).send('제목과 내용을 확인해 주세요.');
    }
    const dbConn = require('../db/dbConnect');
    try {
      const sql = 'update board set title = ?, content = ? where idx = ? and userid = ?';
      await dbConn.query(sql, [title, content, req.params.idx, req.session.user.userid]);
      return res.redirect('/board/list/' + res.locals.page);
    } catch (err) {
      console.error('글 수정 오류:', err);
      return res.status(500).send('글을 수정하지 못했습니다.');
    }
  });

// 글 삭제
router.route('/del/:idx')
  .get(checkWriter, (req, res) => {
    return res.render('del', {idx: req.params.idx});
  })
  .post(checkWriter, async (req, res) => {
    const dbConn = require('../db/dbConnect');
    try {
      const sql = 'delete from board where idx = ? and userid = ?';
      await dbConn.query(sql, [req.params.idx, req.session.user.userid]);
      return res.redirect('/board/list/' + res.locals.page);
    } catch (err) {
      console.error('글 삭제 오류:', err);
      return res.status(500).send('글을 삭제하지 못했습니다.');
    }
  });

// 모듈 내보내기
module.exports = router;
