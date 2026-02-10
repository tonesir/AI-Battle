# AI Battle ⚔️

一個自動化 AI 對戰系統，讓 **ChatGPT** 和 **Gemini** 針對特定主題進行多輪辯論，支援不同討論方向並自動整合即時新聞背景。

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)

## 📋 功能特色

- **🤖 雙 AI 對戰**：ChatGPT vs Gemini 側邊並排對話
- **📰 即時新聞背景**：自動抓取 4 個新聞來源作為討論基礎
- **🎯 多樣化討論方向**：投資、工程、創意、人文
- **⚙️ 彈性輪次設定**：5/10/15/20 輪或手動延長
- **🎨 護眼控制面板**：Tab 切換、點選新聞、直觀設定
- **🕵️ Stealth 模式**：反偵測瀏覽器自動化

## 🚀 快速開始

### 前置需求

- **Node.js** >= 18.0.0
- **Chrome** (或 Chromium 瀏覽器)

### 安裝依賴

```bash
npm install
```

### 啟動 Playwright Browsers

```bash
npx playwright install chromium
```

### 執行程式

```bash
# Windows
node ai-battle-real.js

# 或使用批次檔
start_battle.bat
```

## 📖 使用說明

### 1. 控制面板介紹

啟動後會開啟控制面板，具備以下區塊：

#### **新聞區域** (Tab 切換)
| 標籤 | 來源 | 內容 |
|------|------|------|
| 🇹🇼 TW Market | Yahoo Kimo 股市 | 台灣市場動態 |
| 🇺🇸 SA Trending | Seeking Alpha | 美股趨勢 |
| 🌍 CNBC Global | CNBC | 全球新聞 |
| 📖 Economist | Economist Business | 經濟學人觀點 |

點選任意新聞可自動填入主題與背景內容。

#### **設定區域**
- **Discussion Topic**: 手動輸入或點選新聞自動填入
- **Focus (討論方向)**:
  - Investment & Stocks - 投資策略與個股分析
  - Engineering & Tech - 工程應用與技術研發
  - Creative Ideation - 創意構想與未來情境
  - Humanities & Literacy - 人文倫理與社會影響
- **Length (輪次)**: 5 / 10 / 15 / 20 次交換

點選 **"START BATTLE ⚔️"** 開始對戰。

### 2. 對戰畫面

- 左側：**ChatGPT**
- 右側：**Gemini**
- 自動交替輪迴對話直至達到設定輪次

### 3. 延長對戰

原定輪次結束後會彈出確認視窗：
- **Extend +1/+3/+5/+10 Rounds**: 繼續對話
- **End Debate & Close**: 結束並關閉

## 🏗️ 架構概覽

```
┌─────────────────────────────────────────────────────────────┐
│                        主程式流程                              │
└─────────────────────────────────────────────────────────────┘
                               │
                               ├─► [1] 啟動 Chrome (Stealth 模式)
                               │
                               ├─► [2] 開啟分頁並排 (ChatGPT 左 | Gemini 右)
                               │
                               ├─► [3] 背景並行抓取 RSS 新聞
                               │    ├─ Yahoo TW
                               │    ├─ Seeking Alpha
                               │    ├─ CNBC Global
                               │    └─ Economist Business
                               │
                               ├─► [4] 控制面板 (選擇主題 + 設定參數)
                               │
                               └─► [5] 對戰循環
                                    │
                                    ├─ Gemini 回應 → 等待生成 → 抓取文字
                                    │                                   │
                                    └─► 傳遞給 GPT → 等待生成 → 抓取文字
                                                │
                                                └─► 重複至輪次完成
                                                       │
                                                       ├─ 結束或
                                                       └─ 延長
```

## 📁 專案結構

```
AI-Battle/
├── ai-battle-real.js       # 主程式
├── package.json            # 專案設定
├── start_battle.bat        # Windows 啟動批次檔
├── user_data/              # Chrome 持久化資料 (登入狀態、Cookies)
│   ├── Default/
│   │   ├── Web Data/
│   │   └── WebStorage/
│   ├── extensions_crx_cache/
│   └── Local State
└── node_modules/           # 依賴套件
```

## 🔧 技術細節

### 依賴套件

| 套件 | 版本 | 用途 |
|------|------|------|
| `playwright` | ^1.57.0 | 瀏覽器自動化 |
| `rss-parser` | ^3.13.0 | RSS 解析 |

### AI 互動偵測機制

#### Gemini
```javascript
生成完成偵完成偵測：
├─ "停止" / "Stop" 按鈕消失
└─ 文字長度穩定 2 週期 (各 2 秒)
```

#### ChatGPT
```javascript
生成完成偵測：
└─ "[aria-label='Stop generating']" 按鈕消失
```

### Stealth 模式設定

```javascript
chromium.launchPersistentContext(userDataDir, {
    headless: false,
    channel: 'chrome',
    args: [
        '--disable-blink-features=AutomationControlled',
        '--no-sandbox',
        '--disable-infobars'
    ],
    ignoreDefaultArgs: ['--enable-automation']
});
```

## ❓ 常見問題

### Q: 瀏覽器開啟後出現登入畫面怎麼辦？
**A:** 首次執行需手動登入 ChatGPT 和 Gemini，之後會透過 `user_data` 保留登入狀態。

### Q: 新聞抓取失敗怎麼辦？
**A:** 網絡連線問題，請檢查網路設定或稍後重試。錯誤會被捕捉並顯示佔位訊息。

### Q: AI 回應超時怎麼辦？
**A:** 預設等待時間：
- GPT: 120 秒
- Gemini: 130 秒

超時後會自動進入下一輪，並在 console 顯示 debug 訊息。

### Q: 如何中斷對戰？
**A:** 在結束確認視窗選擇 **"End Debate & Close"**。若程式中途卡住，直接關閉 Chrome 視窗即可。

### Q: `user_data` 資料夾是否可以刪除？
**A:** 可以刪除，但下次執行需重新登入兩個 AI 平台。

## 🔜 待優化項目

- [ ] 增加重試機制與錯誤恢復
- [ ] RSS 並行抓取優化
- [ ] 配置參數外置化
- [ ] 選擇器穩定性改進
- [ ] 日誌系統完備化
- [ ] 支援更多 AI 平台 (Claude、Perplexity 等)

## 📄 授權

ISC License

## 👤 作者

Created with ❤️ for research and learning purposes.

---

**注意**：本專案僅供學習研究使用，請遵守相關 AI 平台的使用條款。
