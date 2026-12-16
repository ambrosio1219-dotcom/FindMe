from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI()
FRONTEND_ORIGINS = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "https://find-me-ten-eta.vercel.app",  # Vercel 프론트(find-me)
    "https://www.paulrs.com",  # 운영 도메인 (paulrs.com은 www로 리다이렉트)
    "https://paulrs.com",  # 운영 도메인 (www.paulrs.com은 paulrs.com으로 리다이렉트)
    
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


# 서버 상태 확인: 배포 후 saju.paulrs.com/health 로 살아 있는지 본다
@app.get("/health")
def health():
    return {"status": "ok"}
