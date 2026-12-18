"use client";

import { useState } from "react";
import { SeoulMap } from "./seoul-map";
import { SimulationForm, type AllocationResult } from "./simulation-form";

// [추가 12/18] 09 영역: 교수님 페이지와 같은 자리(시뮬레이션 설정 → 지도). 교수님은 아래에 AgentOutlook이 더 있음
// 페이지가 서버 컴포넌트라, 설정의 배분 결과를 표·지도에 넘기는 상태를 여기서 들고 있다(교수님은 page.tsx에 있음)
// [수정 12/18] 교수님 58bb0bb처럼 결과를 SimulationForm(result)과 SeoulMap(allocation)에 함께 넘긴다. 지도 설명은 SeoulMap 안에 있다
export function SeoulSimulation() {
  const [allocation, setAllocation] = useState<AllocationResult | null>(null);

  return (
    <div className="space-y-6">
      <SimulationForm result={allocation} onResult={setAllocation} />
      <SeoulMap allocation={allocation} />
    </div>
  );
}
