# [추가 12/22] 메일 대화를 화면에 보여 줄 때의 규칙 (옛 service/inbox_service.py에서 옮김). 계산만 하고 네트워크는 모른다
import re
from html.parser import HTMLParser
from typing import Any


# HTML 메일을 글자로: 태그·스크립트·스타일은 버리고 문단·줄바꿈만 살린다 (화면에 HTML을 넣지 않기 위해)
class _TextExtractor(HTMLParser):
    BREAKS = {"br", "p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "table"}
    HIDDEN = {"script", "style", "head", "title"}

    def __init__(self):
        super().__init__()
        self.parts: list[str] = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.HIDDEN:
            self.hidden += 1
        elif tag in self.BREAKS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.HIDDEN:
            self.hidden = max(0, self.hidden - 1)
        elif tag in self.BREAKS:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def html_to_text(html: str) -> str:
    parser = _TextExtractor()
    parser.feed(html)
    parser.close()
    text = re.sub(r"[ \t]+\n", "\n", "".join(parser.parts))
    return re.sub(r"\n{3,}", "\n\n", text).strip()


# 이 메일에 답장하면 받는 사람 (Resend 답장 API 규칙과 같게: 받은 메일은 회신 주소, 없으면 보낸 사람 / 보낸 메일은 그 받는 사람)
def reply_recipients(item: dict[str, Any]) -> list[str]:
    if item.get("direction") == "outbound":
        return item.get("to") or []
    return item.get("reply_to") or ([item["from"]] if item.get("from") else [])
