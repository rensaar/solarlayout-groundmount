// The public landing page is a placeholder mock. It is never a source of
// requirements. Requirements come only from docs/domain/, the ADRs, the
// architecture and GitHub issues.

import Link from "next/link";
import { Amount, Button, Icon } from "@rensaar/ui";
import {
  CtaBand,
  Feature,
  FeatureGrid,
  Hero,
  HeroFrame,
  LogoStrip,
  LogoStripItem,
  PricePlan,
  Pricing,
  StatsBand,
  StatsBandItem,
} from "@rensaar/ui/marketing";
import {
  ArrowRight,
  ChartColumn,
  FileCheck,
  Map,
  Mountain,
  SolarPanel,
  Users,
} from "lucide-react";
import { SiteSketch } from "@/components/landing/site-sketch";
import { ForVisitor } from "@/components/landing/visitor";
import { CONTACT_EMAIL } from "@/lib/company";
import { messages } from "@/lib/messages";

const m = messages.home;
const SIGN_IN = { pathname: "/sign-in" };
const SIGN_UP = { pathname: "/sign-up" };

// A concept page while the product is in development: it shows the product
// being built, not today's screens. The logos, figures and prices are
// samples, to be replaced before launch.
const WORKFLOW = [
  [Map, m.workflow.site],
  [Mountain, m.workflow.terrain],
  [SolarPanel, m.workflow.equipment],
  [ChartColumn, m.workflow.preBid],
  [FileCheck, m.workflow.design],
  [Users, m.workflow.teams],
] as const;

// Sample marks, as the design system's LandingPage card draws them.
const MARKS = [
  "M10 0a10 10 0 1 0 0 20A10 10 0 0 0 10 0z",
  "M0 4h20v12H0z",
  "M10 0l10 20H0z",
  "M0 0h9v9H0zM11 11h9v9h-9z",
  "M2 10a8 8 0 0 1 16 0v8H2z",
  "M10 0l3 7h7l-6 4 2 9-6-5-6 5 2-9-6-4h7z",
];

export default function HomePage() {
  return (
    <>
      <Hero
        underNav
        title={m.title}
        lead={m.lead}
        actions={
          <ForVisitor
            signedIn={
              <Button asChild variant="primary" size="xl">
                <Link href="/projects">
                  {messages.nav.dashboard} <Icon icon={ArrowRight} />
                </Link>
              </Button>
            }
            signedOut={
              <>
                <Button asChild variant="primary" size="xl">
                  <Link href={SIGN_UP}>
                    {messages.nav.signUp} <Icon icon={ArrowRight} />
                  </Link>
                </Button>
                <Button asChild size="xl">
                  <Link href={SIGN_IN}>{messages.nav.signIn}</Link>
                </Button>
              </>
            }
          />
        }
        note={<ForVisitor signedIn={null} signedOut={m.note} />}
        media={
          <HeroFrame>
            <SiteSketch />
          </HeroFrame>
        }
      />
      <LogoStrip
        label={m.logos.label}
        className="pt-6 pb-12 tablet:pt-6 tablet:pb-12 desktop:pt-6 desktop:pb-12"
      >
        {MARKS.map((mark, i) => (
          <LogoStripItem key={mark}>
            <svg
              viewBox="0 0 82 24"
              role="img"
              aria-label={m.logos.logoLabel.replace("{n}", String(i + 1))}
              className="h-icon-xl fill-current font-sans text-lg font-semibold"
            >
              <path d={mark} transform="translate(0 2)" />
              <text x="28" y="18">
                {m.logos.logo.replace("{n}", String(i + 1))}
              </text>
            </svg>
          </LogoStripItem>
        ))}
      </LogoStrip>
      <FeatureGrid
        id="workflow"
        tone="subtle"
        eyebrow={m.workflow.eyebrow}
        title={m.workflow.title}
        lead={m.workflow.lead}
      >
        {WORKFLOW.map(([icon, feature]) => (
          <Feature key={feature.title} icon={icon} title={feature.title}>
            {feature.text}
          </Feature>
        ))}
      </FeatureGrid>
      <StatsBand eyebrow={m.stats.eyebrow} title={m.stats.title}>
        {m.stats.items.map(([value, label]) => (
          <StatsBandItem key={label} value={value} label={label} />
        ))}
      </StatsBand>
      <Pricing
        id="pricing"
        eyebrow={m.pricing.eyebrow}
        title={m.pricing.title}
        lead={m.pricing.lead}
      >
        <PricePlan
          name={m.pricing.starter.name}
          audience={m.pricing.starter.audience}
          price={<Amount value={4900} />}
          unit={m.pricing.starter.unit}
          action={
            <Button asChild size="lg" block>
              <Link href={SIGN_UP}>{messages.nav.signUp}</Link>
            </Button>
          }
          features={m.pricing.starter.features}
        />
        <PricePlan
          featured
          featuredLabel={m.pricing.team.featured}
          name={m.pricing.team.name}
          audience={m.pricing.team.audience}
          price={<Amount value={9800} />}
          unit={m.pricing.team.unit}
          action={
            <Button asChild variant="primary" size="lg" block>
              <Link href={SIGN_UP}>{messages.nav.signUp}</Link>
            </Button>
          }
          features={m.pricing.team.features}
        />
        <PricePlan
          name={m.pricing.enterprise.name}
          audience={m.pricing.enterprise.audience}
          price={m.pricing.enterprise.price}
          action={
            <Button asChild size="lg" block>
              <a href={`mailto:${CONTACT_EMAIL}`}>
                {m.pricing.enterprise.action}
              </a>
            </Button>
          }
          features={m.pricing.enterprise.features}
        />
      </Pricing>
      <ForVisitor
        signedIn={
          <CtaBand
            className="pt-0 tablet:pt-0 desktop:pt-0"
            title={m.cta.signedIn.title}
            text={m.cta.signedIn.text}
            actions={
              <Button asChild variant="primary" size="xl">
                <Link href="/projects">{messages.nav.dashboard}</Link>
              </Button>
            }
          />
        }
        signedOut={
          <CtaBand
            className="pt-0 tablet:pt-0 desktop:pt-0"
            title={m.cta.signedOut.title}
            text={m.cta.signedOut.text}
            actions={
              <>
                <Button asChild variant="primary" size="xl">
                  <Link href={SIGN_UP}>{messages.nav.signUp}</Link>
                </Button>
                <Button asChild variant="inverse-outline" size="xl">
                  <Link href={SIGN_IN}>{messages.nav.signIn}</Link>
                </Button>
              </>
            }
          />
        }
      />
    </>
  );
}
