# User Story
作為 Flower Life 的顧客，我希望在訂單付款時可以選擇 ATM 虛擬帳號，並在轉帳後由網站主動查詢綠界付款狀態。

# Spec
- 既有綠界 AIO 付款流程擴充支援 `ATM`。
- `POST /api/orders/:id/payment/ecpay/initiate` 新增 `paymentMethod` 參數：
  - `Credit`（預設）
  - `ATM`
- 訂單資料增加 `payment_method` 欄位，記錄交易使用的付款方式。
- ATM 發起時附帶 `ExpireDate`（由 `ECPAY_ATM_EXPIRE_DAYS` 控制，範圍 1~60）。
- 主動查詢時，ATM 未入帳維持 `pending`，並回傳銀行代碼/虛擬帳號/繳費期限資訊。

# Tasks
- [x] 擴充 ECPay service 支援 ATM 參數組裝。
- [x] 擴充 orders schema/migration 加入 `payment_method`。
- [x] 更新 orderRoutes 的 initiate/verify 邏輯與回傳欄位。
- [x] 更新訂單詳情頁，新增 ATM 付款按鈕與 ATM pending 訊息。
- [x] 擴充 `tests/orders.test.js`，涵蓋 ATM 發起與 pending 查詢。
- [x] 更新 `.env.example`、`docs/FEATURES.md`、`docs/ARCHITECTURE.md`、`docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`。
