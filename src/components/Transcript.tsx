import type { Testimonial } from "./testimonials";

/** Testimonials set like an interview transcript: who is speaking on the left, their words on the right. */
export const Transcript = ({ lines }: { lines: readonly Testimonial[] }) => (
  <ul className="-mx-4 mt-10 border-b border-line md:mt-12">
    {lines.map(({ quote, name, detail }) => (
      <li key={quote} className="group border-t border-line">
        {/* Pointing at one dims the rest, like the films. */}
        <figure className="grid gap-x-10 gap-y-4 px-4 py-7 md:grid-cols-[15rem_1fr] md:items-baseline md:py-7 pointer-fine:in-[ul:hover]:not-in-[li:hover]:opacity-45">
          <figcaption className="text-[15px] leading-snug max-md:text-sm">
            <span className="group-hover:text-ember">{name}</span>
            {detail && <span className="mt-0.5 block text-[13px] leading-normal text-white/50">{detail}</span>}
          </figcaption>
          <blockquote className="text-[clamp(1.25rem,2.6vw,1.625rem)] leading-[1.35] text-pretty">{quote}</blockquote>
        </figure>
      </li>
    ))}
  </ul>
);
