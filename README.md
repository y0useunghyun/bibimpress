# 비빔프레스 v2

왼쪽에 네 단어(비빔프레스 · 인원 · 독서모임 · 활동). 누르면 오른쪽에 그 내용만 뜬다.

주소 두 곳, 내용과 저장소는 같다. 고치면 둘 다 올린다.

- https://bibimpress.vercel.app — 이 폴더에서 `npx vercel deploy --prod`
- https://youseunghyun.com/bibimpress/ — `git push`

## 페이지

- `index.html` 첫 화면. 처음엔 비빔프레스 소개. 주소로도 바로 간다: `#people` `#reading` `#doing`
- 지난 시안과 참고자료는 옆 폴더 `../bibimpress-v2-drafts/`. 사이트에는 안 쓴다

## 약속

핸드메이드 웹과 같다. 태그는 역할로, 목록은 한 줄씩 직접, 코드에 주석 X. HTML과 CSS만 쓴다. 내용 바꾸기도 CSS(`:target`)로 한다.

- 예외: 독서모임 댓글(`reading.js`)과 「전부 닫기」, 움직임 줄이기 설정이면 영상 멈춤, Adobe Fonts(jjjgothic) 불러오기
- 남의 책·사이트 같은 참고자료는 넣지 않는다
- 왼쪽에는 네 단어만, 단어마다 색 하나(빨강·주황·초록·파랑). 밑줄 없는 것이 지금 보는 것

- 카톡 미리보기는 「비빔프레스」를 크게 쓴 이미지 `media/og.png`(1200×600)와 `og:title`. 설명은 보이지 않는 글자 하나로 비워둔다. 이미지를 바꾸면 카카오 쪽 저장분도 초기화해야 새로 뜬다(developers.kakao.com/tool/clear/og)

## 새로 추가

- 독서모임: 책 공유 아카이브의 백업 JSON(`raw/project-logs/bibimpress/`)에서 옮긴다. 책마다 `details` 하나. `summary`에 「○○은 「책」(저자, 출판사)을 가져왔다.」, 그 뒤 `span`에 감상, 그 안의 `details`(`id="book-6"`처럼 다음 번호)에 댓글을 「이름: 댓글」로. 문장들은 붙여서 쭉 이어지고, 누르면 그 밑으로 내려가 내용이, 감상 다음 줄의 「댓글」을 누르면 그 밑에 댓글이 이어진다. 다시 누르면 그것만 닫히고, 맨 끝 「전부 닫기」는 한꺼번에 닫는다. 전부 쓴 사람 색. 글은 고치지 않는다. 사진은 `summary` 바로 뒤 `div.photos`에 한 장씩 `label`로. 파일은 `media/books/`, 이름은 t 태환 · s 승현 · h 주희 · a 연미 · y 예슬에 번호(0이 표지). 자르지 않고, 누르면 그 자리에서 커진다. 받은 원본은 `raw/project-logs/bibimpress/photos/`
- 위시리스트: 비빔프레스 소개 문장 뒤에 사람마다 `span` 하나. 「주희는 ~도 하고 ~도 하고싶다.」로 시작과 끝을 맞추고 줄은 안 나눈다. 색은 `style.css`에 이름(juhee…)으로. 받은 원문은 `../bibimpress-v2-drafts/위시리스트-원문.txt`
- 색: 주희 고추장 · 다영 시금치 · 승현 당근 · 예슬 적채 · 희연 노른자 · 태환 고사리 · 혜린 애호박 · 혜진 무생채 · 명선 표고 · 승재 가지 · 연미 김
- 인원: 사람마다 `span` 하나. 「주희는 ○월 ○일이 생일이고 이메일은 ○○이다.」 거주지는 넣지 않는다
- 맨 끝은 항상 「연미는 쉬고싶어요. 우리는 이렇게 비빔밥처럼 비벼지고 있다. 우린 앞으로 어떤 비빔이 될까...」. 새 사람 문장은 그 앞에 넣는다
- 내용: `index.html`의 그 `section` 안에 쓴다
- 마니또 사진: `media/manitto/m1~m9.webp`. 바닥을 지우고 선물만 남긴 투명 사진, 놓인 방향은 찍힌 그대로. 원본은 `raw/project-logs/bibimpress/manitto/`
- 활동: `#doing`에 활동마다 `details` 하나. `summary`에 「~한다.」 한 문장, 그 뒤 `span`에 설명, 사진이나 영상은 `div.photos`. 독서모임처럼 쭉 이어지고 누르면 그 밑에 열린다. 설명이 없으면 `span` 한 문장만 쓴다

## 댓글과 책 등록

2026-12-18 연결함: Supabase 프로젝트 `bibimpress`(조직 haru2, 무료, 프랑크푸르트). 아래 순서는 새로 만들 때만 쓴다.

멤버가 사이트에서 새로 단 댓글과 등록한 책은 Supabase에 쌓이고, 처음 다섯 권과 예전 댓글 18개는 `index.html`에 있다. `reading.js` 맨 위 두 칸이 비어 있으면 양식은 보이지만 저장되지 않는다.

1. Supabase SQL Editor에서 `schema.sql` 실행 (표, 함수, 사진 보관함까지 한 번에)
2. `reading.js`에 Project URL과 publishable 키 넣기. secret·service_role 키는 절대 넣지 않는다

- 양식은 사이트 문장의 빈칸을 채우는 모양이다. 이름을 고르면 그 사람 색이 되고 은/는, 을/를이 맞춰진다.
- 암호는 없다. 주소를 아는 사람은 누구나 쓸 수 있다. 쏟아지지 않게 댓글은 10분에 60개, 책 추가는 하루 20번까지
- 고치기·지우기는 Supabase 표(`books`, `book_comments`)에서만 한다
- 사진은 자르지 않고 긴 쪽 1600px로 줄여 올린다. 한 권에 표지 1장, 발췌 30장까지
- 등록한 책은 6번부터 번호가 붙고 다섯 권 뒤에 이어진다
- 새 멤버: `schema.sql`의 `bibim_name`(이미 만든 것도), `reading.js`의 색, `style.css`의 색에 추가
