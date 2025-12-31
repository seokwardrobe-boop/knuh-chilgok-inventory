# KNUH(칠곡) 물류팀 - 진료/수술재료 관리 시스템

칠곡경북대학교병원 물류팀 진료재료 및 수술재료 재고관리 시스템

---

## 📋 주요 기능

### 👨‍⚕️ 병원 직원 (관리자/직원)
- **재고 현황 조회**: 전체 진료/수술재료 재고 확인 및 검색
- **사용량 입력**: 일일 정규불출 수량 입력 → 재고 자동 차감
- **발주 요청**: 재고 부족 품목 거래처에 발주 요청
- **거래처 관리**: 거래처 정보 관리 및 로그인 계정 발급
- **리포트**: 재고 현황, 사용량, 부족품목 통계 확인 및 CSV 다운로드

### 🏭 거래처
- **발주 확인**: 병원에서 요청한 발주 확인
- **배송 처리**: 발주 상태 업데이트 (확인 → 배송중)
- **재고 조회**: 담당 물품의 재고 현황 확인

---

## 🚀 배포 방법

### 1단계: Supabase 설정 (데이터베이스)

1. https://supabase.com 가입
2. **New Project** 생성 (Region: Northeast Asia Tokyo)
3. **SQL Editor**에서 `database/schema.sql` 전체 실행
4. **Settings > API**에서 복사:
   - Project URL
   - anon public 키

### 2단계: GitHub 업로드

1. https://github.com 가입
2. **New repository** 생성 (이름: knuh-chilgok-inventory)
3. 이 프로젝트 파일 전체 업로드

### 3단계: Vercel 배포

1. https://vercel.com 가입 (GitHub 계정으로)
2. **Add New > Project** → GitHub 저장소 선택
3. **Environment Variables** 추가:
   - `NEXT_PUBLIC_SUPABASE_URL` = Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon 키
4. **Deploy** 클릭

### 4단계: 관리자 계정 생성

1. Supabase > **Authentication > Users > Add User**
2. 이메일/비밀번호 입력, **Auto Confirm User** 체크
3. 생성된 User UID 복사
4. **SQL Editor**에서 실행:
   ```sql
   INSERT INTO users (id, email, name, role)
   VALUES ('복사한-UUID', 'admin@email.com', '관리자', 'admin');
   ```

---

## 📱 모바일 앱처럼 사용하기

### iPhone (Safari)
1. Safari에서 사이트 접속
2. 공유 버튼 (□↑) 탭
3. "홈 화면에 추가" 선택

### Android (Chrome)
1. Chrome에서 사이트 접속
2. 메뉴 (⋮) 탭
3. "홈 화면에 추가" 선택

---

## 🗂 프로젝트 구조

```
knuh-chilgok/
├── src/
│   ├── app/
│   │   ├── layout.tsx       # 레이아웃
│   │   ├── page.tsx         # 메인 페이지
│   │   └── globals.css      # 전역 스타일
│   ├── components/
│   │   ├── LoginPage.tsx        # 로그인
│   │   ├── Dashboard.tsx        # 대시보드
│   │   ├── InventoryList.tsx    # 재고 현황
│   │   ├── DailyUsageForm.tsx   # 사용량 입력
│   │   ├── OrderRequests.tsx    # 발주 관리
│   │   ├── VendorManagement.tsx # 거래처 관리
│   │   └── Reports.tsx          # 리포트
│   └── lib/
│       └── supabase.ts      # Supabase 클라이언트
├── database/
│   └── schema.sql           # DB 스키마
├── public/
│   └── manifest.json        # PWA 설정
├── package.json
└── README.md
```

---

## 🔐 권한 구조

| 역할 | 코드 | 설명 |
|------|------|------|
| 관리자 | `admin` | 전체 기능 사용 가능 |
| 직원 | `staff` | 재고관리, 발주요청, 리포트 |
| 거래처 | `vendor` | 발주 확인 및 배송 처리 |

---

## 💰 비용

**완전 무료!**

| 서비스 | 무료 한도 |
|--------|----------|
| Supabase | 500MB DB, 월 50,000 요청 |
| Vercel | 무제한 배포, 월 100GB 대역폭 |

---

## 📞 문의

칠곡경북대학교병원 물류팀

---

© 2025 KNUH(칠곡) 물류팀 - 진료/수술재료 관리 시스템
