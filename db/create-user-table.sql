-- 13주차 강의의 회원 테이블. 실행 전에 본인 데이터베이스와 기존 user 테이블을 확인한다.
CREATE TABLE `user` (
  `userid` VARCHAR(20) NOT NULL PRIMARY KEY,
  `passwd` VARCHAR(128) NOT NULL,
  `name` VARCHAR(20) NOT NULL,
  `email` VARCHAR(50) NOT NULL,
  `reg_date` DATETIME NOT NULL
);
