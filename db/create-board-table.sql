-- user 테이블을 먼저 준비한다. reg_ip는 IPv6 주소까지 담을 수 있도록 45자로 설정했다.
CREATE TABLE IF NOT EXISTS `board` (
  `idx` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `userid` VARCHAR(20) NOT NULL,
  `title` VARCHAR(256) NOT NULL,
  `content` TEXT NOT NULL,
  `hit` INT NOT NULL DEFAULT 0,
  `reg_date` DATETIME NOT NULL,
  `reg_ip` VARCHAR(45) NOT NULL,
  CONSTRAINT `fk_board_user` FOREIGN KEY (`userid`) REFERENCES `user` (`userid`)
);
