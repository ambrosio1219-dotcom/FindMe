import { PassengerTable } from "@/components/passenger-table";

// 타이타닉 학습 데이터 명단 페이지 (타이타닉 대시보드 학습 데이터 칸의 "명단" 버튼으로 들어옴)
// [수정 12/11] train.csv 열 12개를 한글 머리글로 쓴 빈 표 (표는 components/passenger-table.tsx, 세 명단 페이지가 같이 씀)
export default function TitanicPassengersPage() {
  return <PassengerTable title="학습 데이터 명단" source="train.csv" showSurvived />;
}
