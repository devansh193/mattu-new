export type Film = {
  title: string;
  /** Shown under the title. Shorts don't have it. */
  detail?: string;
  seconds: number;
  /** Any YouTube link. Unlisted is fine; private, or with embedding turned off, is not. Without one the film shows as "Media offline". */
  youtube?: string;
};

// The Long Play, by client. Two films to a side.
export const FILMS: Film[] = [
  {
    title: "Ryan Pictures",
    detail: "380k+ subscribers",
    seconds: 782,
    youtube: "https://youtu.be/Y76PMmZnYQY",
  },
  {
    title: "Pepezilla",
    detail: "200k+ subscribers",

    seconds: 1078,
    youtube: "https://youtu.be/9tjM627dvLk",
  },
  {
    title: "KayoYaDig",
    detail: "58k+ subscribers",

    seconds: 490,
    youtube: "https://youtu.be/Q9TrnCT_Bp0",
  },
  {
    title: "Waffloos Plus",
    detail: "100k+ subscribers",

    seconds: 1090,
    youtube: "https://youtu.be/kYLBNEn7KVI",
  },
];

// The Short Fuse, by the titles they have on YouTube.
export const SHORTS: Film[] = [
  { title: "$200,000 Patrick Mahomes Jersey", seconds: 59, youtube: "https://www.youtube.com/shorts/ve88PYjFzRU" },
  { title: "Biker Gets Rear Ended By Truck!", seconds: 17, youtube: "https://www.youtube.com/shorts/Cef4ylZQFiQ" },
  { title: "Adept Ad", seconds: 41, youtube: "https://www.youtube.com/shorts/R54WvpLRbWU" },
];

/** A1, A2, B1, B2... like the tracks on a record. */
export const trackNumber = (i: number) => `${String.fromCharCode(65 + Math.floor(i / 2))}${(i % 2) + 1}`;
