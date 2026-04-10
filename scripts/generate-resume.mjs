import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, BorderStyle, Table, TableRow, TableCell,
  WidthType
} from "docx";
import { writeFileSync } from "fs";

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: "맑은 고딕", size: 22 },
      },
    },
  },
  sections: [
    {
      properties: {},
      children: [
        // 이름
        new Paragraph({
          children: [new TextRun({ text: "김민준", bold: true, size: 48, font: "맑은 고딕" })],
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 },
        }),
        // 연락처
        new Paragraph({
          children: [new TextRun({ text: "010-1234-5678  |  minjun.kim@email.com  |  서울시 마포구 합정동", size: 20, color: "555555" })],
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),

        // 구분선
        new Paragraph({
          border: { bottom: { color: "6c5ce7", size: 6, style: BorderStyle.SINGLE } },
          spacing: { after: 300 },
        }),

        // 경력
        new Paragraph({
          children: [new TextRun({ text: "경  력", bold: true, size: 28, color: "6c5ce7" })],
          spacing: { before: 200, after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun({ text: "㈜디지털애드컴퍼니", bold: true, size: 24 }),
            new TextRun({ text: "  |  광고영업팀 대리  |  2022.03 ~ 현재", size: 22, color: "444444" }),
          ],
          spacing: { after: 120 },
        }),
        ...[
          "중소기업 대상 디지털 광고 패키지 영업 (월 평균 수주액 3,200만원)",
          "네이버·카카오·메타 광고 상품 제안서 작성 및 PT 진행",
          "신규 클라이언트 발굴 (분기별 평균 8개사 신규 계약)",
          "기존 고객사 30개사 유지관리 및 업셀링",
        ].map(
          (text) =>
            new Paragraph({
              children: [new TextRun({ text: `• ${text}`, size: 22 })],
              indent: { left: 300 },
              spacing: { after: 80 },
            })
        ),

        new Paragraph({ spacing: { after: 160 } }),

        new Paragraph({
          children: [
            new TextRun({ text: "㈜애드브릿지", bold: true, size: 24 }),
            new TextRun({ text: "  |  광고영업팀 사원  |  2020.07 ~ 2022.02", size: 22, color: "444444" }),
          ],
          spacing: { after: 120 },
        }),
        ...[
          "온라인 배너·검색광고 상품 영업",
          "제안서 및 캠페인 결과 보고서 작성",
          "CRM 시스템(Salesforce) 데이터 관리",
        ].map(
          (text) =>
            new Paragraph({
              children: [new TextRun({ text: `• ${text}`, size: 22 })],
              indent: { left: 300 },
              spacing: { after: 80 },
            })
        ),

        new Paragraph({
          border: { bottom: { color: "dddddd", size: 2, style: BorderStyle.SINGLE } },
          spacing: { before: 300, after: 300 },
        }),

        // 학력
        new Paragraph({
          children: [new TextRun({ text: "학  력", bold: true, size: 28, color: "6c5ce7" })],
          spacing: { after: 200 },
        }),
        new Paragraph({
          children: [
            new TextRun({ text: "한국외국어대학교", bold: true, size: 24 }),
            new TextRun({ text: "  |  경영학과 학사  |  2014.03 ~ 2020.02", size: 22, color: "444444" }),
          ],
          spacing: { after: 80 },
        }),

        new Paragraph({
          border: { bottom: { color: "dddddd", size: 2, style: BorderStyle.SINGLE } },
          spacing: { before: 300, after: 300 },
        }),

        // 자격증
        new Paragraph({
          children: [new TextRun({ text: "자격증", bold: true, size: 28, color: "6c5ce7" })],
          spacing: { after: 200 },
        }),
        ...[
          "구글 애즈 인증 자격증 (Google Ads Certification) | 2023.05",
          "네이버 검색광고 마케터 1급 | 2021.09",
          "운전면허 1종 보통",
        ].map(
          (text) =>
            new Paragraph({
              children: [new TextRun({ text: `• ${text}`, size: 22 })],
              indent: { left: 300 },
              spacing: { after: 80 },
            })
        ),

        new Paragraph({
          border: { bottom: { color: "dddddd", size: 2, style: BorderStyle.SINGLE } },
          spacing: { before: 300, after: 300 },
        }),

        // 스킬
        new Paragraph({
          children: [new TextRun({ text: "스  킬", bold: true, size: 28, color: "6c5ce7" })],
          spacing: { after: 200 },
        }),
        ...[
          "광고 플랫폼: Google Ads, 카카오모먼트, 네이버 SA/DA, Meta Ads",
          "툴: Excel(피벗/VLOOKUP), PowerPoint, Salesforce",
          "영어: 비즈니스 이메일 가능 (TOEIC 820)",
        ].map(
          (text) =>
            new Paragraph({
              children: [new TextRun({ text: `• ${text}`, size: 22 })],
              indent: { left: 300 },
              spacing: { after: 80 },
            })
        ),

        new Paragraph({
          border: { bottom: { color: "dddddd", size: 2, style: BorderStyle.SINGLE } },
          spacing: { before: 300, after: 300 },
        }),

        // 희망 조건
        new Paragraph({
          children: [new TextRun({ text: "희망 조건", bold: true, size: 28, color: "6c5ce7" })],
          spacing: { after: 200 },
        }),
        ...[
          "직무: 광고영업 / 디지털마케팅 영업",
          "희망연봉: 4,500만원",
          "근무지역: 서울 (강남/마포/용산 선호)",
        ].map(
          (text) =>
            new Paragraph({
              children: [new TextRun({ text: `• ${text}`, size: 22 })],
              indent: { left: 300 },
              spacing: { after: 80 },
            })
        ),
      ],
    },
  ],
});

const buffer = await Packer.toBuffer(doc);
writeFileSync("김민준_이력서.docx", buffer);
console.log("생성 완료: 김민준_이력서.docx");
