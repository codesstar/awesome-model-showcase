# Contributing

Thanks for helping! Add one work per pull request, or open an issue if you'd rather not edit files.

**What qualifies**

- It was made with one of the models listed in the README, and the creator says so in the post.
- The work link opens directly in a browser: a game, 3D scene, web page, tool, or a repo with the source.
- Video-only posts are welcome in the *Video-only Demos* section if they are original work.
- No reshares of an existing entry, no "now available on our platform" announcements.

**What to include**

- Model name
- Work link (empty for video-only demos)
- Link to the original post on X (or elsewhere)
- Creator handle
- One sentence on what it is (English; Chinese welcome too)

Entries live in `data/works/<vendor>/<model>.json`. Every README and model page is generated from them by `node scripts/build.mjs`, so please don't edit the generated Markdown by hand.

---

# 投稿

一次 PR 加一个作品；不想改文件就开 Issue。要求：作者说明了用的是哪个模型、作品链接能直接打开；附上模型名、作品链接、原帖链接、作者账号和一句话说明。

条目存放在 `data/works/<厂商>/<模型>.json`，所有 README 和模型页都由 `node scripts/build.mjs` 生成，请不要手改生成出来的 Markdown。
