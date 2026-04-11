// 일회성 셋업 스크립트: Google Drive 폴더 + Sheet 생성 및 공유
// Usage: node scripts/setup-google.mjs
import { google } from "googleapis";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const KEY_PATH = path.join(ROOT, "gcp", "gold-contact-418212-c87acaadab36.json");
const USER_EMAIL = "kym5605@gmail.com";
const FOLDER_NAME = "Find Resumes";
const SHEET_NAME = "Find 지원자 목록";
const HEADERS = ["저장시각", "이름", "이메일", "휴대폰", "변환사이트", "이력서파일링크", "이력서ID"];

async function main() {
  if (!fs.existsSync(KEY_PATH)) {
    console.error(`Service Account key not found: ${KEY_PATH}`);
    process.exit(1);
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: KEY_PATH,
    scopes: [
      "https://www.googleapis.com/auth/drive",
      "https://www.googleapis.com/auth/spreadsheets",
    ],
  });
  const authClient = await auth.getClient();

  const drive = google.drive({ version: "v3", auth: authClient });
  const sheets = google.sheets({ version: "v4", auth: authClient });

  // 1. Drive 폴더 조회 or 생성
  console.log(`[1/4] Checking Drive folder "${FOLDER_NAME}"...`);
  const existingFolder = await drive.files.list({
    q: `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: "files(id, webViewLink)",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  let folderId;
  if (existingFolder.data.files && existingFolder.data.files.length > 0) {
    folderId = existingFolder.data.files[0].id;
    console.log(`  -> Using existing folder: ${folderId}`);
  } else {
    const folder = await drive.files.create({
      requestBody: {
        name: FOLDER_NAME,
        mimeType: "application/vnd.google-apps.folder",
      },
      fields: "id, webViewLink",
      supportsAllDrives: true,
    });
    folderId = folder.data.id;
    console.log(`  -> Created folder: ${folderId}`);
  }

  // 2. 폴더를 유저에게 공유 (편집자)
  console.log(`[2/4] Sharing folder with ${USER_EMAIL}...`);
  await drive.permissions.create({
    fileId: folderId,
    requestBody: {
      type: "user",
      role: "writer",
      emailAddress: USER_EMAIL,
    },
    sendNotificationEmail: false,
  });

  // 3. 스프레드시트 생성 (Drive API로 폴더 안에 직접 생성)
  console.log(`[3/4] Creating spreadsheet "${SHEET_NAME}" inside folder...`);
  const sheetFile = await drive.files.create({
    requestBody: {
      name: SHEET_NAME,
      mimeType: "application/vnd.google-apps.spreadsheet",
      parents: [folderId],
    },
    fields: "id, webViewLink",
    supportsAllDrives: true,
  });
  const sheetId = sheetFile.data.id;
  const sheetUrl = sheetFile.data.webViewLink;
  // 기본 시트 이름을 "resumes"로 변경
  const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId });
  const firstSheetId = meta.data.sheets[0].properties.sheetId;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: {
      requests: [
        {
          updateSheetProperties: {
            properties: { sheetId: firstSheetId, title: "resumes" },
            fields: "title",
          },
        },
      ],
    },
  });
  console.log(`  -> Sheet ID: ${sheetId}`);
  console.log(`  -> URL: ${sheetUrl}`);

  // 헤더 입력
  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: "resumes!A1:G1",
    valueInputOption: "RAW",
    requestBody: { values: [HEADERS] },
  });

  // 헤더 서식 (bold)
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: sheetId,
    requestBody: {
      requests: [
        {
          repeatCell: {
            range: {
              sheetId: firstSheetId,
              startRowIndex: 0,
              endRowIndex: 1,
            },
            cell: {
              userEnteredFormat: {
                textFormat: { bold: true },
                backgroundColor: { red: 0.92, green: 0.92, blue: 0.95 },
              },
            },
            fields: "userEnteredFormat(textFormat,backgroundColor)",
          },
        },
      ],
    },
  });

  // 4. 시트를 유저에게 공유
  console.log(`[4/4] Sharing spreadsheet with ${USER_EMAIL}...`);
  await drive.permissions.create({
    fileId: sheetId,
    requestBody: {
      type: "user",
      role: "writer",
      emailAddress: USER_EMAIL,
    },
    sendNotificationEmail: false,
  });

  console.log("\n=== 완료 ===");
  console.log(`FOLDER_ID=${folderId}`);
  console.log(`SHEET_ID=${sheetId}`);
  console.log("\n.env.local에 아래를 추가하세요:");
  console.log(`GOOGLE_SERVICE_ACCOUNT_KEY_PATH=./gcp/gold-contact-418212-c87acaadab36.json`);
  console.log(`GOOGLE_DRIVE_FOLDER_ID=${folderId}`);
  console.log(`GOOGLE_SHEET_ID=${sheetId}`);
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  if (err.errors) console.error(err.errors);
  process.exit(1);
});
