// 온보딩 가이드 투어 설정 (driver.js)
// 각 스텝별 하이라이트 + 설명

import { driver, type DriveStep } from "driver.js";

const TOUR_DONE_KEY = "secondCareer.tourDone.v1";

export function hasTourDone(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(TOUR_DONE_KEY) === "1";
}

export function markTourDone() {
  try {
    localStorage.setItem(TOUR_DONE_KEY, "1");
  } catch {}
}

export function resetTour() {
  try {
    localStorage.removeItem(TOUR_DONE_KEY);
  } catch {}
}

// 스텝별 투어 설정
const STEP_TOURS: Record<number, DriveStep[]> = {
  0: [
    {
      element: "[data-tour='consent-box']",
      popover: {
        title: "서비스 안내",
        description:
          "세컨드 커리어의 핵심 원칙을 확인해주세요. 직전 연봉은 절대 공개되지 않습니다.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: "[data-tour='consent-check']",
      popover: {
        title: "동의 체크",
        description: "내용을 읽으신 후 체크하시면 다음 단계로 넘어갈 수 있어요.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: "[data-tour='next-btn']",
      popover: {
        title: "다음으로",
        description: "체크 후 이 버튼을 눌러주세요.",
        side: "top",
        align: "end",
      },
    },
  ],
  1: [
    {
      element: "[data-tour='years-exp']",
      popover: {
        title: "경력 연차",
        description: "총 경력 연수를 입력해주세요. 예: 22",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: "[data-tour='job-category']",
      popover: {
        title: "직무 선택",
        description: "본인의 주요 직무를 하나 선택하세요.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: "[data-tour='region']",
      popover: {
        title: "근무 희망 지역",
        description: "재택/원격도 선택할 수 있어요.",
        side: "top",
        align: "center",
      },
    },
    {
      element: "[data-tour='emp-types']",
      popover: {
        title: "근무 형태",
        description: "여러 개를 동시에 선택할 수 있어요. 자문, 프로젝트 등도 가능합니다.",
        side: "top",
        align: "center",
      },
    },
  ],
  2: [
    {
      element: "[data-tour='salary-notice']",
      popover: {
        title: "비공개 보장",
        description:
          "직전 연봉은 내부 매칭에만 쓰이고, 기업에는 절대 공개되지 않아요.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: "[data-tour='prev-salary']",
      popover: {
        title: "직전 연봉",
        description: "밴드로만 선택합니다. 정확한 숫자는 필요 없어요.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: "[data-tour='desired-salary']",
      popover: {
        title: "희망 연봉",
        description:
          "본인이 수용 가능한 범위를 선택하세요. 이 정보만 기업에 보입니다.",
        side: "bottom",
        align: "start",
      },
    },
  ],
  3: [
    {
      element: "[data-tour='resume-helper']",
      popover: {
        title: "이력서가 없으신가요?",
        description:
          "대화로 이력서를 만들어 드려요. 편하게 말씀하시면 문서가 자동 생성됩니다.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: "[data-tour='resume-upload']",
      popover: {
        title: "이력서 업로드",
        description:
          "파일을 올리면 경력·강점이 자동으로 분석됩니다. PDF, DOCX 지원.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: "[data-tour='strengths']",
      popover: {
        title: "강점 태그",
        description:
          "이력서에서 자동 추출되지만, 직접 추가·수정도 가능해요. 3~5개 입력.",
        side: "top",
        align: "start",
      },
    },
  ],
  4: [
    {
      element: "[data-tour='visibility']",
      popover: {
        title: "공개 범위 선택",
        description:
          "기업에게 어떻게 보일지 결정합니다. 언제든 변경할 수 있어요.",
        side: "bottom",
        align: "center",
      },
    },
    {
      element: "[data-tour='review']",
      popover: {
        title: "최종 확인",
        description:
          "입력한 내용을 확인하고, 등록 완료 버튼을 누르면 제출됩니다.",
        side: "top",
        align: "center",
      },
    },
  ],
};

export function startStepTour(step: number) {
  const steps = STEP_TOURS[step];
  if (!steps) return;

  // DOM이 렌더링될 시간을 줌
  setTimeout(() => {
    // 실제 존재하는 요소만 필터링
    const validSteps = steps.filter(
      (s) => s.element && document.querySelector(s.element as string)
    );
    if (validSteps.length === 0) return;

    const d = driver({
      showProgress: true,
      showButtons: ["next", "previous", "close"],
      nextBtnText: "다음",
      prevBtnText: "이전",
      doneBtnText: "알겠어요",
      progressText: "{{current}} / {{total}}",
      steps: validSteps,
      onDestroyStarted: () => {
        d.destroy();
      },
    });

    d.drive();
  }, 400);
}
