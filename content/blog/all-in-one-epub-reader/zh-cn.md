---
title: "唯一你需要的EPUB阅读器：朗读、内置词典与云同步，一个免费App全搞定"
date: 2026-07-20
description: "NovelGlide是一款免费EPUB阅读器，集成朗读、中日词典查询与Google Drive云同步于一身，无广告、无需注册，iOS与Android双平台可用。"
tags: ["getting-started"]
---

认真读 EPUB 的话，手机里常常会有好几个 App：一个用来读书，一个文字转语音 App 在通勤时听，一个词典 App 用来查生词，再加上一个放文件的云盘。每个单独用都还可以，但标注在这个 App、听到哪里记在另一个 App，书也分散在不同设备上。

NovelGlide 是我开发的免费 EPUB 阅读器，想把这些事放在同一个 App 里：它可以朗读、点一下查生词，也能把书库和阅读进度备份到你自己的 Google Drive，在登录的设备之间同步。目前在 [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356) 和 [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-cn) 都可以下载，基本功能免费、没有广告，阅读也不需要账户。

这篇依次介绍朗读、查词、同步和阅读本身，也会把每个功能目前做不到的地方一起写出来。

## 朗读

![朗读中的阅读画面](/blog/all-in-one-epub-reader/read_aloud-zh-cn.png)

打开一本 EPUB，点朗读，NovelGlide 会用手机自带的语音把书念出来。

- 用设备自带语音朗读是免费的，不限分钟数，也不用订阅。Speechify、ReadLoudly 这类 App 的免费额度常常只有几分钟，或者要付月费才能继续听。
- 点开始后会自动翻页、自动接下一章，一直念到最后。语速、音调、音量和语音都可以自己调整。

语音是操作系统自带的文字转语音，音质会因设备而不同，但不用付费，也不用另外安装。

想要更自然的声音，也可以改用“高品质朗读”。它使用云端语音，需要登录 NovelGlide 账户，并使用 Pro 订阅的每月点数或另外购买的点数包。

## 点一下查生词

NovelGlide 的词典是为读中文和日文做的，不是英文词典。阅读时点一下词语，可以查到：

- **繁体中文**：台湾教育部的辞典，附注音。
- **简体中文**：CC-CEDICT，附拼音。
- **日文**：JMdict。

释义可以显示成中文、日文或英文，所以母语是英文、在读中文或日文小说的人，也能看到英文解释。但它不能点英文单词查英文释义，查询的语言只有中文和日文。

如果你是靠读小说学中文或日文，这个功能可以取代另外开一个词典 App，不用复制粘贴。繁体中文用的是台湾教育部的辞典和注音，目前很少 EPUB 阅读器有整合。

## 书库备份到你自己的 Google Drive

![Google Drive 同步的设置画面](/blog/all-in-one-epub-reader/cloud_sync-zh-cn.png)

NovelGlide 把数据备份到你自己的 Google Drive 账户，用的是你自己的存储空间。用你的 Google 账户登录后，数据就存在你的账户里。

会在设备之间同步的有：

- 书（EPUB 文件、封面和书目信息）
- 阅读进度，在另一台设备可以从上次的地方接着读
- 高亮标注和书签
- 收藏分类

一部分数据存在 Google Drive 给 App 专用的隐藏区域，所以它是一份备份，不是可以在 Drive App 里逐本浏览的 EPUB 文件夹。主题、字体这类 App 设置目前是每台设备各自设置的，不会同步。

手机空间不够的话，书上传到云端之后可以“释放本机空间”，要读的时候再下载回来。云同步的设置页面也能看到云端存了几本书、几个收藏，以及 Google Drive 用了多少空间。

## 手机和平板都能用

NovelGlide 支持 [iPhone 与 iPad](https://apps.apple.com/tw/app/novelglide/id6748090356) 和 [Android](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-cn)。配合上面的同步，在手机上读到一半，换到平板打开，进度、标注和书库都在。

## 阅读本身

![阅读画面](/blog/all-in-one-epub-reader/reader-zh-cn.png)

- **分页阅读**，字体大小和行高可以用滑块调整。可以开关**自动断字**，让两端对齐的文字更整齐（支持英文、德文、法文、荷兰文、西班牙文）。
- **竖排（vertical-rl）**：日文 EPUB 常用竖排，很多阅读器在这里会排错，NovelGlide 有专门处理。
- **固定版面的书**：漫画、绘本这类固定版面的 EPUB 也能打开、翻页，平板横放时可以双页并排。字体大小和行高由书本身决定，无法调整。
- **高亮标注**可以新增、编辑，之后也能回头查看。
- **全书搜索**：可以搜索整本书，也可以只搜索当前这一章。
- 翻页可以左右滑动，也可以点屏幕两侧。页码可以显示成页数、百分比或进度条，不需要的话也能隐藏。
- 深色模式可以跟随系统设置，也可以自己切换。

## 在 App 里找书

NovelGlide 支持 OPDS，这是电子书用的在线书目格式。“探索”里内置了 [Project Gutenberg](https://www.gutenberg.org/)（超过七万本公版书，另外有中文和日文的书目）和 [ManyBooks](https://manybooks.net/)，可以浏览书目、看封面和简介，也可以用关键词搜索，想读的书直接下载到书库。

如果你有常用的 OPDS 书库，也可以自己添加，需要账号密码的书库也能登录。在“管理来源”里可以调整来源的顺序，用不到的内置来源也可以隐藏。

## 费用与隐私

阅读、查词、云同步和用设备语音朗读都是免费的，没有广告，阅读也不需要注册账户。想支持一下，可以一次性**打赏**。要付费的只有可选的 Pro 订阅，目前内容是高品质朗读的每月点数；不订阅，其他功能照样能用。

因为 NovelGlide 不靠广告赚钱，也就没有理由去收集你的阅读数据。

## 开始使用

1. 从 [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356)（iPhone、iPad）或 [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Dzh-cn)（Android）免费安装 NovelGlide。
2. 添加一本你自己的、没有 DRM 的 EPUB。NovelGlide 不卖书。
3. 点朗读按钮可以听书，点中文或日文词语可以查词典。想备份书库、跨设备同步的话，用 Google 账户登录就好。

## 常见问题

**Q：NovelGlide 是免费的吗？**

A：阅读、查词、同步和设备语音朗读都免费，也没有广告。另外有可选的 Pro 订阅，提供高品质朗读的每月点数；不订阅也能使用其他所有功能。想支持一下，也可以一次性打赏。

**Q：朗读要付费或有时长限制吗？**

A：用设备自带语音朗读不用付费，也不限分钟数。可选的高品质朗读使用云端语音，会扣 Pro 订阅或点数包的点数。

**Q：可以查英文单词吗？**

A：不行，查询的语言只有繁体中文、简体中文和日文。英文可以作为这些语言的释义语言。

**Q：阅读需要账户吗？**

A：不需要。想要云备份和跨设备同步时，要用 Google 账户登录；使用高品质朗读时，要登录 NovelGlide 账户。
