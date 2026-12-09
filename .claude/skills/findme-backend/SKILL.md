---
name: findme-backend
description: "백엔드 서버 실행 명령어"
disable-model-invocation: true
---

## 기본 흐름

```
cd backend
conda init powershell
& "$(conda info --base)\shell\condabin\conda-hook.ps1"
conda activate venv
conda env list
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload
```

명령은 PowerShell로, 저장소 루트(`FindMe/`)에서 시작한다. 위 순서대로 하되, 아래 필수규칙(MUST)에 걸리는 단계는 규칙을 따른다.

## 필수규칙 (MUST)

이 스킬을 실행할 때 Claude는 아래 절차를 반드시(MUST) 따른다.

### 1. 이미 실행 중인지 확인

1. 8080 포트를 쓰는 프로세스가 있는지 확인한다. (`Get-NetTCPConnection -LocalPort 8080 -State Listen`)
2. 이미 uvicorn이 떠 있으면 새로 띄우지 않는다. 같은 포트로 하나 더 띄우면 충돌한다.
   - `http://127.0.0.1:8080/openapi.json`이 200이면 그대로 쓰고 사용자에게 알린다.
   - 응답이 없거나 uvicorn이 아닌 프로그램이 포트를 쓰고 있으면 멈추고 사용자에게 확인한다. 임의로 끄지 않는다.

### 2. 환경 준비

1. `conda init powershell`은 PowerShell 프로필 파일을 고친다. `conda activate venv`가 실패할 때만 실행한다.
2. `conda env list`에서 `venv`에 `*` 표시가 있는지 확인한다.
3. `pip install -r requirements.txt`로 패키지를 맞춘다.
   - 서버가 이미 떠 있는데 새 패키지가 설치됐으면 사용자에게 알린다. `--reload`는 `.py` 변경만 감지하므로 서버를 재시작해야 반영된다.

### 3. 서버 실행

1. 서버는 새 PowerShell 창에서 띄운다. 창 제목은 `FindMe backend :8080`으로 한다.
   - 이 세션의 백그라운드로 띄우면 창이 보이지 않고, 코드 변경 자동 반영(`--reload`)이 안 될 수 있다.

```powershell
$py = "$(conda info --base)\envs\venv\python.exe"
Start-Process powershell -WorkingDirectory (Resolve-Path backend).Path -ArgumentList '-NoExit','-Command',"`$host.UI.RawUI.WindowTitle='FindMe backend :8080'; & '$py' -m uvicorn main:app --host 127.0.0.1 --port 8080 --reload"
```

2. 재시작이 필요하면 사용자에게 확인을 받은 뒤 창과 그 안의 프로세스를 같이 끄고(`taskkill /PID <창 PID> /T /F`) 다시 띄운다.

### 4. 확인과 보고

1. `http://127.0.0.1:8080/openapi.json`이 200을 낼 때까지 최대 30초 기다린다.
   - 30초 안에 응답이 없으면 `FindMe backend :8080` 창의 에러를 확인하라고 사용자에게 알린다.
2. 끝나면 아래를 짧게 보고한다.
   - 서버 상태: 새로 띄움 / 이미 실행 중
   - 패키지 설치 결과: 변화 없음 / 새로 설치된 패키지
   - API 문서 주소: `http://127.0.0.1:8080/docs`
