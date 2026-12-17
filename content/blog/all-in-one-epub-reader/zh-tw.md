---
title: "唯一你需要的 EPUB 閱讀器：語音朗讀、中日文字典、雲端同步一次滿足"
date: 2026-07-20
description: "NovelGlide 是免費 EPUB 閱讀器，內建無上限語音朗讀、中日文字典查詢（注音／拼音）與 Google Drive 雲端同步，支援 iPhone、iPad 與 Android，無廣告免帳戶。"
tags: ["getting-started"]
---

認真讀 EPUB 的話，手機裡常常會有好幾個 App：一個用來讀書，一個文字轉語音 App 在通勤時聽，一個字典 App 用來查生字，再加上一個放檔案的雲端資料夾。每個單獨用都還可以，但醒目提示在這個 App、聽到哪裡記在另一個 App，書也分散在不同裝置上。

NovelGlide 是我開發的免費 EPUB 閱讀器，想把這些事放在同一個 App 裡：它可以朗讀、點一下查生字，也能把書庫和閱讀進度備份到你自己的 Google Drive，在登入的裝置之間同步。目前在 [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356) 和 [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-tw) 都可以下載，基本功能免費、沒有廣告，閱讀也不需要帳戶。

這篇依序介紹朗讀、查字典、同步和閱讀本身，也會把每個功能目前做不到的地方一起寫出來。

## 朗讀

![朗讀中的閱讀畫面](/blog/all-in-one-epub-reader/read_aloud-zh-tw.png)

開啟一本 EPUB，按下朗讀，NovelGlide 會用手機內建的語音把書念出來。

- 用裝置內建語音朗讀是免費的，沒有分鐘數限制，也不用訂閱。Speechify、ReadLoudly 這類 App 的免費額度常常只有幾分鐘，或是要付月費才能繼續聽。
- 按下開始後會自動翻頁、自動接下一章，一路念到最後。語速、音調、音量和語音都可以自己調整。

語音是作業系統內建的文字轉語音，音質會因裝置而不同，但不用付費，也不用另外安裝。

想要更自然的聲音，也可以改用「高品質朗讀」。它用雲端語音，需要登入 NovelGlide 帳戶，並使用 Pro 訂閱的每月點數或另外購買的點數包。

## 點一下查生字

NovelGlide 的字典是為了讀中文和日文做的，不是英文字典。閱讀時點一下字詞，可以查到：

- **繁體中文**：台灣教育部的辭典，附注音。
- **簡體中文**：CC-CEDICT，附拼音。
- **日文**：JMdict。

釋義可以顯示成中文、日文或英文，所以母語是英文、在讀中文或日文小說的人，也能看到英文解釋。但它不能點英文單字查英文釋義，查詢的語言只有中文和日文。

如果你是靠讀小說學中文或日文，這個功能可以取代另外開一個字典 App，不用複製貼上。繁體中文用的是教育部的辭典和注音，目前很少 EPUB 閱讀器有整合。

## 書庫備份到你自己的 Google Drive

![Google Drive 同步的設定畫面](/blog/all-in-one-epub-reader/cloud_sync-zh-tw.png)

NovelGlide 把資料備份到你自己的 Google Drive 帳戶，用的是你自己的儲存空間。用你的 Google 帳戶登入後，資料就存在你的帳戶裡。

會在裝置之間同步的有：

- 書（EPUB 檔案、封面和書目資料）
- 閱讀進度，在另一台裝置可以從上次的地方接著讀
- 醒目提示和書籤
- 收藏分類

一部分資料存在 Google Drive 給 App 專用的隱藏區域，所以它是一份備份，不是可以在 Drive App 裡逐本瀏覽的 EPUB 資料夾。佈景主題、字型這類 App 設定目前是每台裝置各自設定的，不會同步。

手機空間不夠的話，書上傳到雲端之後可以「釋放本機空間」，要讀的時候再下載回來。雲端同步的設定頁面也看得到雲端上存了幾本書、幾個收藏，以及 Google Drive 用了多少空間。

## 手機和平板都能用

NovelGlide 支援 [iPhone 與 iPad](https://apps.apple.com/tw/app/novelglide/id6748090356) 和 [Android](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-tw)。搭配上面的同步，在手機讀到一半，換到平板開啟，進度、醒目提示和書庫都會在。

## 閱讀本身

![直書的閱讀畫面](/blog/all-in-one-epub-reader/reader_vertical-zh-tw.png)

- **分頁閱讀**，字型大小和行高可以用滑桿調整。可以開關**自動斷字**，讓左右對齊的文字比較整齊（支援英文、德文、法文、荷蘭文、西班牙文）。
- **直書（vertical-rl）**：日文 EPUB 常用直書，很多閱讀器在這裡會排錯，NovelGlide 有特別處理。
- **固定版面的書**：漫畫、繪本這類固定版面的 EPUB 也能開啟、翻頁，平板橫放時可以雙頁並排。字型大小和行高由書本身決定，無法調整。
- **醒目提示**可以新增、編輯，之後也能回頭檢視。
- **整本搜尋**：可以搜尋整本書，也可以只搜尋目前這一章。
- 翻頁可以左右滑動，也可以輕觸螢幕兩側。頁碼可以顯示成頁數、百分比或進度條，不需要的話也能隱藏。
- 深色模式可以跟著系統設定，也可以自己切換。

## 在 App 裡找書

NovelGlide 支援 OPDS，這是電子書用的線上書目格式。「探索」裡內建了 [Project Gutenberg](https://www.gutenberg.org/)（超過七萬本公版書，另外有中文和日文的書目）和 [ManyBooks](https://manybooks.net/)，可以瀏覽書目、看封面和簡介，也可以用關鍵字搜尋，想讀的書直接下載到書庫。

如果你有常用的 OPDS 書庫，也可以自己新增，需要帳號密碼的書庫也能登入。在「管理來源」裡可以調整書源的順序，用不到的內建書源也可以隱藏。

## 費用與隱私

閱讀、查字典、雲端同步和用裝置語音朗讀都是免費的，沒有廣告，閱讀也不需要註冊帳戶。想支持的話，可以給一次性的小額贊助（Tip Jar）。要付費的只有選用的 Pro 訂閱，目前內容是高品質朗讀的每月點數；不訂閱，其他功能都照樣能用。

因為 NovelGlide 不靠廣告賺錢，也就沒有理由去蒐集你的閱讀資料。

## 開始使用

1. 從 [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356)（iPhone、iPad）或 [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-tw)（Android）免費安裝 NovelGlide。
2. 加入一本你自己的、沒有 DRM 的 EPUB。NovelGlide 不賣書。
3. 按朗讀按鈕可以聽書，點中文或日文字詞可以查字典。想備份書庫、跨裝置同步的話，登入 Google 帳戶就好。

## 常見問題

**Q：NovelGlide 是免費的嗎？**

A：閱讀、查字典、同步和裝置語音朗讀都免費，也沒有廣告。另外有選用的 Pro 訂閱，提供高品質朗讀的每月點數；不訂閱也能使用其他所有功能。想支持的話，也有一次性的小額贊助（Tip Jar）。

**Q：朗讀要付費或有時間限制嗎？**

A：用裝置內建語音朗讀不用付費，也沒有分鐘數限制。選用的高品質朗讀用雲端語音，會扣 Pro 訂閱或點數包的點數。

**Q：可以查英文單字嗎？**

A：不行，查詢的語言只有繁體中文、簡體中文和日文。英文可以當作這些語言的釋義語言。

**Q：閱讀需要帳戶嗎？**

A：不需要。想要雲端備份和跨裝置同步時，要登入 Google 帳戶；使用高品質朗讀時，要登入 NovelGlide 帳戶。
