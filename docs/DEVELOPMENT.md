# DEVELOPMENT

## 1. 開發原則
- 優先維持現有 API 回應契約：`{ data, error, message }`。
- 「授權」永遠做雙層防護：前端導頁守門 + 後端 middleware 真正驗證。
- 路由層可直接操作 DB（目前專案做法），但新增邏輯要維持錯誤碼一致性。
- 任何會影響模組整合的變更（欄位名、錯誤碼、認證行為）必須同步更新文件與測試。

---

## 2. 命名規則對照表
| 類別 | 規則 | 範例 | 備註 |
| --- | --- | --- | --- |
| Route 檔案 | `*Routes.js` | `orderRoutes.js` | 每個檔案對應一個 router |
| Middleware 檔案 | `*Middleware.js` | `authMiddleware.js` | 單一責任、可組合 |
| 前端頁面腳本 | kebab-case | `order-detail.js` | 與 `pageScript` 名稱一致 |
| EJS 頁面檔名 | kebab-case | `product-detail.ejs` | 後台放在 `views/pages/admin/` |
| DB 欄位 | snake_case | `recipient_email` | SQLite schema 一致 |
| 請求 body 欄位 | camelCase | `recipientEmail` | 前端 Vue form 直接送出 |
| 常數 | UPPER_SNAKE_CASE | `TOKEN_KEY` | 例如 localStorage keys |
| 前端 reactive 狀態 | camelCase | `loading`, `statusFilter` | Vue `ref` 慣例 |

### 2.1 關鍵整合注意（命名不對稱）
目前存在「請求用 camelCase、資料庫/部分回應用 snake_case」的不對稱：
- 例如建單請求：`recipientName`
- 訂單回應欄位：`recipient_name`

這是既有設計，整合時必須注意轉換，避免前端直接假設回應欄位與請求同命名。

---

## 3. 模組系統說明
### 3.1 後端
- 使用 CommonJS：`require(...)` / `module.exports`。
- 路由檔直接引用 `db` 與 middleware。
- `app.js` 為唯一組裝入口，`server.js` 僅處理啟動。

### 3.2 前端
- 無 bundler，透過 `<script>` 載入：
  1. Vue CDN
  2. `auth.js`
  3. `api.js`
  4. `notification.js`
  5. `header-init.js`
  6. `pages/<pageScript>.js`
- 各 page script 使用 `Vue.createApp({...}).mount('#app')`。
- 共享能力（Auth/apiFetch/Notification）由全域物件提供。

### 3.3 測試
- Vitest 跑 Node 環境 + Supertest 直接打 `app`。
- `fileParallelism: false`，用指定順序避免資料競態。

---

## 4. 新增 API 的標準步驟
1. 決定 route 歸屬：
  - 前台公開資料 -> `productRoutes` 類型
  - 需登入 -> 掛 `authMiddleware`
  - 後台管理 -> 掛 `authMiddleware + adminMiddleware`
2. 在對應 route 檔新增 endpoint 與輸入驗證。
3. 回傳格式固定 `{ data, error, message }`。
4. 錯誤碼盡量沿用既有集合（如 `VALIDATION_ERROR`, `NOT_FOUND`）。
5. 若新增新的 prefix route，回到 `app.js` 掛載 `app.use(...)`。
6. 補 `@openapi` 註解（summary、parameters、requestBody、responses）。
7. 在 `tests/` 新增或擴充對應測試。
8. 需要頁面互動時，新增/修改 `public/js/pages/*.js` 與 `views/pages/*.ejs`。
9. 更新 `docs/FEATURES.md` 與 `docs/ARCHITECTURE.md`。

---

## 5. 新增 Middleware 的標準步驟
1. 在 `src/middleware/` 建立 `*Middleware.js`。
2. Middleware 失敗時回傳統一格式 JSON。
3. 在 route 或 app-level 依順序掛載（順序影響行為）。
4. 測試：
  - 正向：合法請求可通過
  - 反向：非法/缺失輸入要被擋下且錯誤碼正確
5. 文件更新：
  - `ARCHITECTURE.md` 的認證/管線段落
  - `FEATURES.md` 的非標準機制說明

---

## 6. 新增/修改 DB 的標準步驟
1. 在 `src/database.js` 增加 `CREATE TABLE IF NOT EXISTS ...` 或欄位邏輯。
2. 明確定義：
  - 主鍵
  - NOT NULL
  - CHECK
  - FOREIGN KEY
3. 若要 seed，使用「有條件 seed」避免每次重複插入。
4. 所有受影響 route 要同步更新 SQL 查詢。
5. 補整合測試，檢查：
  - 正常流程
  - 約束違反（庫存不足、關聯不存在等）
6. 更新 `ARCHITECTURE.md` schema 表格與 `FEATURES.md` 業務邏輯段。

---

## 7. 環境變數表
| 變數 | 用途 | 必要性 | 預設值/來源 |
| --- | --- | --- | --- |
| `PORT` | 伺服器監聽埠 | 否 | `3001`（`server.js`） |
| `JWT_SECRET` | JWT 簽章金鑰 | 是（啟動與測試都建議） | 無預設；`server.js` 直接檢查 |
| `FRONTEND_URL` | CORS `origin` | 否 | `http://localhost:3001`（`app.js` fallback） |
| `BASE_URL` | 專案保留用基底 URL | 否 | `.env.example` 提供 `http://localhost:3001` |
| `ADMIN_EMAIL` | seed 管理員帳號 | 否 | `admin@hexschool.com` |
| `ADMIN_PASSWORD` | seed 管理員密碼 | 否 | `12345678` |
| `NODE_ENV` | 控制 seed 密碼 hash 成本 | 否 | 非 test 時 bcrypt rounds = 10；test = 1 |
| `ECPAY_MERCHANT_ID` | 綠界 MerchantID | 綠界付款流程需要 | `.env.example` 提供測試值 |
| `ECPAY_HASH_KEY` | 綠界 HashKey（SHA256） | 綠界付款流程需要 | `.env.example` 提供測試值 |
| `ECPAY_HASH_IV` | 綠界 HashIV（SHA256） | 綠界付款流程需要 | `.env.example` 提供測試值 |
| `ECPAY_ENV` | 綠界環境標記 | 否 | `staging` |
| `ECPAY_RETURN_URL` | 綠界伺服器通知 URL（本專案僅作必要參數） | 否 | `https://example.com/ecpay/notify` |

### 7.1 綠界付款維護注意
- `src/services/ecpayService.js` 目前固定 `ChoosePayment=ALL`，若未來要限制付款方式，請改此處並同步更新測試。
- `src/routes/orderRoutes.js` 的付款成功判斷以 `TradeStatus` 為主（`TradeStatus=1` 才算成功）；不要只用 `RtnCode` 判斷。

---

## 8. JSDoc / OpenAPI 註解格式
### 8.1 Route OpenAPI 註解範本
```js
/**
 * @openapi
 * /api/example:
 *   post:
 *     summary: 功能摘要
 *     tags: [Example]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: 成功
 */
router.post('/example', handler);
```

### 8.2 Helper 函式 JSDoc 範本
```js
/**
 * Login with the seed admin account and return the JWT token.
 */
async function getAdminToken() {}
```

### 8.3 註解實務規範
- `summary` 要描述業務行為，而不只是「呼叫 API」。
- `responses` 至少列成功與主要失敗（400/401/403/404/409）。
- 參數預設值要與實作一致（例如 page=1, limit=10）。

---

## 9. 計畫歸檔流程
1. 計畫檔案命名格式：`YYYY-MM-DD-<feature-name>.md`
2. 計畫文件結構：`User Story`、`Spec`、`Tasks`
3. 功能完成後：移至 `docs/plans/archive/`
4. 更新 `docs/FEATURES.md` 和 `docs/CHANGELOG.md`

### 9.1 建議工作流程
1. 在 `docs/plans/` 新建計畫。
2. 實作過程中持續更新 tasks 狀態。
3. 合併完成後，移動到 `docs/plans/archive/`。
4. 同步把功能狀態與日期寫進 `FEATURES.md` / `CHANGELOG.md`。
