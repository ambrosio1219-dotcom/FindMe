# [추가 12/22] 경찰서 위치 터미널 명령(입력 어댑터) = 터미널에서 유스케이스를 부르고 결과를 표로 보여 주는 곳 (옛 gmap_service.py의 실행 부분)
# 실행: backend 폴더에서 python -m spokes.workspace.seoul.adapter.inbound.cli.police_station_cli
# 주의: 실제 구글 API를 25번 이상 부르고(무료 사용량) data/police_station.csv를 덮어쓴다
from ....use_cases.interactors.police_station_interactor import PoliceStationInteractor
from ...outbound.gateway.google_geocoding_gateway import GoogleGeocodingGateway
from ...outbound.repositories.seoul_file_repository import SeoulFileRepository


def print_table(headers: list[str], body: list[list[str]]) -> None:
    # [추가 12/17] 조회 결과를 터미널에 표로 출력한다: 구 가나다순, 주소는 앞의 "대한민국 서울특별시"를 뗀다
    # 한글은 터미널에서 두 칸을 차지해서 글자 수가 아니라 화면 너비로 칸을 맞춘다
    import unicodedata

    def width(text: str) -> int:
        return sum(2 if unicodedata.east_asian_width(char) in "WF" else 1 for char in text)

    sizes = [max(width(cells[i]) for cells in [headers, *body]) + 2 for i in range(len(headers))]

    def border(left: str, middle: str, right: str) -> str:
        return left + middle.join("─" * size for size in sizes) + right

    def line(cells: list[str], center: bool) -> str:
        parts = []
        for text, size in zip(cells, sizes):
            gap = size - width(text)
            before = gap // 2 if center else 1  # 머리글은 가운데, 내용은 왼쪽 정렬
            parts.append(" " * before + text + " " * (gap - before))
        return "│" + "│".join(parts) + "│"

    print(border("┌", "┬", "┐"))
    print(line(headers, center=True))
    for cells in body:
        print(border("├", "┼", "┤"))
        print(line(cells, center=False))
    print(border("└", "┴", "┘"))


def main() -> None:
    service = PoliceStationInteractor(GoogleGeocodingGateway(), SeoulFileRepository())
    rows = service.extract_police().to_dict("records")
    print_table(service.TABLE_HEADERS, service.table_rows(rows))
    print(f"저장했습니다: {service.save_police(rows)}")


if __name__ == "__main__":
    main()
