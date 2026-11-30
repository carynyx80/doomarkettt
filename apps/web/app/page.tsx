import { CursorGlow } from "@/components/home/CursorGlow";
import { FeatureStory } from "@/components/home/FeatureStory";
import { Hero } from "@/components/home/Hero";
import { FAQ, FinalCTA, Footer, HomeNav, HowItWorks, TokenSection } from "@/components/home/Sections";
import { SniperSlider } from "@/components/home/SniperSlider";
import { StatsStrip } from "@/components/home/StatsStrip";
import { TrendingRail } from "@/components/home/TrendingRail";

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-paper text-ink">
      <CursorGlow />
      <HomeNav />
      <main>
        <Hero />
        <StatsStrip />
        <TrendingRail />
        <SniperSlider />
        <FeatureStory />
        <HowItWorks />
        <TokenSection />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
