# 兒童版字母／單字預錄音檔（一次性作業）

目的：點字母立刻發音（不等網路語音），各裝置聲音一致。沒有這些檔案時，App 仍會退回裝置語音，所以可以分課程逐步放。

## 前置
- 本機已有 `backend/.env` 的 `GOOGLE_TTS_API_KEY`（金鑰只留在本機，不貼到聊天、不提交）。
- 費用：三門課合計約 100–150 段、每段 1–3 個字，遠低於 Google TTS 免費額度（Chirp3 HD 以外的聲音每月 100 萬字；Chirp3 HD 另計）。

## 步驟（在 `frontend/` 資料夾）
1. 英文：`KIDS_COURSE=en-letters GOOGLE_TTS_API_KEY=你的金鑰 node scripts/build-kana-audio.mjs`
2. 日文：`GOOGLE_TTS_API_KEY=你的金鑰 node scripts/build-kana-audio.mjs`
3. 韓文：`KIDS_COURSE=ko-hangul GOOGLE_TTS_API_KEY=你的金鑰 node scripts/build-kana-audio.mjs`
   - Windows PowerShell 寫法：`$env:GOOGLE_TTS_API_KEY="你的金鑰"; $env:KIDS_COURSE="en-letters"; node scripts/build-kana-audio.mjs`
4. 輸出在 `frontend/public/kids/audio/<語言>/`，含 `manifest.json`。檢查資料夾總大小（預期每門課數百 KB 到數 MB）。
5. 試聽幾個檔案，確認英文單一字母讀成字母名（A 讀 ay，不是冠詞 a）。
6. 另開分支提交 `public/kids/audio/`，開 PR；合併後新版會自動預載入這些音檔。

## 驗收
- 兒童版英文字母測驗：點選字母到發音的延遲明顯縮短；關掉網路（飛航模式）後，已載入過的課程仍能發音。
- 若某課沒放檔案，該課仍用裝置語音，不會壞。

## 注意
- 音檔屬於生成內容，公開 repo 會公開這些音檔；Google TTS 的輸出可用於商業產品，但請確認所選聲音的條款。
- 更換聲音（`KANA_VOICE=...`）後要整門課重錄，避免同一課出現兩種聲音。
