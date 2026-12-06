# 웹프로그래밍 14주차 게시판 실습

13주차에 작성한 myWebBoard를 바탕으로 회원가입, 로그인, 내 정보, 글쓰기, 로그아웃을 연결했다.

1. 실습용 DB에서 db/create-user-table.sql로 회원 테이블을 만들고 db/create-board-table.sql로 게시판 테이블을 만든다. 회원 테이블이 이미 있다면 구조를 확인하고 두 번째 파일부터 적용한다.
2. .env.example을 .env로 복사해 본인의 실습 DB 접속 설정을 채운다.
3. 프로젝트 폴더에서 npm ci를 실행한 다음 npm start로 서버를 시작한다.
4. 브라우저에서 http://localhost:3000을 열어 새 실습 계정을 가입하고 로그인한 다음 글을 작성한다. 포트를 바꿨다면 주소도 맞춰 바꾼다.

| 기능 | 경로 |
| --- | --- |
| 회원가입 화면과 처리 | GET·POST /users/reg |
| 로그인 화면과 처리 | GET·POST /users/login |
| 내 정보 확인 | GET /users/info |
| 글쓰기 화면과 저장 | GET·POST /board/write |
| 로그아웃 | POST /users/logout |

SQL 입력값은 매개변수로 전달하고, 새 비밀번호는 Node.js의 scrypt로 해시한다. 수업 예시의 DB PASSWORD() 방식으로 가입한 기존 계정은 해시 형식이 다르므로 이 코드에서는 새 실습 계정을 사용한다. 게시글의 작성자 아이디는 서버가 세션에서 확인한다.

Render에서 실행할 때는 DB 설정과 SESSION_SECRET을 서비스 환경 변수에 추가한다. 세션은 실습을 위해 서버 메모리에 저장하므로 프로세스가 재시작되면 로그인 상태가 초기화된다.

기존 GitHub 저장소와 Render 주소는 14주차 성찰일지의 마지막 항목에 적었다. 14주차 버전을 제출할 때는 GitHub에 올라간 코드와 Render의 실행 버전이 서로 일치하는지 확인한다.
