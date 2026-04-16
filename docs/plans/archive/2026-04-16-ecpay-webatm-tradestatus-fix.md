# User Story
作為 Flower Life 的開發者，我希望維持單一付款按鈕，但在綠界付款頁可選擇包含 WebATM 的付款方式，且付款成功後訂單能正確由主動查詢轉為已付款。

# Spec
- 綠界 AIO 建單參數 `ChoosePayment` 固定改為 `ALL`。
- 前端維持單一「前往綠界付款」按鈕，不新增其他付款按鈕。
- 付款驗證邏輯改為以 `TradeStatus` 為主：
  - `TradeStatus=1` 且金額一致 => `paid`
  - `TradeStatus=0` => `pending`
  - `RtnCode=0` 且錯誤訊息明確失敗 => `failed`
- 測試需覆蓋 `TradeStatus=1`（即使沒有 `RtnCode`）成功情境。

# Tasks
- [x] 更新 `src/services/ecpayService.js` 的 `ChoosePayment` 為 `ALL`。
- [x] 更新 `src/routes/orderRoutes.js` 的查詢狀態判斷規則。
- [x] 更新 `tests/orders.test.js`，驗證 `ChoosePayment=ALL` 與 `TradeStatus=1` 成功判定。
- [x] 更新 `docs/README.md`、`docs/ARCHITECTURE.md`、`docs/DEVELOPMENT.md`、`docs/FEATURES.md`、`docs/TESTING.md`、`docs/CHANGELOG.md`。
