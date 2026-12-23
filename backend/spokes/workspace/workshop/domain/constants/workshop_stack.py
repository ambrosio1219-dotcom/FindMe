# [추가 12/23] 라운지에서 고르는 기술 스택 18개. 화면 frontend/components/workshop-stacks.ts의 StackId와 같게 맞춘다 (이름·역할·모습은 화면이 붙임)
from typing import Literal

StackId = Literal[
    "nextjs", "typescript", "tailwindcss", "shadcn_ui", "zustand", "flutter",  # 프론트·앱
    "python", "fastapi", "pydantic",  # 백엔드
    "postgresql", "supabase",  # DB
    "pandas", "scikit_learn", "spark", "langchain", "langgraph",  # 데이터·AI
    "aws", "vercel",  # 클라우드
]
