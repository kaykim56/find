import { google } from "googleapis";
import type { drive_v3, sheets_v4 } from "googleapis";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

const KEY_PATH = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH;
const KEY_JSON = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_JSON;
const FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID;
const SHEET_ID = process.env.GOOGLE_SHEET_ID;

let cachedClients: { drive: drive_v3.Drive; sheets: sheets_v4.Sheets } | null = null;

function getClients(): { drive: drive_v3.Drive; sheets: sheets_v4.Sheets } | null {
  if ((!KEY_PATH && !KEY_JSON) || !FOLDER_ID || !SHEET_ID) return null;
  if (cachedClients) return cachedClients;

  const scopes = [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/spreadsheets",
  ];

  // 1순위: JSON 환경변수 (Vercel 등 서버리스 환경)
  // 2순위: 파일 경로 (로컬 개발)
  let auth: InstanceType<typeof google.auth.GoogleAuth>;
  if (KEY_JSON) {
    try {
      const credentials = JSON.parse(KEY_JSON);
      auth = new google.auth.GoogleAuth({ credentials, scopes });
    } catch (err) {
      console.warn("[google] GOOGLE_SERVICE_ACCOUNT_KEY_JSON parse failed:", (err as Error).message);
      return null;
    }
  } else {
    const absKey = path.isAbsolute(KEY_PATH!) ? KEY_PATH! : path.resolve(process.cwd(), KEY_PATH!);
    if (!fs.existsSync(absKey)) {
      console.warn(`[google] key file not found: ${absKey}`);
      return null;
    }
    auth = new google.auth.GoogleAuth({ keyFile: absKey, scopes });
  }

  cachedClients = {
    drive: google.drive({ version: "v3", auth }),
    sheets: google.sheets({ version: "v4", auth }),
  };
  return cachedClients;
}

/** 이력서 원본 파일을 Drive 폴더에 업로드. 반환: { fileId, webViewLink } */
export async function uploadResumeToDrive(params: {
  filename: string;
  mimeType: string;
  content: Buffer;
}): Promise<{ fileId: string; webViewLink: string } | null> {
  const clients = getClients();
  if (!clients) return null;

  try {
    const res = await clients.drive.files.create({
      requestBody: {
        name: params.filename,
        parents: [FOLDER_ID!],
      },
      media: {
        mimeType: params.mimeType,
        body: Readable.from(params.content),
      },
      fields: "id, webViewLink",
      supportsAllDrives: true,
    });

    // 링크를 누구나 보기 가능하게 열어두지는 않음 — 공유된 유저(kym5605@gmail.com)만 접근
    return {
      fileId: res.data.id!,
      webViewLink: res.data.webViewLink ?? `https://drive.google.com/file/d/${res.data.id}/view`,
    };
  } catch (err) {
    console.error("[google] drive upload failed:", (err as Error).message);
    return null;
  }
}

/** 지원자 정보 한 줄을 시트에 append. 헤더: 저장시각|이름|이메일|휴대폰|변환사이트|이력서파일링크|이력서ID */
export async function appendApplicantToSheet(params: {
  name: string | null;
  email: string | null;
  phone: string | null;
  siteName: string;
  fileLink: string | null;
  resumeId: string;
}): Promise<boolean> {
  const clients = getClients();
  if (!clients) return false;

  const now = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  const row = [
    now,
    params.name ?? "",
    params.email ?? "",
    params.phone ?? "",
    params.siteName,
    params.fileLink ?? "",
    params.resumeId,
  ];

  try {
    await clients.sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID!,
      range: "resumes!A:G",
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [row] },
    });
    return true;
  } catch (err) {
    console.error("[google] sheet append failed:", (err as Error).message);
    return false;
  }
}

export function isGoogleConfigured(): boolean {
  return Boolean((KEY_PATH || KEY_JSON) && FOLDER_ID && SHEET_ID);
}
