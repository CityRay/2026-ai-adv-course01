# ARCHITECTURE

## 1. 系統整體架構
本專案是「單體（Monolith）但分層清楚」的 Node.js 應用：
- Express 同時提供 API（`/api/*`）與 SSR 頁面（`/`、`/admin/*`）。
- EJS 負責輸出初始 HTML，頁面互動交給 Vue 3（由 CDN 載入）。
- SQLite（`database.sqlite`）保存核心資料：使用者、商品、購物車、訂單。
- 認證採 JWT，購物車另外支援訪客模式（`X-Session-Id`）。

---

## 2. 啟動流程（Bootstrap Sequence）
### 2.1 Server 啟動入口
1. `server.js` 載入 `app`。
2. 若 `server.js` 被直接執行（`require.main === module`）：
  - 檢查 `process.env.JWT_SECRET`。
  - 若缺少，直接 `process.exit(1)`。
3. 監聽 `PORT`（預設 3001）。

### 2.2 App 初始化
1. `app.js` 載入 `dotenv`（讓 `.env` 生效）。
2. `require('./src/database')`：
  - 建立表（若不存在）。
  - seed 預設 admin 與 8 筆商品（只在首次或條件符合時）。
3. 設定 EJS view engine 與 `views` 路徑。
4. 掛載 static 檔案目錄 `public/`。
5. 掛載全域 middleware（順序重要）：
  - `cors`
  - `express.json`
  - `express.urlencoded`
  - `sessionMiddleware`（讀取 `X-Session-Id`）
6. 掛載 API routes 與 page routes。
7. 404 handler（API 回 JSON，頁面回 EJS 404）。
8. 全域 `errorHandler`（統一例外格式）。

### 2.3 每次 Request 的關鍵管線
1. 進入全域 middleware。
2. 若走 API：
  - 進入對應 route。
  - 視 route 進入 `authMiddleware` / `adminMiddleware` / `dualAuth`。
  - 執行 SQL 與商業邏輯。
  - 回 `{ data, error, message }`。
3. 若走頁面路由：
  - `pageRoutes` 決定頁面與 layout。
  - EJS 輸出後，由前端腳本呼叫 API 取資料。

---

## 3. 目錄結構與每個檔案用途
> 原則：以下只列出會影響開發整合的檔案（全部實際程式碼與設定檔）。

### 3.1 專案根目錄
| 檔案 | 用途 |
| --- | --- |
| `app.js` | Express App 組裝：middleware、API routes、page routes、404、error handler |
| `server.js` | 啟動程序與 `JWT_SECRET` 啟動前檢查 |
| `src/database.js` | SQLite 連線、schema 建立、seed admin 與 seed products |
| `src/services/ecpayService.js` | 綠界 AIO 參數組裝、CheckMacValue 計算、QueryTradeInfo 查詢 |
| `swagger-config.js` | OpenAPI metadata 與 securitySchemes（bearerAuth + sessionId） |
| `generate-openapi.js` | 透過 swagger-jsdoc 產生 `openapi.json` |
| `vitest.config.js` | 測試全域設定、檔案執行順序、關閉並行 |
| `package.json` | scripts、runtime deps、dev deps |
| `.env.example` | 需要的環境變數範例與預設 |
| `.gitignore` | 忽略 DB、env、build artifact 等 |
| `public/stylesheets/style.css` | 早期 Express 樣板樣式（目前主要樣式來源不是它） |
| `public/css/input.css` | Tailwind v4 輸入檔與 theme token 定義 |

### 3.2 `src/middleware/`
| 檔案 | 用途 |
| --- | --- |
| `authMiddleware.js` | 驗證 Bearer JWT，失敗回 401，成功把 `req.user` 注入 |
| `adminMiddleware.js` | 檢查 `req.user.role === 'admin'`，否則 403 |
| `sessionMiddleware.js` | 讀 `X-Session-Id`，寫入 `req.sessionId` |
| `errorHandler.js` | 捕捉未處理例外，輸出安全訊息與統一 JSON 格式 |

### 3.3 `src/routes/`
| 檔案 | 用途 |
| --- | --- |
| `authRoutes.js` | 註冊、登入、個人資料查詢 |
| `productRoutes.js` | 前台商品列表與商品詳情 |
| `cartRoutes.js` | 購物車 CRUD（雙模式認證：JWT 或 Session） |
| `orderRoutes.js` | 會員訂單建立、列表、詳情、綠界付款發起與查詢 |
| `adminProductRoutes.js` | 後台商品 CRUD（需 admin） |
| `adminOrderRoutes.js` | 後台訂單列表/篩選/詳情（需 admin） |
| `pageRoutes.js` | 前台與後台頁面路由（回 EJS layout） |

### 3.4 `public/js/`
| 檔案 | 用途 |
| --- | --- |
| `auth.js` | localStorage token/user/session 管理、權限檢查、header 組裝 |
| `api.js` | 統一 fetch 包裝；401 時清除登入狀態並導去 `/login` |
| `notification.js` | Toast 提示元件 |
| `header-init.js` | 頁首登入狀態、購物車 badge、後台入口渲染 |

### 3.5 `public/js/pages/`
| 檔案 | 用途 |
| --- | --- |
| `index.js` | 首頁商品載入、分頁、加入購物車 |
| `product-detail.js` | 商品詳情載入、數量選擇、加入購物車 |
| `cart.js` | 購物車頁：更新數量、刪除、前往結帳 |
| `checkout.js` | 結帳頁：表單驗證、送出訂單 |
| `login.js` | 登入/註冊雙 tab 表單 |
| `orders.js` | 我的訂單列表 |
| `order-detail.js` | 訂單詳情 + 綠界付款導流 + 主動查詢 |
| `admin-products.js` | 後台商品列表、modal 新增/編輯、刪除 |
| `admin-orders.js` | 後台訂單列表、狀態篩選、詳情 modal |

### 3.6 `views/layouts/`
| 檔案 | 用途 |
| --- | --- |
| `front.ejs` | 前台 layout：header/footer + 通用 JS 載入順序 |
| `admin.ejs` | 後台 layout：admin header/sidebar + requireAdmin 檢查 |

### 3.7 `views/partials/`
| 檔案 | 用途 |
| --- | --- |
| `head.ejs` | `<head>`、Google Fonts、`/css/output.css` |
| `header.ejs` | 前台導航（商品、購物車、訂單、登入/登出） |
| `footer.ejs` | 頁尾 |
| `notification.ejs` | Toast 容器 |
| `admin-header.ejs` | 後台頂部列與登出 |
| `admin-sidebar.ejs` | 後台側欄導航（商品/訂單） |

### 3.8 `views/pages/`
| 檔案 | 用途 |
| --- | --- |
| `index.ejs` | 首頁（Hero、精選、商品網格、分頁） |
| `product-detail.ejs` | 商品詳情頁 |
| `cart.ejs` | 購物車頁 |
| `checkout.ejs` | 結帳頁 |
| `login.ejs` | 登入註冊頁 |
| `orders.ejs` | 訂單列表頁 |
| `order-detail.ejs` | 訂單詳情頁 |
| `404.ejs` | 頁面 404 |
| `pages/admin/products.ejs` | 後台商品管理頁 |
| `pages/admin/orders.ejs` | 後台訂單管理頁 |

### 3.9 `tests/`
| 檔案 | 用途 |
| --- | --- |
| `setup.js` | Supertest helper：`getAdminToken`、`registerUser` |
| `auth.test.js` | 註冊/登入/profile |
| `products.test.js` | 商品列表/分頁/詳情/404 |
| `cart.test.js` | 訪客與登入模式購物車操作 |
| `orders.test.js` | 建單、空車、授權、綠界付款發起與主動查詢 |
| `adminProducts.test.js` | 後台商品 CRUD 與授權檢查 |
| `adminOrders.test.js` | 後台訂單列表、狀態篩選、詳情與授權 |

---

## 4. API 路由總覽

### 4.1 Prefix 級別總覽（app 掛載）
| Prefix | 檔案 | 認證 | 說明 |
| --- | --- | --- | --- |
| `/api/auth` | `src/routes/authRoutes.js` | 部分端點需要 JWT | 註冊、登入、個人資料 |
| `/api/admin/products` | `src/routes/adminProductRoutes.js` | JWT + Admin | 後台商品管理 |
| `/api/admin/orders` | `src/routes/adminOrderRoutes.js` | JWT + Admin | 後台訂單查詢 |
| `/api/products` | `src/routes/productRoutes.js` | 無 | 前台商品查詢 |
| `/api/cart` | `src/routes/cartRoutes.js` | JWT 或 `X-Session-Id` | 購物車 CRUD |
| `/api/orders` | `src/routes/orderRoutes.js` | JWT | 建單、查單、綠界付款發起與驗證 |
| `/` | `src/routes/pageRoutes.js` | 前端 guard（JS） | 前台與後台頁面 |

### 4.2 端點級別總覽
| Method | Path | 檔案 | 認證 | 說明 |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | `authRoutes.js` | 無 | 註冊 |
| POST | `/api/auth/login` | `authRoutes.js` | 無 | 登入 |
| GET | `/api/auth/profile` | `authRoutes.js` | JWT | 取個資 |
| GET | `/api/products` | `productRoutes.js` | 無 | 商品列表 |
| GET | `/api/products/:id` | `productRoutes.js` | 無 | 商品詳情 |
| GET | `/api/cart` | `cartRoutes.js` | JWT 或 Session | 取購物車 |
| POST | `/api/cart` | `cartRoutes.js` | JWT 或 Session | 加入購物車 |
| PATCH | `/api/cart/:itemId` | `cartRoutes.js` | JWT 或 Session | 改數量 |
| DELETE | `/api/cart/:itemId` | `cartRoutes.js` | JWT 或 Session | 刪項目 |
| POST | `/api/orders` | `orderRoutes.js` | JWT | 由購物車建單 |
| GET | `/api/orders` | `orderRoutes.js` | JWT | 自己的訂單列表 |
| GET | `/api/orders/:id` | `orderRoutes.js` | JWT | 自己的訂單詳情 |
| POST | `/api/orders/:id/payment/ecpay/initiate` | `orderRoutes.js` | JWT | 建立綠界付款參數 |
| POST | `/api/orders/:id/payment/ecpay/verify` | `orderRoutes.js` | JWT | 主動查詢綠界付款結果 |
| GET | `/api/admin/products` | `adminProductRoutes.js` | JWT + Admin | 後台商品列表 |
| POST | `/api/admin/products` | `adminProductRoutes.js` | JWT + Admin | 新增商品 |
| PUT | `/api/admin/products/:id` | `adminProductRoutes.js` | JWT + Admin | 更新商品 |
| DELETE | `/api/admin/products/:id` | `adminProductRoutes.js` | JWT + Admin | 刪除商品 |
| GET | `/api/admin/orders` | `adminOrderRoutes.js` | JWT + Admin | 後台訂單列表 |
| GET | `/api/admin/orders/:id` | `adminOrderRoutes.js` | JWT + Admin | 後台訂單詳情 |

---

## 5. 頁面路由總覽（SSR）
| Path | Script | Layout | 用途 |
| --- | --- | --- | --- |
| `/` | `index` | `front` | 首頁商品瀏覽 |
| `/products/:id` | `product-detail` | `front` | 商品詳情 |
| `/cart` | `cart` | `front` | 購物車 |
| `/checkout` | `checkout` | `front` | 結帳 |
| `/login` | `login` | `front` | 登入/註冊 |
| `/orders` | `orders` | `front` | 我的訂單 |
| `/orders/:id` | `order-detail` | `front` | 訂單詳情 |
| `/admin/products` | `admin-products` | `admin` | 後台商品管理 |
| `/admin/orders` | `admin-orders` | `admin` | 後台訂單管理 |

---

## 6. 統一回應格式（API）
### 6.1 成功範例
```json
{
  "data": {
    "orders": []
  },
  "error": null,
  "message": "成功"
}
```

### 6.2 失敗範例
```json
{
  "data": null,
  "error": "VALIDATION_ERROR",
  "message": "email、password、name 為必填欄位"
}
```

### 6.3 API 404 範例（app-level fallback）
```json
{
  "data": null,
  "error": "NOT_FOUND",
  "message": "找不到該路徑"
}
```

---

## 7. 認證與授權機制
### 7.1 JWT 規格
- 簽章演算法：`HS256`
- Secret：`process.env.JWT_SECRET`
- Payload：`{ userId, email, role }`
- 有效期：`7d`（`expiresIn: '7d'`）

### 7.2 `authMiddleware` 行為
1. 要求 `Authorization: Bearer <token>`。
2. 缺 header 或格式錯誤：401（`請先登入`）。
3. 驗證失敗（過期/偽造）：401（`Token 無效或已過期`）。
4. 驗證成功後，再查 DB 確認 `users.id` 存在；不存在也回 401。
5. 寫入 `req.user = { userId, email, role }`。

### 7.3 `adminMiddleware` 行為
- 只有 `req.user.role === 'admin'` 可通過。
- 否則 403（`FORBIDDEN` / `權限不足`）。

### 7.4 `sessionMiddleware` 行為
- 讀取 `X-Session-Id`，若存在則掛到 `req.sessionId`。
- 不做格式檢查、不生成新值（session id 由前端 `Auth.getSessionId()` 生成與保存）。

### 7.5 購物車 dual-mode（非標準重點）
`cartRoutes.js` 的 `dualAuth` 規則：
1. 若有 Bearer Token，先驗 token。
2. token 無效時，直接 401，不 fallback 到 session。
3. 若沒有 Bearer Token 且有 `req.sessionId`，允許訪客模式。
4. 兩者都沒有，401（要求 Token 或 X-Session-Id）。

---

## 8. 資料庫 Schema（SQLite）
### 8.1 資料庫初始化設定
- 檔案位置：`<repo>/database.sqlite`
- `PRAGMA journal_mode = WAL`
- `PRAGMA foreign_keys = ON`

### 8.2 `users`
| 欄位 | 型別 | 約束/說明 |
| --- | --- | --- |
| `id` | TEXT | PK |
| `email` | TEXT | UNIQUE, NOT NULL |
| `password_hash` | TEXT | NOT NULL |
| `name` | TEXT | NOT NULL |
| `role` | TEXT | NOT NULL, default `'user'`, CHECK in (`user`,`admin`) |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` |

### 8.3 `products`
| 欄位 | 型別 | 約束/說明 |
| --- | --- | --- |
| `id` | TEXT | PK |
| `name` | TEXT | NOT NULL |
| `description` | TEXT | nullable |
| `price` | INTEGER | NOT NULL, CHECK `price > 0` |
| `stock` | INTEGER | NOT NULL, default 0, CHECK `stock >= 0` |
| `image_url` | TEXT | nullable |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` |

### 8.4 `cart_items`
| 欄位 | 型別 | 約束/說明 |
| --- | --- | --- |
| `id` | TEXT | PK |
| `session_id` | TEXT | nullable，訪客購物車 owner |
| `user_id` | TEXT | nullable，會員購物車 owner，FK -> `users.id` |
| `product_id` | TEXT | NOT NULL，FK -> `products.id` |
| `quantity` | INTEGER | NOT NULL, default 1, CHECK `quantity > 0` |

### 8.5 `orders`
| 欄位 | 型別 | 約束/說明 |
| --- | --- | --- |
| `id` | TEXT | PK |
| `order_no` | TEXT | UNIQUE, NOT NULL |
| `user_id` | TEXT | NOT NULL, FK -> `users.id` |
| `recipient_name` | TEXT | NOT NULL |
| `recipient_email` | TEXT | NOT NULL |
| `recipient_address` | TEXT | NOT NULL |
| `total_amount` | INTEGER | NOT NULL |
| `status` | TEXT | NOT NULL, default `pending`, CHECK in (`pending`,`paid`,`failed`) |
| `payment_provider` | TEXT | nullable，付款服務代碼（目前為 `ecpay`） |
| `merchant_trade_no` | TEXT | UNIQUE, nullable，綠界特店交易編號（QueryTradeInfo 主鍵） |
| `ecpay_trade_no` | TEXT | nullable，綠界交易編號 |
| `paid_at` | TEXT | nullable，付款成功時間 |
| `payment_last_query_at` | TEXT | nullable，最後一次主動查詢時間 |
| `payment_last_result` | TEXT | nullable，最近一次查詢結果（`paid`/`pending`/`failed`/`query_failed`） |
| `payment_last_code` | TEXT | nullable，查詢代碼（`RtnCode` 或 `TradeStatus`） |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` |

### 8.6 `order_items`
| 欄位 | 型別 | 約束/說明 |
| --- | --- | --- |
| `id` | TEXT | PK |
| `order_id` | TEXT | NOT NULL, FK -> `orders.id` |
| `product_id` | TEXT | NOT NULL, FK -> `products.id` |
| `product_name` | TEXT | NOT NULL（下單當下快照） |
| `product_price` | INTEGER | NOT NULL（下單當下快照） |
| `quantity` | INTEGER | NOT NULL |

---

## 9. 資料流與關鍵業務流程
### 9.1 前台瀏覽與加購流程
1. 首頁 `index.js` 呼叫 `/api/products?page=1&limit=9`。
2. 使用者加入購物車時呼叫 `/api/cart`。
3. 前端每次請求都送 `X-Session-Id`；已登入時再加 Bearer token。
4. 若同商品已在購物車，後端採「累加」而非覆蓋。

### 9.2 結帳建立訂單（交易）
1. `checkout.js` 驗證收件表單。
2. `POST /api/orders` 讀取使用者購物車。
3. 後端先檢查空車與庫存，再進交易：
  - 建立 `orders`
  - 建立 `order_items`
  - 扣 `products.stock`
  - 清空該使用者 `cart_items`
4. 全部成功後才 commit，回傳訂單摘要。

### 9.3 綠界付款流程（本地主動查詢）
1. 訂單詳情頁呼叫 `POST /api/orders/:id/payment/ecpay/initiate` 取得 AIO form 參數並導轉綠界。
  - 後端固定送 `ChoosePayment=ALL`，由綠界付款頁提供信用卡、WebATM 等可用方式。
2. 使用者付款後由 `ClientBackURL` 返回訂單頁。
3. 前端呼叫 `POST /api/orders/:id/payment/ecpay/verify`，由後端向綠界 QueryTradeInfo 查詢並更新狀態。
4. 查詢狀態判定：
  - `TradeStatus=1`：付款成功（且金額一致）-> `paid`
  - `TradeStatus=0`：維持 `pending`，可繼續重查
  - `RtnCode=0` 且訊息明確失敗：轉 `failed`

### 9.4 後台查詢流程
1. 後台頁面先經 `Auth.requireAdmin()` 前端檢查。
2. API 端再次經 `authMiddleware + adminMiddleware`。
3. 管理員可篩選訂單狀態並看完整明細（含 buyer name/email）。

---

## 10. 金流與第三方整合現況
### 10.1 金流現況
- 已串接綠界 AIO（`ChoosePayment=ALL`），可在綠界頁面選擇信用卡、WebATM 等方式，並以本地主動查詢流程替代 Server Notify。
- 付款查詢依賴 `.env` 中的 `ECPAY_*` 參數與 `ECPAY_RETURN_URL`。

### 10.2 第三方資源
- 商品圖主要使用 Unsplash URL（seed data 與前端 fallback 圖）。
- OpenAPI 文件由 `swagger-jsdoc` 根據 route `@openapi` 註解產出。

### 10.3 整合風險提示
- `adminProductRoutes` 刪除商品前僅檢查「是否存在 pending 訂單」；但 DB foreign key 對 `order_items.product_id` 仍可能阻止刪除已在歷史訂單中的商品，實際上可能拋出 500。  
  這是目前需在後續版本明確設計（軟刪除、限制策略或快照去關聯）的重點。
