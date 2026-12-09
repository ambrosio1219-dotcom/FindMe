import Image from "next/image";
import { TitanicDashboard } from "@/components/titanic-dashboard";
import titanicHero from "./titanic-hero.jpg";

// 위쪽 가운데 히어로 사진(최대 너비 1024px, 화면 높이의 40%. 배가 덜 잘리게 세로 52% 지점 기준으로 자름)
// + 생존자 예측 대시보드(components/titanic-dashboard.tsx). 링크 아이콘은 공통 푸터로 옮김
// 사진: F. G. O. Stuart, 1912년 4월 10일 사우샘프턴 출항, 퍼블릭 도메인 (commons.wikimedia.org/wiki/File:RMS_Titanic_3.jpg)
export default function TitanicPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 bg-background p-4 font-sans">
      <Image
        src={titanicHero}
        alt="바다 위를 항해하는 타이타닉호 흑백 사진"
        priority
        sizes="(max-width: 1024px) 100vw, 1024px"
        className="mx-auto h-[40svh] w-full max-w-5xl rounded-md object-cover object-[center_52%]"
      />
      <TitanicDashboard />
    </div>
  );
}
