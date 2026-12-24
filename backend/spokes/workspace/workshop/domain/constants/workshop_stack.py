# [추가 12/23] 라운지에서 고르는 기술 스택. 화면 frontend/components/workshop-roles.ts의 StackId와 같게 맞춘다 (이름은 화면이 붙임)
# [수정 12/24] 스택 하나가 아니라 역할(workshop_role.py)을 고르고 그 안에서 여러 개 고르게 바꾸면서 13개를 더함
from typing import Literal

StackId = Literal[
    "nextjs", "typescript", "zustand", "flutter",  # 프론트·앱
    "html", "css", "tailwindcss", "shadcn_ui", "figma",  # 화면 꾸미기
    "python", "fastapi", "pydantic",  # 백엔드
    "sql", "postgresql", "supabase",  # DB
    "pandas", "scikit_learn", "spark", "langchain", "langgraph",  # 데이터·AI
    "aws", "vercel", "cloudflare", "linux",  # 클라우드·서버
    "docker", "kubernetes", "github_actions", "terraform",  # 배포 자동화
    "sentry", "grafana", "prometheus",  # 지켜보기
]
