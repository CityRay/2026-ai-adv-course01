# FEATURES

> 狀態說明：  
> `✅ 完成` = 具備程式碼實作，且有對應測試涵蓋主要路徑。  
> `🚧 進行中` = 有部分實作，但流程或測試尚未完整。  
> `✅ 完成（有限制）` = 核心流程可用，但存在已知限制需後續優化。

## 1. 使用者認證（Auth）
**狀態：已完成**

### 功能行為描述
使用者可透過 Email/密碼註冊與登入。註冊成功後立即回傳 JWT；登入後也回傳 JWT。  
`/api/auth/profile` 透過 Bearer Token 取得當前使用者資料，後端會再次查 DB 確認 user 仍存在。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 無 | 註冊並回傳 token |
| POST | `/api/auth/login` | 無 | 登入並回傳 token |
| GET | `/api/auth/profile` | JWT | 取得登入者資料 |

### 請求欄位
#### `POST /api/auth/register`
- 必填：`email`, `password`, `name`
- 規則：
  - `email` 必須符合 email regex
  - `password` 長度至少 6

#### `POST /api/auth/login`
- 必填：`email`, `password`

### 業務邏輯
- 註冊：
  1. 驗證欄位與格式
  2. 檢查 email 是否重複
  3. bcrypt hash 密碼
  4. 建立 user（role 固定 `user`）
  5. 簽發 7 天 JWT
- 登入：
  1. 查 email
  2. bcrypt compare
  3. 簽發 7 天 JWT

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | 欄位缺失、格式錯誤、密碼過短 |
| `CONFLICT` | 409 | Email 已註冊 |
| `UNAUTHORIZED` | 401 | 登入帳密錯誤 / 無效 token |
| `NOT_FOUND` | 404 | profile 查詢時 user 不存在 |

---

## 2. 前台商品瀏覽
**狀態：已完成**

### 功能行為描述
提供商品列表分頁與商品詳情查詢。首頁 Vue 頁面固定用 `limit=9`，後端列表 API 預設 `limit=10`，並限制最大 `100`。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| GET | `/api/products` | 無 | 商品列表（含 pagination） |
| GET | `/api/products/:id` | 無 | 商品詳情 |

### 查詢參數與預設值
#### `GET /api/products`
- `page`（預設 1，最小 1）
- `limit`（預設 10，最小 1，最大 100）

### 業務邏輯
- 列表依 `created_at DESC` 排序。
- 回傳 `pagination`：`total/page/limit/totalPages`。
- 詳情不存在時回 `NOT_FOUND`。

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `NOT_FOUND` | 404 | 查詢不存在商品 ID |

---

## 3. 購物車（雙模式認證）
**狀態：已完成（有非標準機制）**

### 功能行為描述
購物車支援兩種 owner：
1. 會員模式：`user_id`
2. 訪客模式：`session_id`（由 `X-Session-Id` 傳入）

前端 `Auth.getAuthHeaders()` 會「永遠帶 `X-Session-Id`」，若已登入再加 Bearer Token。  
後端 `dualAuth` 優先嘗試 JWT；若 token 無效直接 401，不會 fallback 到 session。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| GET | `/api/cart` | JWT 或 Session | 查詢購物車 |
| POST | `/api/cart` | JWT 或 Session | 新增商品 |
| PATCH | `/api/cart/:itemId` | JWT 或 Session | 更新數量 |
| DELETE | `/api/cart/:itemId` | JWT 或 Session | 刪除項目 |

### 請求欄位
#### `POST /api/cart`
- 必填：`productId`
- 選填：`quantity`（預設 1，必須正整數）

#### `PATCH /api/cart/:itemId`
- 必填：`quantity`（正整數）

### 業務邏輯
- 新增同商品時採「累加數量」。
- 新增與更新都會檢查商品庫存上限，不可超過 `products.stock`。
- 取得購物車時會 join `products`，回傳 `product.name/price/stock/image_url`。
- 總金額由 `sum(product.price * quantity)` 計算。

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | 無 Token 且無 Session / token 無效 |
| `VALIDATION_ERROR` | 400 | `productId` 缺失、`quantity` 非正整數 |
| `NOT_FOUND` | 404 | 商品不存在 / 購物車項目不存在 |
| `STOCK_INSUFFICIENT` | 400 | 加購或改量超過庫存 |

---

## 4. 訂單建立與綠界付款（AIO ALL + 本地主動查詢）
**狀態：已完成**

### 功能行為描述
登入會員可從購物車建立訂單，系統在 transaction 內一次完成建單、明細寫入、扣庫存與清空購物車。  
付款流程已串接綠界 AIO，後端固定以 `ChoosePayment=ALL` 建立綠界付款參數，使用者在綠界頁面可選擇信用卡、WebATM 等可用方式。  
本機無法接收 Server Notify 時，前端會主動呼叫查詢 API 反覆確認訂單狀態。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| POST | `/api/orders` | JWT | 從購物車建立訂單 |
| GET | `/api/orders` | JWT | 我的訂單列表 |
| GET | `/api/orders/:id` | JWT | 我的訂單詳情 |
| POST | `/api/orders/:id/payment/ecpay/initiate` | JWT | 建立綠界付款參數 |
| POST | `/api/orders/:id/payment/ecpay/verify` | JWT | 主動查詢綠界付款結果 |

### 請求欄位
#### `POST /api/orders`
- 必填：`recipientName`, `recipientEmail`, `recipientAddress`
- 驗證：`recipientEmail` 必須為合法 email

#### `POST /api/orders/:id/payment/ecpay/initiate`
- 無必填 body（由後端固定產生綠界 AIO 參數）
- 後端送出重點欄位：
  - `ChoosePayment=ALL`
  - `ReturnURL` 取自 `ECPAY_RETURN_URL`
  - `ClientBackURL` 指回 `/orders/:id?payment=returned`

#### `POST /api/orders/:id/payment/ecpay/verify`
- 無 body，使用訂單上的 `merchant_trade_no` 呼叫綠界 `QueryTradeInfo/V5`

### 業務邏輯（建單 transaction）
1. 驗證收件資料。
2. 讀取 `cart_items(user_id)` 與商品資訊。
3. 若購物車為空回 `CART_EMPTY`。
4. 若任何項目數量超庫存回 `STOCK_INSUFFICIENT`，並回傳商品名串列。
5. 計算 `total_amount`。
6. transaction 中執行：
  - 新增 `orders`
  - 新增每筆 `order_items`（保留商品名稱與價格快照）
  - `products.stock -= quantity`
  - 刪除該 user 全部購物車項目
7. 回傳訂單摘要（含 items）。

### 付款狀態機
- `TradeStatus=1` 且金額一致：`pending -> paid`。
- `TradeStatus=0`：維持 `pending`（代表尚未確認付款完成，可持續重查）。
- `RtnCode=0` 且 `RtnMsg` 為明確失敗訊息時：`pending -> failed`。
- 非 `pending` 訂單不可重新發起付款，會回 `INVALID_STATUS`。

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | 未提供 JWT |
| `VALIDATION_ERROR` | 400 | 收件資料缺失 / email 格式錯誤 |
| `CART_EMPTY` | 400 | 建單時購物車沒有項目 |
| `STOCK_INSUFFICIENT` | 400 | 建單前檢查到庫存不足 |
| `NOT_FOUND` | 404 | 查不到自己的訂單 |
| `INVALID_STATUS` | 400 | 非 pending 訂單嘗試發起付款 |
| `ORDER_ITEMS_EMPTY` | 400 | 訂單缺少商品明細，無法發起付款 |
| `PAYMENT_NOT_INITIATED` | 400 | 尚未建立綠界交易即查詢付款 |
| `PAYMENT_QUERY_FAILED` | 502 | 查詢綠界 API 失敗 |
| `PAYMENT_AMOUNT_MISMATCH` | 409 | 綠界回傳金額與訂單金額不一致 |

---

## 5. 後台商品管理
**狀態：已完成（有 DB 關聯限制）**

### 功能行為描述
管理員可查詢、新增、編輯、刪除商品。後台 Vue 頁面以 modal 編輯，儲存成功後重載列表。  
刪除前會先檢查該商品是否存在「pending 訂單」。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| GET | `/api/admin/products` | JWT + Admin | 分頁商品列表 |
| POST | `/api/admin/products` | JWT + Admin | 新增商品 |
| PUT | `/api/admin/products/:id` | JWT + Admin | 編輯商品 |
| DELETE | `/api/admin/products/:id` | JWT + Admin | 刪除商品 |

### 查詢參數與預設值
#### `GET /api/admin/products`
- `page` 預設 1
- `limit` 預設 10（範圍 1~100）

### 請求欄位
#### `POST /api/admin/products`
- 必填：`name`, `price`, `stock`
- 選填：`description`, `image_url`
- 規則：`price` 正整數、`stock` 非負整數

#### `PUT /api/admin/products/:id`
- 全欄位皆可選填，但若提供 `name` 不可空字串
- `price` 若提供必須正整數
- `stock` 若提供必須非負整數

### 業務邏輯
- 更新商品時採「partial merge」：未提供欄位沿用既有值。
- 更新時會更新 `updated_at = datetime('now')`。
- 刪除前檢查 pending 訂單中的引用數量；有 pending 即拒絕刪除。

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | 未登入 |
| `FORBIDDEN` | 403 | 非 admin |
| `VALIDATION_ERROR` | 400 | 請求欄位不合法 |
| `NOT_FOUND` | 404 | 商品不存在 |
| `CONFLICT` | 409 | 商品存在 pending 訂單，禁止刪除 |

### 已知限制
- `order_items.product_id` 有 foreign key。即使非 pending 訂單，若仍有關聯紀錄，DB 也可能阻止刪除商品。  
  現行程式只在應用層檢查 pending，不足以涵蓋全部刪除情境。

---

## 6. 後台訂單查詢
**狀態：已完成**

### 功能行為描述
管理員可查詢全站訂單，支援依狀態篩選（pending/paid/failed），並查看含商品明細與使用者資料的訂單詳情。

### API
| Method | Path | 認證 | 說明 |
| --- | --- | --- | --- |
| GET | `/api/admin/orders` | JWT + Admin | 訂單列表/分頁/狀態篩選 |
| GET | `/api/admin/orders/:id` | JWT + Admin | 訂單詳情 + user + items |

### 查詢參數與預設值
#### `GET /api/admin/orders`
- `page`：預設 1
- `limit`：預設 10（範圍 1~100）
- `status`：可選，合法值 `pending` / `paid` / `failed`
  - 若提供非法值，程式會忽略篩選（不報錯）

### 業務邏輯
- 列表 SQL 會依 `status` 動態組裝 WHERE。
- 詳情會額外 join 查詢 `users(name, email)` 放在 `data.user`。

### 錯誤碼與情境
| 錯誤碼 | HTTP | 情境 |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | 未登入 |
| `FORBIDDEN` | 403 | 非 admin |
| `NOT_FOUND` | 404 | 訂單不存在 |

---

## 7. 前端頁面互動與導頁規則
**狀態：已完成**

### 功能行為描述
- 頁首 `header-init.js` 根據登入狀態切換導覽列內容。
- 未登入不顯示「我的訂單」連結。
- `apiFetch` 收到 401 會清空 token/user 並導到 `/login`。
- 結帳與訂單頁面都先 `Auth.requireAuth()`，未登入會導向 `/login?redirect=...`。
- 後台 layout 載入時先 `Auth.requireAdmin()`，失敗導向登入頁。

### 重要 UI 行為
- 購物車頁會顯示免運門檻提示（`500` 元）。
- 訂單詳情頁支援綠界付款導流、返回後自動輪詢查詢與手動重查。
- 後台訂單頁點擊列可開詳情 modal。

---

## 8. 全域錯誤碼清單
| 錯誤碼 | 主要來源 |
| --- | --- |
| `VALIDATION_ERROR` | 欄位缺失、格式錯誤、數值不合法 |
| `UNAUTHORIZED` | 未登入、token 無效、使用者不存在 |
| `FORBIDDEN` | 非 admin 嘗試存取後台 API |
| `NOT_FOUND` | 查無商品/訂單/路徑 |
| `CONFLICT` | Email 重複、商品刪除衝突 |
| `STOCK_INSUFFICIENT` | 購物車或建單庫存不足 |
| `CART_EMPTY` | 建單時購物車為空 |
| `INVALID_STATUS` | 訂單狀態不允許付款轉換 |
| `PAYMENT_NOT_INITIATED` | 尚未建立綠界交易即查詢付款 |
| `PAYMENT_QUERY_FAILED` | 綠界查詢 API 失敗 |
| `PAYMENT_AMOUNT_MISMATCH` | 綠界查詢結果金額與訂單不一致 |
| `INTERNAL_ERROR` | 全域錯誤處理器捕捉到未預期錯誤 |

---

## 9. 完成狀態總表
| 功能 | 狀態 | 測試覆蓋 |
| --- | --- | --- |
| Auth API | ✅ 完成 | `tests/auth.test.js` |
| Products API | ✅ 完成 | `tests/products.test.js` |
| Cart API（雙模式） | ✅ 完成 | `tests/cart.test.js` |
| Orders API（含綠界主動查詢） | ✅ 完成 | `tests/orders.test.js` |
| Admin Products API | ✅ 完成（有限制） | `tests/adminProducts.test.js` |
| Admin Orders API | ✅ 完成 | `tests/adminOrders.test.js` |
