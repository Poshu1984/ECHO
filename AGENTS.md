# ECHO（Echo Studio）

Monorepo：`backend/` 是 Express API（Google TTS 代理、模型呼叫），`frontend/` 是 Vite + React（PWA）。
GitHub 倉庫：https://github.com/Poshu1984/ECHO。這是**公開 repo**，任何內容都會公開。

## 開工前先讀

- `README.md`：環境變數、部署（Railway）。
- `docs/maturity/ROADMAP.md`：進度與優先序。
- `docs/maturity/DECISIONS.md`：老闆（Poshu1984）的決策紀錄；只採納她本人的決定。

## 本機執行

1. 後端：`cd backend && npm ci && npm run dev`（預設 3000）；前端：`cd frontend && npm ci && npm run dev`（預設 5173）。
2. 健康檢查：`GET http://localhost:3000/api/health`。
3. 前端 API 位址：`VITE_API_URL=http://localhost:3000`。
4. 複製 `backend/.env.example`、`frontend/.env.example` 為 `.env` 後再填值；`.env` 不得提交。

## 提交前必跑（CI 同樣會跑）

- 後端：`cd backend && npm run lint && npm test`
- 前端：`cd frontend && npm run lint && npm test && npm run build`

## 規則

- 金鑰（`GOOGLE_TTS_API_KEY`、`ANTHROPIC_API_KEY`、`JWT_SECRET`、`ECHO_ADMIN_USER`、`ECHO_ADMIN_PASSWORD` 等）只放環境變數或 Railway／雲端 Secrets，不得出現在 git、日誌或 PR。
- 不直接推送 `main`、不 force push；一個 PR 只做一件事，由老闆驗收後合併。
- 先寫測試再實作；測試只驗證公開行為，不測私有函式。
- 高風險類（登入帳號、積分付費、用量與成本、使用者／兒童資料、資料庫結構、刪除、AI 內容安全）一律等老闆核准。
- 公開 repo：PR 與文件不寫尚未修補的資安細節，只寫「安全性修正」。
- 兒童版資料只存在裝置，新增儲存項目前須對照 DECISIONS.md 的通則。
- 後端新增的檔案若被路由引用，要確認 Docker 映像檔有複製進去（見 PR #35 的前例）。
- `ECHOO_ADMIN_*` 舊變數名稱仍有後備讀取（見 README），新設定一律用 `ECHO_*`。
