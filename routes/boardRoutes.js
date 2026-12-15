const express = require('express');
const router = express.Router();

// 로그인한 회원만 게시판을 사용할 수 있다.
function requireLogin(req, res, next) {
    if (!req.session.userid) {
        return res.redirect('/users/login');
    }
    res.locals.page = req.query.page || 0;
    res.locals.sort = 'new';
    if (req.query.sort === 'old') {
        res.locals.sort = 'old';
    }
    next();
}

router.use(requireLogin);

router.route('/write')
  .get((req, res) => res.render('write'))
  .post(async (req, res) => {
    const { title, content } = req.body || {};
    if (typeof title !== 'string' || typeof content !== 'string' || !title.trim() || !content.trim()) {
      return res.status(400).send('제목과 본문을 확인해 주세요.');
    }

    const userid = req.session.userid;
    try {
      const dbConn = require('../db/dbConnect');
      const sql = 'INSERT INTO board (userid, title, content, hit, reg_date, reg_ip) VALUES (?, ?, ?, 0, NOW(), ?)';
      await dbConn.query(sql, [userid, title, content, req.ip || '']);
      return res.redirect('/board/list');
    } catch (err) {
      console.error('글쓰기 처리 오류:', err.code);
      return res.status(500).send('글을 저장하지 못했습니다.');
    }
  });

// 리스트 페이지
router.route('/list{/*page}')
    .get(async (req, res) => {
        let page = req.params.page || 0;
        const pageCount = 5;
        let totalPage = 0;
        let offset = 0;
        const dbConn = require('../db/dbConnect');

        try {
            let sql = 'select count(*) as cnt from board';
            let [results] = await dbConn.query(sql);
            let totalCount = results[0].cnt;
            totalPage = Math.ceil(totalCount / pageCount);

            if (page < 0) {
                page = 0;
            }
            if (page >= totalPage) {
                page = totalPage - 1;
            }
            offset = page * pageCount;
        } catch (err) {
            console.error('전체 글 개수 조회 오류:', err);
            return res.status(500).send('게시판 목록 조회 오류');
        }

        try {
            let sql = 'select * from board order by reg_date desc, idx desc limit ?, ?';
            if (res.locals.sort === 'old') {
                sql = 'select * from board order by reg_date asc, idx asc limit ?, ?';
            }
            let [rows] = await dbConn.query(sql, [offset, pageCount]);
            return res.render('list', { rows, page, totalPage });
        } catch (err) {
            console.error('해당 페이지 글목록 조회 오류:', err);
            return res.status(500).send('게시판 목록 조회 오류');
        }
    });

// 글 보기
router.route('/view/:idx').get(async (req, res) => {
  const idx = Number(req.params.idx);
  const userid = req.session.userid;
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

// 수정·삭제 전 글 작성자 확인
async function checkWriter(req, res, next) {
  const dbConn = require('../db/dbConnect');
  try {
    const [rows] = await dbConn.query('select * from board where idx = ?', [Number(req.params.idx)]);
    const row = rows[0];
    if (!row) return res.status(404).send('게시글이 존재하지 않습니다.');
    if (row.userid !== req.session.userid) {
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
    if (typeof title !== 'string' || typeof content !== 'string' || !title.trim() || !content.trim()) {
      return res.status(400).send('제목과 내용을 확인해 주세요.');
    }
    const dbConn = require('../db/dbConnect');
    try {
      const sql = 'update board set title = ?, content = ? where idx = ? and userid = ?';
      await dbConn.query(sql, [title, content, Number(req.params.idx), req.session.userid]);
      return res.redirect('/board/list/' + res.locals.page + '?sort=' + res.locals.sort);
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
      await dbConn.query(sql, [Number(req.params.idx), req.session.userid]);
      return res.redirect('/board/list/' + res.locals.page + '?sort=' + res.locals.sort);
    } catch (err) {
      console.error('글 삭제 오류:', err);
      return res.status(500).send('글을 삭제하지 못했습니다.');
    }
  });

// 모듈 내보내기
module.exports = router;
