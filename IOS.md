# iOS 版（Capacitor）

2026-12-07 決定：用 Capacitor 把網頁版包成 iOS App，在 Mac mini M4 上編譯。遊戲本體不改，App 裡跑的就是 `dist/` 那份網頁。

## 已完成（遊戲端程式，網頁版行為不變）

| 項目 | 位置 |
|---|---|
| 原生橋接：判斷是否在 App 裡、取外掛、登入回程、存檔備份 | `src/native.js` |
| 登入跳轉：App 裡改走 `refillit://auth`，用系統瀏覽器視窗開 Google / Apple 頁面，回來時帶著同樣的網址參數重新載入 | `src/native.js`、`src/cloud.js` 的 `oauth()` |
| 存檔備份：localStorage 全部複製一份到原生 Preferences（不含 `.corrupt`）；啟動時 localStorage 是空的就還原；登出、重新開始、刪帳號時同步刪掉 | `src/native.js`、`src/main.js` 的 `persist` |
| Sign in with Apple：App 裡用原生 Apple 視窗拿 id token，再交給 Supabase `signInWithIdToken` / `linkIdentity`；網頁版走 OAuth，預設關閉（`APPLE_ON_WEB`） | `src/cloud.js` 的 `apple()`、`src/ui/welcome.js`、`src/ui/account.js` |
| App 內刪除帳號：設定 → 帳號 → 刪除帳號 → 確認卡（再按一次）→ 伺服器刪除 auth 使用者，所有資料表都 on delete cascade | `src/ui/account.js`、`src/cloud.js` 的 `deleteAccount()`、`supabase/functions/game` 的 `delete_account` |

**還沒在真機上測過**：外掛是用原生橋接注入的 `window.Capacitor.Plugins` 取得，網頁上不需要打包工具。第一次在 iPhone 上跑時，先確認 `Capacitor.Plugins.Preferences` 等外掛都拿得到。

## 待辦（依順序）

### 1. 部署伺服器（刪帳號要用）
`game` 函式多了 `delete_account`。用跟之前一樣的方式重新部署（見 ONLINE.md）。沒部署前，按刪除帳號會顯示「無法連上伺服器」，不會刪掉任何東西。

### 2. Apple Developer（使用者操作）
1. 加入 Apple Developer Program（每年 US$99）。個人帳號在商店上會顯示本名。
2. Certificates, Identifiers & Profiles → Identifiers → 新增 App ID，Bundle ID 填 `app.refillit`（要改的話，連 `src/native.js` 的 `APPLE_BUNDLE_ID` 一起改），勾選 **Sign in with Apple**。

### 3. Supabase 設定（使用者操作）
- Authentication → URL Configuration → Redirect URLs 加 `refillit://auth`。
- Authentication → Providers → Apple：打開，Client IDs 填 `app.refillit`。只用 App 內原生登入的話，這樣就夠了。
- 網頁版也要 Apple 登入時，再建 Services ID 和 Sign in with Apple 金鑰，填進同一個 provider，然後把 `src/cloud_config.js` 的 `APPLE_ON_WEB` 改成 `true`。

### 4. 在 Mac 上建立 iOS 專案
```bash
git clone <repo> && cd rest-around
npm init -y
npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/app @capacitor/browser @capacitor/preferences @capacitor-community/apple-sign-in
npx cap init Refillit app.refillit --web-dir dist
node tools/build_site.js
npx cap add ios
npx cap sync ios
npx cap open ios
```
在 Xcode 裡：
- Signing & Capabilities → 選 Team，加 **Sign in with Apple**。
- Info → URL Types 加一筆，URL Schemes 填 `refillit`。
- 直向畫面：Deployment Info 只勾 Portrait（manifest 也是直向）。

之後每次改完遊戲：`node tools/build_site.js && npx cap sync ios`，再從 Xcode 執行。
`package.json`、`capacitor.config.*`、`ios/` 要 commit 進 repo；`node_modules/` 不要。

### 5. 在真機上要確認的事
- 外掛拿得到（`Capacitor.Plugins` 裡有 App、Browser、Preferences、SignInWithApple）。
- Google 登入：系統瀏覽器視窗打開 → 登入 → 自動關閉 → 遊戲重新載入，並且已經登入。
- Apple 登入：開始畫面和設定裡的「綁定」都測一次。
- 忘記密碼、Email 綁定：在 iPhone 的郵件 App 點信裡的連結，會打開 App。
- 刪除帳號：刪掉之後重新開始，變成新的訪客。
- 存檔備份：玩一下，用 Mac 的 Safari 網頁檢閱器在主控台跑 `localStorage.clear(); location.reload()`（要一起跑：清完不重新載入的話，10 秒內的自動存檔會把「清空」也同步過去），重新載入後咖啡廳和登入狀態都要還在。
- 連續玩 20 分鐘，看發燙和耗電。

## 之後
- `@supabase/supabase-js` 現在從 CDN 載入，所以 App 第一次登入一定要有網路。可以考慮放進 `vendor/`。
- 降低「只是包裝網站」退件風險（審核規範 4.2）：加一個原生功能，例如打烊、員工累了的本機通知。
- 內購（例如「請開發者喝咖啡」）要走 Apple 的 StoreKit。
