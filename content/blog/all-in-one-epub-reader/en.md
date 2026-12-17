---
title: "The only EPUB reader you need: Text-to-speech, a built-in dictionary, and Cloud Sync in one free app"
date: 2026-07-20
description: "A free EPUB reader with text-to-speech, a tap-to-look-up Chinese/Japanese dictionary, and Google Drive sync — one app, no ads, no subscription. On iOS and Android."
tags: ["getting-started"]
---

If you read a lot of EPUBs, you probably have several apps for it: one to read the book, a text-to-speech app for listening on your commute, a dictionary app for looking words up, and a cloud folder for the files. Each one works fine on its own, but your highlights end up in one app, your listening position in another, and your books spread across devices.

NovelGlide is a free EPUB reader I built to put all of this in one app. It reads your books aloud, looks words up when you tap them, and backs up your library and reading progress to your own Google Drive, synced between the devices you sign in on. It's on the [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356) and [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Den), and the core features are free, with no ads and no account needed to read.

This post goes through read-aloud, the dictionary, sync, and the reader itself, and notes what each one can't do yet.

## Read-aloud

![The reader while it reads aloud](/blog/all-in-one-epub-reader/read_aloud-en.png)

Open an EPUB, tap read-aloud, and NovelGlide reads the book using your device's built-in voices.

- Read-aloud with your device's voices is free, with no per-minute cap and no subscription. Apps like Speechify and ReadLoudly usually limit free listening to a few minutes, or ask for a monthly fee.
- Once it starts, it turns pages and moves on to the next chapter by itself, all the way to the end. You can set the speed, pitch, and volume, and pick the voice.

The voices come from your operating system's text-to-speech, so the quality depends on your device, but there's nothing to pay and nothing to install.

If you want a more natural voice, you can switch to High-quality read-aloud. It uses cloud voices, needs you to sign in to a NovelGlide account, and uses credits from a Pro subscription or a separately bought credit pack.

## Tap a word to look it up

NovelGlide's dictionary is built for reading Chinese and Japanese. It isn't an English dictionary. Tap a word while you read and you get an entry from:

- **Traditional Chinese**: Taiwan's Ministry of Education dictionary, with **注音 (Zhuyin)**.
- **Simplified Chinese**: CC-CEDICT, with **Pinyin**.
- **Japanese**: JMdict.

Definitions can be shown in Chinese, Japanese, or English, so an English speaker reading a Chinese or Japanese novel can get English definitions. You can't tap an English word to get an English definition, though: the lookup languages are Chinese and Japanese only.

If you're learning Chinese or Japanese by reading novels, this replaces a separate dictionary app, with no copying and pasting. For Traditional Chinese, few other EPUB readers include the Ministry of Education dictionary with Zhuyin.

## Your library, backed up to your own Google Drive

![The Google Drive sync settings](/blog/all-in-one-epub-reader/cloud_sync-en.png)

NovelGlide backs up to your own Google Drive account, using your own storage. Sign in with your Google account and the data stays in your account.

What syncs between your devices:

- your books (the EPUB files, covers, and metadata)
- your reading position, so you can pick up where you left off on another device
- your highlights and bookmarks
- your collections

Some of this is stored in Drive's hidden app data area, so it's a backup, not a folder of EPUBs you can browse in the Drive app. App settings like theme and font are per device for now, and don't sync.

If your phone is short on space, you can "Free up local space" once a book is uploaded, and download it again when you want to read it. The sync settings page also shows how many books and collections are in the cloud and how much of your Google Drive they use.

## On your phone and your tablet

NovelGlide runs on [iPhone and iPad](https://apps.apple.com/tw/app/novelglide/id6748090356) and [Android](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Den). With sync on, you can read part of a chapter on your phone, open the book on your tablet, and your position, highlights, and library are already there.

## The reader itself

![The reader](/blog/all-in-one-epub-reader/reader-en.png)

- **Paginated reading**, with sliders for font size and line height, and **automatic hyphenation** you can turn on for tidier justified text (English, German, French, Dutch, Spanish).
- **Vertical writing (縦書き / vertical-rl)**: Japanese EPUBs often use it, and many readers lay it out wrong. NovelGlide handles it.
- **Fixed-layout books**: manga, comics, and picture books in fixed-layout EPUB open and turn pages too, and on a tablet in landscape you can show two pages side by side. Their font size and line height are set by the book, so you can't change them.
- **Highlights** you can add, edit, and come back to.
- **Whole-book search**: search the entire book, or just the current chapter.
- Turn pages by swiping or by tapping either side of the screen. The page indicator can show page numbers, a percentage, or a progress bar, or you can hide it.
- Dark mode can follow your system setting, or you can switch it yourself.

## Finding books in the app

NovelGlide supports OPDS, a catalog format for ebooks. "Explore" comes with [Project Gutenberg](https://www.gutenberg.org/) (over 70,000 public domain books, with separate Chinese and Japanese catalogs) and [ManyBooks](https://manybooks.net/) built in. You can browse the catalogs, see covers and descriptions, search by keyword, and download a book straight into your library.

If you use other OPDS catalogs, you can add them yourself, including ones that need a username and password. In "Manage Sources" you can reorder your sources and hide built-in ones you don't use.

## Cost and privacy

Reading, the dictionary, cloud sync, and read-aloud with your device's voices are free, with no ads, and you don't need an account to read. If you want to chip in, there's an optional one-time tip jar. The only paid part is the optional Pro subscription, which currently gives you monthly credits for High-quality read-aloud. Everything else works without it.

NovelGlide doesn't make money from ads, so it has no reason to collect your reading data.

## Getting started

1. Install NovelGlide for free from the [App Store](https://apps.apple.com/tw/app/novelglide/id6748090356) (iPhone and iPad) or [Google Play](https://play.google.com/store/apps/details?id=com.kai_wu.novelglide&referrer=utm_source%3Dblog%26utm_medium%3Dweb%26utm_campaign%3Dall-in-one-epub-reader%26utm_content%3Den) (Android).
2. Add an EPUB of your own, without DRM. NovelGlide doesn't sell books.
3. Tap the read-aloud button to listen, or tap a Chinese or Japanese word to look it up. To back up your library and sync it across devices, sign in with Google.

## FAQ

**Q: Is NovelGlide free?**

A: Reading, the dictionary, sync, and read-aloud with your device's voices are free, with no ads. There's an optional Pro subscription that gives you monthly credits for High-quality read-aloud; everything else works without it. There's also an optional one-time tip jar if you'd like to support the app.

**Q: Does read-aloud cost extra or have a time limit?**

A: Not with your device's built-in voices: that's free, with no per-minute cap. The optional High-quality read-aloud uses cloud voices and spends credits from a Pro subscription or a credit pack.

**Q: Can I look up English words?**

A: No. The lookup languages are Traditional Chinese, Simplified Chinese, and Japanese. English is available as a definition language for them.

**Q: Do I need an account to read?**

A: No. You sign in with Google only if you want cloud backup and cross-device sync, and to a NovelGlide account only if you want High-quality read-aloud.
