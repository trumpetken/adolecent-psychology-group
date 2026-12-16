# 青春期的心理變化｜分組互動網頁

## 檔案說明

|檔案|用途|
|-|-|
|`index.html`|學生用的頁面（選班級 → 選組別 → 拖曳圖卡、寫解決方案、看其他組）|
|`admin.html`|老師管理頁（看全班進度、清空重來、匯出 CSV）|
|`firebase-config.js`|**唯一需要您修改的設定檔**（Firebase 連線資料、班級名稱）|
|`firestore.rules`|Firebase 安全規則（要貼到 Firebase 網站）|
|`core.js`、`style.css`|共用程式與樣式，不用改|
|`images/`|放 12 張圖片（見下）|

## 圖片（放進 `images/` 資料夾）

情境漫畫：`scene1.jpg` ～ `scene6.jpg`（第 1～6 組）
心理變化圖卡：`card1-anxiety.png`、`card2-independence.png`、`card3-mood.png`、`card4-idol.png`、`card5-friends.png`、`card6-audience.png`

副檔名不用刻意統一：網頁會自動嘗試 jpg、png、webp。只要檔名（不含副檔名）正確即可。
找不到圖時，畫面會顯示「找不到圖片 ○○」，方便您檢查檔名。

## 先在電腦上試玩（不需要任何設定）

把整個資料夾放在一起，直接用 Chrome 開啟 `index.html`。
因為還沒填 Firebase，網頁會顯示黃色的「示範模式」提示，資料只存在這台電腦，可以先試操作與版面。

\---

## 上線步驟（約 20～30 分鐘）

### 一、建立 Firebase 專案

1. 到 https://console.firebase.google.com，用 Google 帳號登入 → 「建立專案」，名稱隨意（例如 `puberty-class`），Google Analytics 可以關閉。
2. 左側 **Build → Firestore Database → 建立資料庫**：

   * 位置選 `asia-east1`（台灣）。
   * 模式選「**正式版模式**」（稍後會貼上規則）。
3. 左側 **Build → Authentication → 開始使用 → Sign-in method → Google → 啟用**（只有老師的「清空」功能會用到）。
4. 專案設定（左上齒輪）→ 「您的應用程式」→ 點 **`</>` 網頁** → 取一個暱稱 → 註冊。畫面會出現一段 `firebaseConfig = { ... }`，把裡面的 6 個值複製起來。
5. 打開 `firebase-config.js`，把 `YOUR\\\_` 開頭的值，換成剛剛複製的值（保留雙引號）。
同一個檔案可以順便把班級名稱改成「701」「702」之類。**`id: "c1"`、`"c2"` 請不要改。**

### 二、貼上安全規則

1. Firestore Database → 上方「**規則**」分頁。
2. 打開 `firestore.rules`，把裡面的 `YOUR\\\_TEACHER\\\_EMAIL@gmail.com` 換成**您自己的 Google 帳號**（只有這個帳號能清空資料）。
3. 全部複製，貼到 Firebase 規則編輯區（取代原有內容）→ **發布**。

### 三、上傳到 GitHub

1. 登入 https://github.com → 右上 **+ → New repository**，名稱例如 `puberty-class`，選 **Public** → Create。
2. 點 **uploading an existing file**（或 Add file → Upload files），把所有檔案**連同 `images` 資料夾**一起拖進去 → Commit changes。
（網頁上傳單檔上限 25MB，您壓縮後的圖片沒問題。）
3. **Settings → Pages → Build and deployment → Branch 選 `main`、資料夾 `/ (root)` → Save。**
4. 等 1～2 分鐘，頁面上方會出現網址：

   * 學生：`https://您的帳號.github.io/puberty-class/`
   * 老師：`https://您的帳號.github.io/puberty-class/admin.html`

### 四、把網址加入 Firebase 授權網域（老師登入才會成功）

Firebase → Authentication → **Settings → Authorized domains → 新增網域** → 填 `您的帳號.github.io`（只填網域，不含後面的路徑）。

### 五、測試

1. 用手機或另一台電腦開學生網址，選班級、組別、拖一張圖卡、打字。
2. 在另一個視窗開同一班的另一個組別，確認看得到剛剛那組的內容（「看其他組」）。
3. 開 `admin.html`，確認看得到進度；試著「清空這組」，第一次會跳出 Google 登入。
4. 測試資料請用 `admin.html` 的「清空本班」清掉。

\---

## 上課怎麼用

* iPad 用 Chrome 開學生網址，可以「分享 → 加入主畫面」，下次一點就開。
* 學生選完班級、組別後，內容會**自動儲存**，重新整理或誤關頁面也會回到原本那一組（3 小時內）。
* 圖卡操作：圖卡區可左右滑動；**長按約 0.3 秒**後拖曳到上方框內；點框內圖卡右上角的 × 可移除。
* 「看其他組」只能看，沒有任何編輯按鈕。
* 老師用 `admin.html`：看進度條、點情境圖放大、**匯出 CSV**（Excel 開啟不會亂碼）、清空單組或整班。兩個班的資料是分開存放的，不會互相影響。

## 需要知道的事

* **沒有密碼的取捨**：依您的設計，學生可以自由選組別，所以理論上，懂技術的學生可以用開發者工具改到別組的資料。網頁介面已完全隔離，但安全規則沒有逐組驗證身分。對國中課堂活動通常夠用；規則也限制了資料格式與字數，避免被亂塞資料。
* 老師的「清空」需要 Google 登入且帳號必須與規則內的 Email 一致，學生無法清空。
* 增加班級：在 `firebase-config.js` 新增 `{ id: "c3", name: "…" }`，並把 `firestore.rules` 裡的 `\\\['c1', 'c2']` 改成 `\\\['c1', 'c2', 'c3']`，再重新發布規則。
* 免費額度：6 組×2 班的使用量遠低於 Firebase 免費方案（Spark）。
* 若畫面上方出現紅色「連線有問題」，最常見原因：`firebase-config.js` 的值貼錯、規則還沒發布、或 Firestore 還沒建立。
* 修改網頁後重新上傳到 GitHub，等 1～2 分鐘；若沒更新，iPad 的 Chrome 可長按重新整理或清除快取。

