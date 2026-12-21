# [추가 12/21] 프론트 주소 허용 목록 (main.py에서 옮김). main.py의 CORS·require_frontend와 구글 로그인 돌아올 주소 확인(launcher/login)이 같이 쓴다
# main.py에 두면 launcher/login이 main을 다시 불러와 순환 import가 되어 따로 뺐다 (supabase_db.py와 같은 이유). 프론트 주소가 바뀌면 여기를 고친다
FRONTEND_ORIGINS = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "https://find-me-ten-eta.vercel.app",  # Vercel 프론트(find-me)
    "https://www.paulrs.com",  # 운영 도메인 (paulrs.com은 www로 리다이렉트)
    "https://paulrs.com",  # 운영 도메인 (www.paulrs.com은 paulrs.com으로 리다이렉트)
    "https://www.paulrs.com",  # 운영 도메인 (API 서버)
]
