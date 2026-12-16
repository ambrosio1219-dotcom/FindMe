import Image from "next/image";
import { TitanicDashboard } from "@/components/titanic-dashboard";
import titanicHero from "./titanic-hero.jpg";

// 위쪽 가운데 히어로 사진(최대 너비 1024px) + 생존자 예측 대시보드(components/titanic-dashboard.tsx). 링크 아이콘은 공통 푸터로 옮김
// [수정 12/16] 화면 높이의 40% 대신 가로로 긴 배너(작은 화면 2:1, 넓은 화면 3:1). 사진에서 배가 세로 30~74%에 있어서
//   세로 54% 지점을 기준으로 자르면 3:1에서도 굴뚝 꼭대기부터 선체 아래까지 들어감
// 사진: F. G. O. Stuart, 1912년 4월 10일 사우샘프턴 출항, 퍼블릭 도메인 (commons.wikimedia.org/wiki/File:RMS_Titanic_3.jpg)
export default function TitanicPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <Image
        src={titanicHero}
        alt="바다 위를 항해하는 타이타닉호 흑백 사진"
        priority
        sizes="(max-width: 1024px) 100vw, 1024px"
        className="mx-auto aspect-[2/1] w-full max-w-5xl rounded-xl object-cover object-[center_54%] sm:aspect-[3/1]"
      />
      <TitanicDashboard />
    </div>
  );
}
