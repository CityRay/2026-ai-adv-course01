# User Story
作為 Flower Life 的顧客，我希望在訂單詳情頁可以前往綠界完成付款，並在回到網站後看到系統主動確認付款結果，而不是人工模擬付款。

# Spec
- 串接綠界 AIO 信用卡一次付清。
- 新增付款發起 API：`POST /api/orders/:id/payment/ecpay/initiate`。
- 新增付款查詢 API：`POST /api/orders/:id/payment/ecpay/verify`。
- 移除模擬付款 API：`PATCH /api/orders/:id/pay`。
- 訂單資料新增綠界追蹤欄位，並以啟動時 migration 方式相容既有 DB。
- 前端訂單頁改為：
  - 「前往綠界付款」
  - 返回後自動輪詢查詢（每 5 秒、最多 2 分鐘）
  - 支援手動立即重查
- 狀態規則：
  - 查詢成功且金額一致 => `paid`
  - 查詢明確失敗 => `failed`
  - 其餘維持 `pending`

# Tasks
- [x] 新增 ECPay service（CheckMacValue、建單參數、QueryTradeInfo）。
- [x] 更新 `orders` schema 與 migration（付款追蹤欄位 + index）。
- [x] 改造 `orderRoutes`，新增 initiate/verify 端點並移除模擬付款。
- [x] 改造訂單詳情頁 UI 與前端流程（導流、輪詢、重查）。
- [x] 擴充 `tests/orders.test.js` 覆蓋 initiate/verify。
- [x] 更新 `.env.example`、`docs/FEATURES.md`、`docs/ARCHITECTURE.md`、`docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`。
