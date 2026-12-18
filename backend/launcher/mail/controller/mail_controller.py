# [추가 12/18] 메일 컨트롤러 = POST /mail (푸터 메일 아이콘 → components/mail-dialog.tsx "메일 보내기" 창)
# 로그인 없이 누구나 보낼 수 있어서 main.py가 require_frontend를 걸어 우리 화면에서 온 요청만 받는다
# 글(reply_to·message)은 MailRequest로 검증하고(형식이 틀리면 422), 보내기는 MailService에 맡긴다
import logging
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from launcher.mail.model.mail_model import MailRequest, MailResult
from launcher.mail.service.mail_service import AttachmentError, MailConfigError, MailSendError, MailService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/mail")
mail_service = MailService()


@router.post("", response_model=MailResult)
async def send_mail(
    mail: Annotated[MailRequest, Form()],
    files: Annotated[list[UploadFile] | None, File()] = None,
) -> MailResult:
    try:
        return await mail_service.send(mail, files or [])
    except AttachmentError as error:
        raise HTTPException(400, str(error)) from error
    except MailConfigError as error:
        logger.error("메일 보내기 설정 없음: %s", error)
        raise HTTPException(503, "메일 보내기가 아직 준비되지 않았어요. 주소를 복사해 직접 보내 주세요.") from error
    except MailSendError as error:
        logger.error("메일 보내기 실패: %s", error)
        raise HTTPException(502, "메일을 보내지 못했어요. 잠시 후 다시 시도하거나 주소를 복사해 직접 보내 주세요.") from error
