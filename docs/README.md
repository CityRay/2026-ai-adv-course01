# Flower Life 專案文件

## 項目介紹
Flower Life 是一個花卉電商示範專案，提供前台購物流程（商品瀏覽、購物車、結帳、訂單查詢）與後台管理流程（商品管理、訂單查詢）。  
專案採「同一個 Express 服務同時提供 API 與 EJS 頁面」，前端互動由 Vue 3（CDN）接管頁面內動態行為，資料儲存使用 SQLite。
目前付款流程已串接綠界 AIO，結帳後由前端主動呼叫查詢 API 驗證付款狀態（不依賴本機 Server Notify）。

## 技術棧
| 類別 | 技術 | 用途 |
| --- | --- | --- |
| Runtime | Node.js | 執行伺服器與工具腳本 |
| Web Framework | Express 4 | API 與頁面路由、middleware 管線 |
| Template Engine | EJS | SSR Layout / Page / Partial 組裝 |
| Frontend UI | Vue 3（UMD CDN） | 各頁互動邏輯（購物車、結帳、後台） |
| CSS | Tailwind CSS v4 + 自訂 `@theme` | 設計系統與樣式輸出 |
| Database | SQLite + better-sqlite3 | 使用者、商品、購物車、訂單資料 |
| Auth | JWT (`jsonwebtoken`) + 客製 Session Header | 會員登入與購物車雙模式識別 |
| Password Hash | bcrypt | 帳號密碼雜湊 |
| API Doc | swagger-jsdoc | 由 route 註解產生 OpenAPI |
| Testing | Vitest + Supertest | API 整合測試 |

## 快速開始（可直接複製）
```powershell
npm install
Copy-Item .env.example .env
```

請編輯 `.env`，至少設定：
- `JWT_SECRET`（必填）
- 需要自訂管理員帳密時：`ADMIN_EMAIL`、`ADMIN_PASSWORD`
- 啟用綠界付款時建議設定：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`ECPAY_RETURN_URL`

啟動開發（建議兩個終端）：
```powershell
# Terminal 1: API + SSR Server
$env:JWT_SECRET="dev-secret"
npm run dev:server

# Terminal 2: Tailwind watch
npm run dev:css
```

單指令啟動（先建 CSS 再跑 server）：
```powershell
$env:JWT_SECRET="dev-secret"
npm start
```

測試：
```powershell
$env:JWT_SECRET="test-secret"
npm run test
```

> 注意：若未設定 `JWT_SECRET`，認證相關測試會失敗並出現 `secretOrPrivateKey must have a value`。

## 常用指令表
| 指令 | 說明 | 輸出/效果 |
| --- | --- | --- |
| `npm run dev:server` | 啟動 Express（不含 CSS watch） | 監聽 `PORT`（預設 3001） |
| `npm run dev:css` | Tailwind watch | 持續更新 `public/css/output.css` |
| `npm run css:build` | Tailwind build（minify） | 重新產生 `public/css/output.css` |
| `npm run openapi` | 產生 OpenAPI 檔 | 根目錄 `openapi.json` |
| `npm run test` | 執行測試 | 依 `vitest.config.js` 指定順序跑完 6 個測試檔 |

## 文件索引
| 文件 | 內容重點 |
| --- | --- |
| `./ARCHITECTURE.md` | 架構、路由總覽、認證流程、資料流、資料庫 schema、檔案用途 |
| `./DEVELOPMENT.md` | 命名規範、模組系統、新增 API/Middleware/DB 步驟、環境變數、JSDoc 規範、計畫歸檔流程 |
| `./FEATURES.md` | 功能行為、參數與預設值、錯誤碼與業務規則、完成狀態 |
| `./TESTING.md` | 測試結構、執行順序、輔助函式、擴充測試範例、常見陷阱 |
| `./CHANGELOG.md` | 文件與專案更新歷程 |

## 計畫文件位置
- 開發中計畫：`./plans/`
- 已完成計畫：`./plans/archive/`
- 命名格式：`YYYY-MM-DD-<feature-name>.md`
