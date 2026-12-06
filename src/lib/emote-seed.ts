// WHY: docs/adr/0038-media-and-theming-rules.md

export const EMOTE_SEED_PACK = {
  id: "classic",
  title: "Classic",
  description: "The original pixel set.",
} as const;

export const EMOTE_SEED: readonly { id: string; title: string; key: string }[] =
  [
    { id: "heart", title: "Heart", key: "emotes/5a4262ac7a7cac76.webp" },
    { id: "laugh", title: "Laugh", key: "emotes/2d6dbe2abab4a9ba.webp" },
    { id: "idea", title: "Idea", key: "emotes/75c6217e3cecf252.webp" },
    { id: "question", title: "Question", key: "emotes/152bf2647c086ecd.webp" },
    { id: "faceSad", title: "Sad face", key: "emotes/52ff43c49abe9ab5.webp" },
    { id: "alert", title: "Alert", key: "emotes/942dcbf432df26d0.webp" },
    { id: "anger", title: "Anger", key: "emotes/94df18a8ac6c6a0c.webp" },
    { id: "bars", title: "Bars", key: "emotes/9780e76413477af9.webp" },
    { id: "cash", title: "Cash", key: "emotes/5d629249b11c2ad5.webp" },
    { id: "circle", title: "Circle", key: "emotes/7dde943dcb13f959.webp" },
    { id: "cloud", title: "Cloud", key: "emotes/396c80d90744b28b.webp" },
    { id: "cross", title: "Cross", key: "emotes/09580e33259fa54a.webp" },
    { id: "dots1", title: "Dots 1", key: "emotes/2e6c94e33900daa3.webp" },
    { id: "dots2", title: "Dots 2", key: "emotes/b285f9b5b7a6ea8d.webp" },
    { id: "dots3", title: "Dots 3", key: "emotes/e42d99b0bde3dd1c.webp" },
    { id: "drop", title: "Drop", key: "emotes/3e3c5be1e02ed392.webp" },
    { id: "drops", title: "Drops", key: "emotes/eb702175a1bfc89d.webp" },
    {
      id: "exclamation",
      title: "Exclamation",
      key: "emotes/b8012ddb1be4b55e.webp",
    },
    {
      id: "exclamations",
      title: "Exclamations",
      key: "emotes/aa471aeb47523713.webp",
    },
    {
      id: "faceAngry",
      title: "Angry face",
      key: "emotes/4b1e059e3fb3551f.webp",
    },
    {
      id: "faceHappy",
      title: "Happy face",
      key: "emotes/5c3822ec44ee277b.webp",
    },
    {
      id: "heartBroken",
      title: "Broken heart",
      key: "emotes/58a02031e1711267.webp",
    },
    { id: "hearts", title: "Hearts", key: "emotes/1d3a7b97d3b40a26.webp" },
    { id: "music", title: "Music", key: "emotes/a850dd946d273d01.webp" },
    { id: "sleep", title: "Sleep", key: "emotes/a80f1fcd51fe2ca4.webp" },
    { id: "sleeps", title: "Sleeps", key: "emotes/25a55a2174303d36.webp" },
    { id: "star", title: "Star", key: "emotes/30fb91c0abf8ebff.webp" },
    { id: "stars", title: "Stars", key: "emotes/c86b4e1632939fa5.webp" },
    { id: "swirl", title: "Swirl", key: "emotes/df19e0bfc7cbe709.webp" },
  ];
