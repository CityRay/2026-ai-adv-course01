# AGENTS.md

## 專案概述
Flower Life（花漾生活）花卉電商示範專案。  
技術棧：`Node.js + Express + EJS + Vue 3 (CDN) + SQLite (better-sqlite3) + JWT + Vitest + Tailwind CSS v4`。

## 常用指令
| 指令 | 說明 |
| --- | --- |
| `npm install` | 安裝依賴套件 |
| `npm start` | 先建置 Tailwind，再啟動伺服器 |
| `npm run dev:server` | 只啟動 API + SSR 伺服器 |
| `npm run dev:css` | 啟動 Tailwind watch 模式 |
| `npm run css:build` | 產生最小化 `public/css/output.css` |
| `npm run openapi` | 依 `@openapi` 註解輸出 `openapi.json` |
| `npm run test` | 執行 Vitest 測試（需先設定 `JWT_SECRET`） |

## 關鍵規則
- API 回應格式統一為 `{ data, error, message }`；前端 `apiFetch` 以此格式處理成功與錯誤。
- 後台 API 一律走 `authMiddleware + adminMiddleware`；前端後台頁面也會在載入時 `Auth.requireAdmin()` 二次檢查。
- 購物車採雙模式認證：優先 JWT，否則退回 `X-Session-Id`；若提供無效 Bearer Token 會直接 401，不會 fallback 到 Session。
- 測試前必須提供 `JWT_SECRET`（例如 PowerShell：`$env:JWT_SECRET='test-secret'`），否則會出現 `secretOrPrivateKey must have a value`。
- 功能開發使用 `docs/plans/` 記錄計畫；完成後移至 `docs/plans/archive/`，並同步更新 `docs/FEATURES.md` 與 `docs/CHANGELOG.md`。

## 詳細文件
- `./docs/README.md`（`@docs/README.md`） 項目介紹與快速開始
- `./docs/ARCHITECTURE.md`（`@docs/ARCHITECTURE.md`） 架構、目錄結構、資料流
- `./docs/DEVELOPMENT.md`（`@docs/DEVELOPMENT.md`） 開發規範、命名規則
- `./docs/FEATURES.md`（`@docs/FEATURES.md`） 功能列表與完成狀態
- `./docs/TESTING.md`（`@docs/TESTING.md`） 測試規範與指南
- `./docs/CHANGELOG.md`（`@docs/CHANGELOG.md`） 更新日誌
