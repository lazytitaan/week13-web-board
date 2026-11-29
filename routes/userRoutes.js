const express = require('express');
const router = express.Router();

router.route('/reg')
  .get((req, res) => {
    res.render('register');
  })
  .post((req, res) => {
    // 이번 주에는 회원가입 화면을 만들고, 저장 기능은 이후에 연결한다.
    res.status(501).send('회원 정보 저장 기능은 아직 구현되지 않았습니다.');
  });

module.exports = router;
