import type { ReactNode } from "react";
import { Key } from "./panel";

type Props = {
  id: string;
  title: string;
  /** The line beside the title. */
  note: ReactNode;
  /** The first section of its own page: carries the page's main heading and starts at the navbar's line. */
  top?: boolean;
  children: ReactNode;
};

/** One section of a page, ruled off by the page's grid lines. */
export const Section = ({ id, title, note, top = false, children }: Props) => {
  const Heading = top ? "h1" : "h2";
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`relative -mx-4 px-4 pt-16 pb-12 md:pt-20 ${top ? "-mt-4" : "mt-4 border-t border-line"}`}
    >
      <Key className="top-[-3.5px] left-[-3.5px] max-[1040px]:hidden" />
      <Key className="top-[-3.5px] right-[-3.5px] max-[1040px]:hidden" />

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <Heading id={`${id}-title`} className="font-pixel text-[clamp(1.75rem,5.4vw,3.25rem)] leading-[1.12]">
          {title}
        </Heading>
        <p className="max-w-76 text-sm leading-relaxed text-white/65">{note}</p>
      </div>

      {children}
    </section>
  );
};
