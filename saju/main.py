from fastapi import FastAPI

app = FastAPI()


# 서버 상태 확인: 배포 후 saju.paulrs.com/health 로 살아 있는지 본다
@app.get("/health")
def health():
    return {"status": "ok"}
