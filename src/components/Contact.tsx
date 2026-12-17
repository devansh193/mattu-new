import { Icon, Key } from "./panel";

const WAYS = [
  { name: "Twitter (X)", handle: "@workwithkuro", href: "https://x.com/workwithkuro" },
  { name: "Email", handle: "workwithkuro@gmail.com", href: "mailto:workwithkuro@gmail.com" },
  { name: "Discord", handle: "Open my profile", href: "https://discord.com/users/710889197124321351" },
];

/** The last section: an introduction on the left, and one big cell for each way to get in touch on the right. */
export const Contact = () => (
  <section id="contact" aria-label="Contact" className="relative -mx-4 mt-4 mb-12 grid border-y border-line md:grid-cols-2">
    <Key className="top-[-3.5px] left-[-3.5px] max-[1040px]:hidden" />
    <Key className="top-[-3.5px] right-[-3.5px] max-[1040px]:hidden" />

    <div className="flex flex-col justify-between gap-10 px-4 pt-16 pb-10 md:pt-20 md:pr-10">
      <h2 className="font-pixel text-[clamp(1.75rem,5.4vw,3.25rem)] leading-[1.12]">
        Hi there,
        <br />
        I’m Kuro
      </h2>
      <div>
        <p className="text-[15px] leading-relaxed text-white/65">
          I help content creators transform their ideas into visually engaging, results-driven videos. From storytelling to editing and
          polishing visuals — I bring creativity and clarity together to make your content stand out.
        </p>
        <p className="mt-6 text-lg leading-snug text-balance">Ready to elevate your content? Let’s connect and make it happen!</p>
      </div>
    </div>

    <ul className="grid auto-rows-fr border-line max-md:border-t md:border-l">
      {WAYS.map(({ name, handle, href }) => (
        <li key={name} className="border-line not-first:border-t">
          <a
            href={href}
            target={href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noreferrer"
            className="group flex h-full items-end justify-between gap-4 px-4 pt-10 pb-5 -outline-offset-2 outline-[#4b9cf5] hover:bg-ember hover:text-black focus-visible:outline-2 active:bg-ember active:text-black md:pt-16"
          >
            <span>
              <span className="block font-pixel text-[clamp(1.5rem,3.6vw,2.25rem)] leading-[1.12]">{name}</span>
              <span className="mt-1.5 block text-[15px] text-white/65 group-hover:text-black group-active:text-black">{handle}</span>
            </span>
            <Icon d="M2.5 7.5l5-5M3.5 2.5h4v4" className="mb-1 size-5" />
          </a>
        </li>
      ))}
    </ul>
  </section>
);
