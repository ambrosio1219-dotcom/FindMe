import { PassengerTable } from "@/components/passenger-table";

// [추가 12/11] 타이타닉 학습 데이터 생존자 명단 페이지 (타이타닉 대시보드 학습 데이터 생존자 칸의 "명단" 버튼으로 들어옴)
// train.csv 열 12개를 한글 머리글로 쓴 빈 표. 명단(train.csv 중 생존자)은 나중에 백엔드에서 받아 채움
export default function TitanicSurvivorsPage() {
  return <PassengerTable title="학습 데이터 생존자 명단" source="train.csv · 생존자" showSurvived />;
}
