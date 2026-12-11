# 무료로 올리기 (GitHub Pages)

도메인을 사지 않고 `https://<깃허브아이디>.github.io/firstreg/` 주소로 올려요. 비용 0원.

1. GitHub에서 새 저장소 `firstreg`를 만들어요. 무료 계정의 GitHub Pages는 공개 저장소여야 해요(코드에 비밀값은 없어요).
2. 이 폴더를 올려요.
   ```
   cd /mnt/project-files/firstreg
   git remote add origin https://github.com/<깃허브아이디>/firstreg.git
   git push -u origin main
   ```
3. 저장소 Settings → Pages → Source를 "GitHub Actions"로 바꿔요.
4. Actions 탭에서 `pages` 작업이 초록색이 되면 위 주소로 열려요. 테스트가 실패하면 배포하지 않아요.

다른 방법: Cloudflare Pages나 Netlify에 `site` 폴더를 그대로 올려도 돼요(빌드 명령 없음, 출력 폴더 `site`).

확인할 것
- 휴대폰에서 질문 → 결과까지 한 번 끝까지 해 보기
- "전부 복사"가 되는지, 인쇄 → PDF 저장이 되는지
