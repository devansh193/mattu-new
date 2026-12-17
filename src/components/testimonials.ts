export type Testimonial = {
  quote: string;
  name: string;
  /** Shown under the name. */
  detail?: string;
};

// Strongest first: the landing page shows the first five, and /testimonials shows them all.
export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      "Kuro was one of my first editors who helped me get my first big videos on YouTube. He's an OG, high quality edits, and great to work with. Highly recommended!",
    name: "Ryan Pictures",
    detail: "380k+ subscribers",
  },
  {
    quote: "Super creative guy. Always on time. The ideas and the quality of the videos are just something else!!!",
    name: "Pepezilla",
    detail: "200k+ subscribers",
  },
  {
    quote:
      "Fast, reliable, and insanely talented. He took my rough footage and turned it into something I was proud to upload. Couldn't recommend enough!",
    name: "Noxiee",
  },
  {
    quote:
      "One of the smoothest collaborations I've had. Kuro not only edits but also understands content strategy. The videos performed way better after his touch.",
    name: "MJ",
  },
  {
    quote:
      "Kuro just gets it. Every edit feels like it's made to keep viewers hooked till the very end. Super easy to work with and always brings fresh ideas.",
    name: "Venom",
  },
];
