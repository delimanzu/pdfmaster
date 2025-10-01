# 🌟 Netlify + 외부 API 배포 가이드

## 🎯 방법 1: Netlify + Railway (추천)

### 💰 비용
- **Netlify**: 무료 (프론트엔드)
- **Railway**: $5/월 (백엔드 API)
- **총 비용**: $5/월

### 📋 배포 과정

#### Step 1: 프로젝트 분리
```bash
# 프론트엔드 전용 폴더 생성
mkdir pdfmaster-frontend
cp index.html styles.css script.js pdfmaster-frontend/

# 백엔드 전용 폴더 생성  
mkdir pdfmaster-backend
cp server.js package.json .env services/ pdfmaster-backend/
```

#### Step 2: 프론트엔드 수정
```javascript
// script.js에서 API URL 변경
const API_BASE_URL = 'https://your-railway-app.railway.app';

// 모든 fetch 요청을 절대 URL로 변경
const response = await fetch(`${API_BASE_URL}/api/convert/pdf-to-word`, {
    method: 'POST',
    body: formData
});
```

#### Step 3: Netlify 배포
1. [netlify.com](https://netlify.com) 가입
2. "Sites" → "Add new site" → "Deploy manually"
3. `pdfmaster-frontend` 폴더 드래그앤드롭
4. 자동 배포 완료!

#### Step 4: Railway 배포
1. [railway.app](https://railway.app) 가입
2. "Deploy from GitHub" 
3. `pdfmaster-backend` 저장소 연결
4. 환경변수 설정
5. 배포 URL 받기

#### Step 5: CORS 설정
```javascript
// server.js에서 CORS 업데이트
app.use(cors({
    origin: ['https://your-netlify-site.netlify.app', 'https://yourdomain.com'],
    credentials: true
}));
```

---

## 🌟 방법 2: Netlify + Render 

### 💰 비용
- **Netlify**: 무료 (프론트엔드)
- **Render**: 무료~$7/월 (백엔드)
- **총 비용**: $0~7/월

### 📋 배포 과정
1. 프론트엔드 → Netlify (위와 동일)
2. 백엔드 → [render.com](https://render.com)
3. 무료 플랜 가능 (제한적)

---

## 🌟 방법 3: 완전 서버리스 (고급)

### 💡 Netlify Functions 활용
```javascript
// netlify/functions/convert.js
exports.handler = async (event, context) => {
    // PDF 변환 로직을 서버리스 함수로
    // 외부 API (Adobe PDF Services 등) 활용
};
```

### 장점
- ✅ 완전 무료 가능
- ✅ 서버 관리 불필요

### 단점  
- ❌ 복잡한 구현
- ❌ 외부 API 의존성

---

## 📊 비교표

| 방법 | 비용/월 | 난이도 | 성능 | 추천도 |
|------|---------|---------|------|--------|
| **Netlify + Railway** | $5 | ⭐⭐ | ⭐⭐⭐⭐ | 🏆 |
| **Netlify + Render** | $0-7 | ⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐ |
| **Netlify Functions** | $0 | ⭐⭐⭐⭐⭐ | ⭐⭐ | ⭐⭐ |
| **Vercel (원래)** | $0-20 | ⭐ | ⭐⭐⭐⭐⭐ | 🏆🏆 |

---

## 🎯 단계별 실행 가이드

### 🚀 **즉시 시작 (Netlify + Railway)**

#### 1. 프론트엔드 분리 (5분)
```bash
# 새 폴더 생성
mkdir netlify-frontend
cd netlify-frontend

# 필요한 파일만 복사
cp ../index.html .
cp ../styles.css .
cp ../script.js .
```

#### 2. API URL 수정 (3분)
```javascript
// script.js 상단에 추가
const API_BASE_URL = 'https://pdfmaster-api.railway.app'; // 나중에 변경
```

#### 3. Netlify 업로드 (2분)
1. [netlify.com](https://netlify.com) 가입
2. 폴더 드래그앤드롭
3. 배포 완료!

#### 4. Railway 백엔드 배포 (10분)
1. 백엔드 폴더 GitHub 업로드
2. [railway.app](https://railway.app) 연결
3. 환경변수 설정
4. 배포 URL 확인

#### 5. 연결 완료 (2분)
- 프론트엔드에서 Railway URL로 API 요청
- CORS 설정 확인

---

## 💡 **결론 및 추천**

### 🥇 **가장 쉬운**: Vercel (원래 방법)
- 한 번에 모든 것 배포
- $0-20/월

### 🥈 **Netlify 고집**: Netlify + Railway  
- 프론트엔드/백엔드 분리
- $5/월

### 🥉 **완전 무료**: Netlify + Render 무료플랜
- 제한적이지만 무료
- $0/월

---

## ⚡ **빠른 결정 가이드**

**Netlify를 꼭 쓰고 싶다면**: Netlify + Railway ($5/월)
**가장 쉬운 방법**: Vercel ($0-20/월)  
**완전 무료**: Netlify + Render 무료 ($0/월)

어떤 방법을 선택하시겠어요?