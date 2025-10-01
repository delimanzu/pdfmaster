# 🚀 PDFMaster 배포 가이드

## 📋 배포 전 체크리스트

### ✅ 준비사항
- [ ] Node.js 16+ 설치 확인
- [ ] 도메인 구매 완료
- [ ] 호스팅 서비스 선택
- [ ] Google AdSense 계정 준비
- [ ] Google Analytics 계정 준비

---

## 🌟 방법 1: Vercel 배포 (추천)

### 장점
- ✅ **무료로 시작** (Pro는 $20/월)
- ✅ 자동 HTTPS 및 CDN
- ✅ GitHub 연동으로 자동 배포
- ✅ 전 세계 고속 네트워크

### 단계별 가이드

#### 1. 준비 작업
```bash
# 1. GitHub 저장소 생성
git init
git add .
git commit -m "Initial PDFMaster deployment"
git remote add origin https://github.com/yourusername/pdfmaster.git
git push -u origin main
```

#### 2. Vercel 설정
1. [vercel.com](https://vercel.com) 회원가입
2. "Import Project" 클릭
3. GitHub 저장소 선택
4. 환경변수 설정:
   ```
   NODE_ENV=production
   PORT=3000
   GOOGLE_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXX
   GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX
   ```

#### 3. 도메인 연결
1. Vercel 대시보드 → Domains
2. 구매한 도메인 추가
3. DNS 설정 (네임서버 변경)

#### 4. 비용
- **무료 플랜**: 월 100GB 대역폭
- **Pro 플랜**: $20/월 (상업적 사용 추천)

---

## 🌟 방법 2: DigitalOcean 배포

### 장점
- ✅ **완전한 서버 제어**
- ✅ 저렴한 비용 ($6/월부터)
- ✅ 확장성 좋음

### 단계별 가이드

#### 1. 서버 생성
1. [digitalocean.com](https://digitalocean.com) 회원가입
2. **Droplet 생성** (Ubuntu 22.04, $6/월)
3. SSH 키 설정

#### 2. 서버 설정
```bash
# SSH 접속
ssh root@your-server-ip

# 필수 소프트웨어 설치
apt update && apt upgrade -y
apt install nginx nodejs npm git certbot python3-certbot-nginx -y

# Node.js 최신버전 설치
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt-get install -y nodejs

# PM2 설치 (프로세스 관리)
npm install -g pm2
```

#### 3. 프로젝트 배포
```bash
# 프로젝트 클론
git clone https://github.com/yourusername/pdfmaster.git
cd pdfmaster

# 의존성 설치
npm install

# 환경변수 설정
nano .env
# (환경변수 내용 입력)

# PM2로 실행
pm2 start server.js --name "pdfmaster"
pm2 startup
pm2 save
```

#### 4. Nginx 설정
```bash
# Nginx 설정 파일 생성
nano /etc/nginx/sites-available/pdfmaster

# 다음 내용 입력:
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# 설정 활성화
ln -s /etc/nginx/sites-available/pdfmaster /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx

# SSL 인증서 설치
certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

#### 5. 비용
- **Basic Droplet**: $6/월 (1GB RAM, 25GB SSD)
- **Professional Droplet**: $12/월 (2GB RAM, 50GB SSD)

---

## 🌟 방법 3: Railway 배포

### 장점
- ✅ **개발자 친화적**
- ✅ 간단한 설정
- ✅ 자동 스케일링

### 단계별 가이드

#### 1. Railway 설정
1. [railway.app](https://railway.app) 회원가입
2. "Deploy from GitHub" 선택
3. 저장소 연결

#### 2. 환경변수 설정
```
NODE_ENV=production
PORT=$PORT
GOOGLE_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXX
GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX
```

#### 3. 도메인 연결
1. Railway 대시보드 → Settings → Domains
2. 커스텀 도메인 추가

#### 4. 비용
- **무료 플랜**: $0/월 (제한적)
- **Pro 플랜**: $20/월

---

## 💰 예상 운영 비용 (월간)

| 항목 | Vercel | DigitalOcean | Railway |
|------|--------|--------------|---------|
| **호스팅** | $0-20 | $6-12 | $5-20 |
| **도메인** | $1 | $1 | $1 |
| **SSL** | 무료 | 무료 | 무료 |
| **총 비용** | **$1-21** | **$7-13** | **$6-21** |

---

## 🎯 배포 후 해야 할 일

### 1. Google 서비스 연동
```bash
# .env 파일에 실제 값 입력
GOOGLE_ADSENSE_CLIENT_ID=ca-pub-1234567890123456
GOOGLE_ANALYTICS_ID=G-ABCD1234EF
```

### 2. DNS 설정
- **A 레코드**: yourdomain.com → 서버 IP
- **CNAME**: www.yourdomain.com → yourdomain.com

### 3. 성능 모니터링
- Google Analytics 설정
- 서버 모니터링 설정
- 에러 로그 확인

### 4. SEO 등록
- Google Search Console 등록
- Bing Webmaster Tools 등록
- 사이트맵 제출 (yourdomain.com/sitemap.xml)

---

## 🚨 문제 해결

### 일반적인 문제들

#### 1. 파일 업로드 오류
```bash
# 디렉토리 권한 확인
chmod 755 uploads/ converted/ temp/
```

#### 2. 메모리 부족
```bash
# PM2 재시작
pm2 restart pdfmaster
```

#### 3. SSL 인증서 갱신
```bash
# 자동 갱신 설정
crontab -e
# 추가: 0 12 * * * /usr/bin/certbot renew --quiet
```

---

## 💡 최종 추천

### 🥇 **초보자**: Vercel
- 가장 쉬운 배포
- 자동 관리
- 무료로 시작 가능

### 🥈 **중급자**: DigitalOcean
- 완전한 제어
- 저렴한 비용
- 확장성 좋음

### 🥉 **프로**: AWS/GCP
- 최고 성능
- 글로벌 확장
- 복잡한 설정

---

**🎯 수익 예상**: 월 방문자 10,000명 기준 $50-200 AdSense 수익 가능!