import type { Metadata } from "next";
import { Section } from "@/components/Section";
import { TESTIMONIALS } from "@/components/testimonials";
import { Transcript } from "@/components/Transcript";

export const metadata: Metadata = { title: "Testimonials" };

export default function Testimonials() {
  return (
    <Section id="all-testimonials" title="What People Say" note="From the people who handed me their footage." top>
      <Transcript lines={TESTIMONIALS} />
    </Section>
  );
}
