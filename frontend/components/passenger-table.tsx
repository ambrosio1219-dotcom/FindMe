import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// [추가 12/11] 타이타닉 승객 명단 표 (학습 데이터·테스트 데이터·학습 데이터 생존자 명단 페이지가 같이 씀)
// CSV 열을 한글로 바꿔 표의 머리글로 씀. 표 내용은 나중에 백엔드에서 받아 채울 자리라 지금은 비어 있음
// key는 백엔드 Passenger(backend/titanic/model/passenger.py)의 속성 이름, 괄호는 CSV 원래 열 이름
const COLUMNS = [
  { key: "passenger_id", label: "승객 번호" }, // PassengerId
  { key: "survived", label: "생존 여부" }, // Survived (test.csv에는 없음)
  { key: "pclass", label: "객실 등급" }, // Pclass
  { key: "name", label: "이름" }, // Name
  { key: "sex", label: "성별" }, // Sex
  { key: "age", label: "나이" }, // Age
  { key: "sibsp", label: "형제·배우자 수" }, // SibSp
  { key: "parch", label: "부모·자녀 수" }, // Parch
  { key: "ticket", label: "티켓 번호" }, // Ticket
  { key: "fare", label: "운임" }, // Fare
  { key: "cabin", label: "객실 번호" }, // Cabin
  { key: "embarked", label: "승선 항구" }, // Embarked
];

// showSurvived: test.csv에는 생존 여부 열이 없어서 테스트 데이터 명단은 false
export function PassengerTable({ title, source, showSurvived }: { title: string; source: string; showSurvived: boolean }) {
  const columns = showSurvived ? COLUMNS : COLUMNS.filter((column) => column.key !== "survived");
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <Card className="mx-auto w-full max-w-5xl">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{source}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <TableHead key={column.key}>{column.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody />
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
