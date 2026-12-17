import { Contact } from "@/components/Contact";
import { FilmSection } from "@/components/FilmSection";
import { FILMS, SHORTS } from "@/components/films";
import { Hero } from "@/components/Hero";
import { Section } from "@/components/Section";
import { TESTIMONIALS } from "@/components/testimonials";
import { Transcript } from "@/components/Transcript";

export default function Home() {
  return (
    <>
      <Hero />
      <FilmSection id="work" title="The Long Play" films={FILMS}>
        A tree keeps its years in rings. I keep mine in full-length films, edited start to finish.
      </FilmSection>
      <FilmSection id="shorts" title="The Short Fuse" films={SHORTS} tall>
        Under a minute each, so every second has to earn its place.
      </FilmSection>
      <Section id="testimonials" title="What People Say" note="From the people who handed me their footage.">
        <Transcript lines={TESTIMONIALS.slice(0, 5)} />
      </Section>
      <Contact />
    </>
  );
}
