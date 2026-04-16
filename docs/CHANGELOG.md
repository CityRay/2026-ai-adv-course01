# CHANGELOG

## 2026-04-16
### Added
- 新增綠界 AIO 信用卡付款串接：`POST /api/orders/:id/payment/ecpay/initiate`。
- 新增本地端主動查詢付款驗證：`POST /api/orders/:id/payment/ecpay/verify`，以 QueryTradeInfo 更新訂單狀態。
- 新增 ECPay service 模組（CheckMacValue、AIO 參數組裝、QueryTradeInfo 呼叫）。
- 訂單資料表新增付款追蹤欄位：`payment_provider`、`merchant_trade_no`、`ecpay_trade_no`、`paid_at`、`payment_last_query_at`、`payment_last_result`、`payment_last_code`。

### Changed
- 移除模擬付款流程 `/api/orders/:id/pay`。
- 訂單詳情頁改為「前往綠界付款 + 返回後自動輪詢查詢 + 手動重查」流程。
- `.env.example` 增加 `ECPAY_RETURN_URL` 設定。

### Verified
- 擴充 `tests/orders.test.js`，涵蓋綠界付款初始化與查詢驗證流程（含 mock 外部 API）。

## 2026-04-15
### Added
- 建立專案文件體系：
  - `AGENTS.md`
  - `docs/README.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DEVELOPMENT.md`
  - `docs/FEATURES.md`
  - `docs/TESTING.md`
  - `docs/CHANGELOG.md`
  - `docs/plans/`、`docs/plans/archive/`

### Documented
- API 路由總覽（含認證需求、路由檔映射）。
- 啟動流程、middleware 鏈、統一回應格式。
- JWT / Admin / 購物車 dual-mode 認證機制細節。
- SQLite schema（欄位、型別、約束、關聯）。
- 功能行為、參數規格、錯誤碼與交易流程。
- 測試執行順序、依賴關係、helper 用法與常見陷阱。

### Verified
- 測試在設定 `JWT_SECRET` 後可完整通過：`32/32`。

### Notes
- 目前付款流程為 API 模擬（`/api/orders/:id/pay`），尚未接入真實金流 SDK。
- `.env.example` 雖有 `ECPAY_*` 變數，現行程式碼尚未使用。
