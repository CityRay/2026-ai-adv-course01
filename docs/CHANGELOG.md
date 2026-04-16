# CHANGELOG

## [Unreleased]
### Added
- 串接綠界 AIO 付款流程：
  - `POST /api/orders/:id/payment/ecpay/initiate`
  - `POST /api/orders/:id/payment/ecpay/verify`
- 新增 ECPay service 模組（AIO 參數組裝、CheckMacValue 計算、QueryTradeInfo 查詢）。
- `orders` 增加付款追蹤欄位：`payment_provider`、`merchant_trade_no`、`ecpay_trade_no`、`paid_at`、`payment_last_query_at`、`payment_last_result`、`payment_last_code`。

### Changed
- 訂單付款參數改為 `ChoosePayment=ALL`，由綠界頁面提供信用卡、WebATM 等可用方式。
- 訂單詳情頁維持單一「前往綠界付款」按鈕，返回後自動輪詢並可手動重查。
- 測試擴充 `orders.test.js`，覆蓋付款發起與查詢驗證流程。

### Fixed
- 修正付款查詢判斷：改以 `TradeStatus` 為主（`TradeStatus=1` 判定成功），避免付款完成後卡在「付款確認中」。
- 補強金額一致性檢查：`TradeStatus=1` 但金額不一致時回 `PAYMENT_AMOUNT_MISMATCH`。

### Removed
- 移除舊的模擬付款 API：`PATCH /api/orders/:id/pay`。

## [docs-bootstrap] - 2026-04-15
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
