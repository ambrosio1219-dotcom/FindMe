import { PassengerTable } from "@/components/passenger-table";

// [추가 12/11] 타이타닉 테스트 데이터 명단 페이지 (타이타닉 대시보드 테스트 데이터 칸의 "명단" 버튼으로 들어옴)
// test.csv 열 11개(생존 여부 없음)를 한글 머리글로 쓴 빈 표. 명단은 나중에 백엔드에서 받아 채움
export default function TitanicTestPassengersPage() {
  return <PassengerTable title="테스트 데이터 명단" source="test.csv" showSurvived={false} />;
}
