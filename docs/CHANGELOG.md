# CHANGELOG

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
