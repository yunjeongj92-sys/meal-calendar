[배포 방법]
1. 이 폴더를 GitHub 저장소에 올립니다.
2. vercel.com 에서 그 저장소를 Import → Deploy (설정은 기본값 그대로).
3. Vercel 프로젝트의 Storage(Marketplace)에서 Upstash Redis를 연결하면
   환경변수(UPSTASH_REDIS_REST_URL / TOKEN)가 자동으로 들어갑니다.
   (연결하지 않아도 동작하지만, 학교 사이트를 매번 읽게 됩니다.)
4. 배포된 주소에 접속하면 달력이 나옵니다.

[구조]
index.html      달력 화면
api/meals.js    게시판 목록 → {날짜: [글번호, 썸네일]} (Upstash에 1시간 캐시)
api/meal.js     글 1개 → 사진 주소 전체 (Upstash에 1일 캐시)
api/_lib.js     게시판 읽기·파싱·캐시 공용 코드
