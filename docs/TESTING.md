# TESTING

## 1. 測試框架與策略
- 測試工具：`Vitest + Supertest`
- 測試型態：API 整合測試（直接對 `app` 發送 HTTP request）
- 目標：驗證「路由 + middleware + DB 操作 + 回應格式」完整鏈路
- 目前不含：瀏覽器端 E2E（Playwright/Cypress）

---

## 2. 執行前置條件
### 2.1 必備條件
1. 安裝依賴：`npm install`
2. 提供 JWT secret（必要）

PowerShell 範例：
```powershell
$env:JWT_SECRET="test-secret"
npm run test
```

### 2.2 為何必須設定 `JWT_SECRET`
Auth / Orders / Admin 測試會觸發 `jwt.sign(...)`。  
若未設定，會出現：
- `secretOrPrivateKey must have a value`
- 連帶造成 token 取得失敗，後續測試可能跳過或失敗

---

## 3. 測試檔案表
| 檔案 | 主要驗證範圍 | 依賴 |
| --- | --- | --- |
| `tests/setup.js` | 共用 helper：`getAdminToken`、`registerUser` | `supertest`, `app` |
| `tests/auth.test.js` | 註冊、重複註冊、登入、錯誤登入、profile | `setup.js` |
| `tests/products.test.js` | 商品列表、分頁、詳情、404 | `setup.js` |
| `tests/cart.test.js` | 訪客/登入雙模式購物車 CRUD | `setup.js` + products |
| `tests/orders.test.js` | 建單、空車、授權、訂單查詢、綠界付款發起與查詢驗證 | `setup.js` + cart |
| `tests/adminProducts.test.js` | 管理員商品 CRUD 與授權拒絕 | `setup.js` |
| `tests/adminOrders.test.js` | 管理員訂單列表、篩選、詳情 | `setup.js` + 建單流程 |

---

## 4. 執行順序與依賴關係
`vitest.config.js` 指定檔案順序且關閉並行（`fileParallelism: false`）：

1. `tests/auth.test.js`
2. `tests/products.test.js`
3. `tests/cart.test.js`
4. `tests/orders.test.js`
5. `tests/adminProducts.test.js`
6. `tests/adminOrders.test.js`

### 4.2 訂單付款驗證重點
- `orders.test.js` 以 mock `global.fetch` 模擬綠界 `QueryTradeInfo/V5` 回應。
- 成功判斷需覆蓋 `TradeStatus=1` 情境（即使沒有 `RtnCode` 也要能判定為成功）。
- 發起付款需斷言 `ChoosePayment=ALL`，確保綠界頁面可顯示 WebATM 等可用方式。

### 4.1 為何固定順序
- 專案使用同一個 SQLite 實體，測試會累積資料。
- 某些測試流程依賴先前步驟（例如先拿產品、先建單）。
- 並行執行容易產生資料競態與不穩定結果。

---

## 5. 輔助函式說明（`tests/setup.js`）
### `getAdminToken()`
- 行為：使用 seed admin 帳號登入，回傳 JWT token。
- 用途：後台 API 測試（admin 權限）。

### `registerUser(overrides?)`
- 行為：註冊新 user，回傳 `{ token, user }`。
- 特點：預設使用 `Date.now() + random` 生成唯一 email，降低重複衝突。
- 用途：需要一般使用者 token 的測試（cart/orders/權限拒絕）。

---

## 6. 撰寫新測試的標準步驟
1. 選擇既有測試檔或新增新檔。
2. 若需登入角色，優先重用 `setup.js` helper。
3. 安排資料前置（建立商品、加購、建單）在 `beforeAll` 或個別 case。
4. 每個 case 至少斷言：
  - HTTP status
  - 回應格式（`data/error/message`）
  - 主要業務欄位（例如 `status`, `quantity`）
5. 新增檔案時，記得把檔名加入 `vitest.config.js` 的 `sequence.files`。
6. 更新 `docs/FEATURES.md` 測試覆蓋欄位。

---

## 7. 新測試範例
```js
const { app, request, registerUser } = require('./setup');

describe('Example API', () => {
  let token;

  beforeAll(async () => {
    const user = await registerUser();
    token = user.token;
  });

  it('should return unified response format', async () => {
    const res = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('error', null);
    expect(res.body).toHaveProperty('message');
  });
});
```

---

## 8. 常見陷阱
1. 忘記設 `JWT_SECRET`  
  現象：認證相關測試 500 / token 為 `null`。

2. 新增測試檔但沒放進 `sequence.files`  
  現象：執行順序不可控，可能在共享 DB 下變得不穩定。

3. 以為購物車只需要 Session  
  若送了無效 Bearer Token，`dualAuth` 會直接 401，不會 fallback。

4. 依賴固定資料但沒先建立  
  範例：直接測訂單細節卻沒有先建立訂單，會拿到 404。

5. 以 UI 成功誤判 API 成功  
  前端有 toast，但真正判斷應回到 API response 斷言。

---

## 9. 目前測試狀態（2026-04-16）
- 執行命令：`$env:JWT_SECRET='test-secret'; npm run test`
- 結果：`6 test files / 35 tests` 全部通過。
- 若不設 `JWT_SECRET`：認證相關測試會失敗（此為環境前置，不是測試邏輯錯誤）。
