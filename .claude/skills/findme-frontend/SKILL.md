---
name: findme-frontend
description: "프론트엔드 서버 실행 명령어"
disable-model-invocation: true
---

## 기본 흐름

```
cd frontend
npm ci
npm run dev
```

명령은 PowerShell로, 저장소 루트(`FindMe/`)에서 시작한다. 위 순서대로 하되, 아래 필수규칙(MUST)에 걸리는 단계는 규칙을 따른다.

## 필수규칙 (MUST)

이 스킬을 실행할 때 Claude는 아래 절차를 반드시(MUST) 따른다.

### 1. 이미 실행 중인지 확인

1. 5173 포트를 쓰는 프로세스가 있는지 확인한다. (`Get-NetTCPConnection -LocalPort 5173 -State Listen`)
2. 이미 Next.js 개발 서버가 떠 있으면 새로 띄우지 않는다. 같은 포트로 하나 더 띄우면 충돌한다.
   - `http://127.0.0.1:5173/`이 200이면 그대로 쓰고 사용자에게 알린다.
   - 응답이 없거나 Next.js가 아닌 프로그램이 포트를 쓰고 있으면 멈추고 사용자에게 확인한다. 임의로 끄지 않는다.

### 2. 패키지 설치 (`npm ci`)

1. `npm ci`는 `node_modules`를 지우고 다시 설치한다. 개발 서버가 떠 있는 동안에는 실행하지 않는다. 실행 중인 서버가 깨지거나 Windows 파일 잠금 때문에 실패한다.
2. 서버가 이미 떠 있으면 `npm ci` 대신 `npm ls --depth=0`으로 빠지거나 버전이 맞지 않는 패키지가 없는지만 확인한다.
3. 다시 설치가 필요하면 사용자에게 확인을 받은 뒤 창과 그 안의 프로세스를 같이 끄고(`taskkill /PID <창 PID> /T /F`) `npm ci`를 실행한다.

### 3. 서버 실행

1. 서버는 새 PowerShell 창에서 띄운다. 창 제목은 `FindMe frontend :5173`으로 한다.
   - 이 세션의 백그라운드로 띄우면 창이 보이지 않아 사용자가 로그를 볼 수 없다.

```powershell
Start-Process powershell -WorkingDirectory (Resolve-Path frontend).Path -ArgumentList '-NoExit','-Command',"`$host.UI.RawUI.WindowTitle='FindMe frontend :5173'; npm run dev"
```

### 4. 확인과 보고

1. `http://127.0.0.1:5173/`이 200을 낼 때까지 최대 30초 기다린다.
   - 30초 안에 응답이 없으면 `FindMe frontend :5173` 창의 에러를 확인하라고 사용자에게 알린다.
2. 끝나면 아래를 짧게 보고한다.
   - 서버 상태: 새로 띄움 / 이미 실행 중
   - `npm ci` 결과: 실행 안 함(이유) / 설치한 패키지 수와 취약점 수
   - 접속 주소: `http://127.0.0.1:5173`
