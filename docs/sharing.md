# 사업 공유(발주사·수행사·위원회 계정) 적용 방법

현재 앱은 사업 소유자(PMO) 계정만 자기 기록을 읽고 씁니다. 「사용자·권한」 탭의 명단과 「역할별 보기」는 화면 범위만 정합니다.
다른 계정이 자기 로그인으로 사업을 열게 하려면 아래 단계가 필요합니다. 운영 Firebase 규칙을 바꾸는 일이므로 담당자 검토 후 배포하세요.

1. 저장할 때 기록에 `projectId`와 `members`(구성원 이메일 소문자 목록) 필드를 함께 넣습니다.
2. `firestore.rules`의 `analysis_results` 읽기 규칙을 다음처럼 넓힙니다.

```
match /analysis_results/{analysisId} {
  allow read: if isDocOwner()
    || (isAuthenticated() && request.auth.token.email_verified
        && resource.data.members is list
        && request.auth.token.email.lower() in resource.data.members);
  allow create: if isAuthenticated() && isValidAnalysisResult(request.resource.data);
  allow delete: if isDocOwner();
}
```

3. 앱은 `where("members", "array-contains", 내 이메일)` 조회를 하나 더 붙여 공유받은 사업을 읽고, `roleOf()`로 역할을 정합니다. 쓰기는 소유자만 하므로 규칙의 create 조건은 그대로 둡니다.

폐쇄망 납품(미소 플랫폼) 때는 같은 역할 모델을 서버 권한으로 옮깁니다.
