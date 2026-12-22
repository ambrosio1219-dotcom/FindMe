# [추가 12/22] mail DTO = 유스케이스에 들어오고 나가는 데이터 모양 (model/mail_model.py에서 옮김). main.py와 인터랙터, 관리자 메일함(launcher/inbox)이 같이 쓴다
from pydantic import BaseModel, ConfigDict, Field

# [추가 12/18] 회신받을 이메일 형식: 공백·줄바꿈 없이 "아이디@도메인.최상위"
# 줄바꿈을 막아서 메일 머리글(Reply-To·제목)에 다른 값이 끼어들지 못하게 한다
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


# [추가 12/18] POST /send-email(main.py) 요청의 글 부분 (폼 필드 reply_to·message, 프론트 components/mail-dialog.tsx가 FormData로 보냄)
# 첨부 파일(폼 필드 files)은 main.py가 따로 받고, 개수·형식·크기는 MailInteractor가 검사한다
class MailRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)  # 앞뒤 공백을 지워서 공백만 쓴 내용은 빈 값(422)이 된다

    reply_to: str = Field(max_length=254, pattern=EMAIL_PATTERN)  # 답장을 받을 사용자 이메일
    message: str = Field(min_length=1, max_length=5000)  # 보낼 내용


# [추가 12/18] POST /send-email 응답 (프론트 components/mail-dialog.tsx의 MailResult 타입과 필드명 일치)
class MailResult(BaseModel):
    sent: bool  # 보냈으면 True. 못 보내면 응답 대신 오류(400·502·503)가 간다
