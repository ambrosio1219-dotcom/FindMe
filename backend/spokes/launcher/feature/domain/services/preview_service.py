# [추가 12/22] 업로드 미리보기 표를 화면에 보여 줄 때의 규칙 (옛 service/feature_service.py에서 옮김). 계산만 하고 파일은 모른다
PREVIEW_ROWS = 100  # [추가 12/16] 미리보기로 보내는 최대 행 수 (지금 data 폴더 파일은 모두 31행 이하라 전부 보인다)


# [추가 12/16] 열 번호 → 엑셀 열 이름: 0 → A, 25 → Z, 26 → AA
def column_letter(index: int) -> str:
    letters = ""
    index += 1
    while index:
        index, rest = divmod(index - 1, 26)
        letters = chr(ord("A") + rest) + letters
    return letters


# [추가 12/16] 칸 하나를 화면에 보일 문자열로: 빈 칸은 None, 935.0처럼 소수점 아래가 0인 실수는 "935"
# (엑셀은 숫자를 실수로 저장해서, 빈 칸이 섞인 열은 pandas가 정수도 실수로 읽는다)
def cell_text(value: object) -> str | None:
    if value is None or value == "":
        return None
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)
