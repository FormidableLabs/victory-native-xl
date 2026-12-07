import React, { useState } from "react";
import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { FeaturedBadge } from "formidable-oss-badges";
import introductionCityTemperatures from "@site/examples/introduction/IntroductionCityTemperatures.tsx?live";
import LiveExample from "../components/LiveExample";
import styles from "./index.module.css";

const INSTALL = "yarn add victory-native";

// Line icons on a 32-unit grid: ink strokes, accent for the data.
function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ink = "var(--vn-ink)";
const accent = "var(--vn-accent)";

const icons = {
  flexible: (
    <Icon>
      <rect x="5" y="5" width="9" height="9" rx="2" stroke={ink} />
      <rect x="18" y="5" width="9" height="9" rx="2" stroke={accent} />
      <rect x="5" y="18" width="9" height="9" rx="2" stroke={accent} />
      <rect x="18" y="18" width="9" height="9" rx="2" stroke={ink} />
    </Icon>
  ),
  easy: (
    <Icon>
      <path d="M8 22 4 16l4-6M24 10l4 6-4 6" stroke={ink} />
      <path d="m18 7-4 18" stroke={accent} />
    </Icon>
  ),
  fast: (
    <Icon>
      <path d="M5 23a11 11 0 1 1 22 0" stroke={ink} />
      <path d="m16 23 6-8" stroke={accent} />
    </Icon>
  ),
  line: (
    <Icon>
      <path d="M4 27h24" stroke={ink} />
      <path d="m5 21 6-7 5 4 6-9 5 4" stroke={accent} />
    </Icon>
  ),
  area: (
    <Icon>
      <path d="M5 22l6-6 5 3 6-8 5 5v11H5z" fill={accent} opacity="0.25" />
      <path d="M4 27h24" stroke={ink} />
      <path d="m5 22 6-6 5 3 6-8 5 5" stroke={accent} />
    </Icon>
  ),
  bar: (
    <Icon>
      <path d="M4 27h24" stroke={ink} />
      <path d="M8 23v-7M13 23V9M18 23v-5M23 23V13" stroke={accent} />
    </Icon>
  ),
  pie: (
    <Icon>
      <circle cx="16" cy="16" r="11" stroke={ink} />
      <path d="M16 5v11l9.5 5.5A11 11 0 0 0 16 5z" fill={accent} />
    </Icon>
  ),
};

const features = [
  {
    icon: icons.flexible,
    title: "Flexible",
    body: "Marks, axes and gestures are small parts that you compose. Each one owns its styles and behavior.",
  },
  {
    icon: icons.easy,
    title: "Easy to use",
    body: "Components and hooks give a working chart in a few lines, and room to customize every path.",
  },
  {
    icon: icons.fast,
    title: "Performant",
    body: "Skia draws and Reanimated animates, so charts can run at over 100 FPS, also on low-end devices.",
  },
];

const charts = [
  { icon: icons.line, title: "Line", to: "/docs/cartesian/line/" },
  { icon: icons.area, title: "Area", to: "/docs/cartesian/area/" },
  { icon: icons.bar, title: "Bar", to: "/docs/cartesian/bar/" },
  { icon: icons.pie, title: "Pie", to: "/docs/polar/pie/pie-charts" },
];

const projects = [
  {
    name: "Nuka Carousel",
    href: "https://commerce.nearform.com/open-source/nuka-carousel/",
    body: "A small, fast and accessibility-first React carousel.",
  },
  {
    name: "urql",
    href: "https://commerce.nearform.com/open-source/urql/",
    body: "A customizable GraphQL client for React, Svelte, Vue and plain JavaScript.",
  },
  {
    name: "React Native App Auth",
    href: "https://github.com/FormidableLabs/react-native-app-auth",
    body: "A React Native bridge for AppAuth, to sign in with OAuth 2 providers.",
  },
  {
    name: "FigLog",
    href: "https://www.figma.com/community/widget/1293230657540297914",
    body: "A Figma widget that records team decisions and how a design changes.",
  },
];

function InstallCommand() {
  const [label, setLabel] = useState("Copy");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL);
      setLabel("Copied");
    } catch {
      setLabel("Copy failed");
    }
    window.setTimeout(() => setLabel("Copy"), 1600);
  };
  return (
    <div className={styles.install}>
      <code>{INSTALL}</code>
      <button type="button" className={styles.copy} onClick={copy}>
        <span aria-live="polite">{label}</span>
      </button>
    </div>
  );
}

export default function Home(): React.JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout description={siteConfig.tagline}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <FeaturedBadge name="victory" className={styles.badge} />
          <div className={styles.heroText}>
            <h1 className={styles.title}>{siteConfig.title}</h1>
            <p className={styles.tagline}>{siteConfig.tagline}</p>
            <div className={styles.actions}>
              <Link className={styles.primary} to="/docs/getting-started">
                Get started
              </Link>
              <Link className={styles.secondary} to="/docs/gallery">
                Gallery
              </Link>
              <Link
                className={styles.secondary}
                href="https://github.com/FormidableLabs/victory-native-xl"
              >
                GitHub
              </Link>
            </div>
            <InstallCommand />
          </div>
        </div>
      </header>

      <main>
        <section className={styles.section}>
          <h2>Try it here</h2>
          <p className={styles.lead}>
            This chart runs in your browser with the same code as on iOS and
            Android, through React Native Web and Skia&apos;s CanvasKit. Every
            chart page in the docs has live examples like this one.
          </p>
          <LiveExample
            example={introductionCityTemperatures}
            hint="Pick a city, then move the pointer over the chart, or press and hold, then drag."
            gallery="weather/temperature-year"
          />
        </section>

        <section className={styles.section}>
          <h2>Why Victory Native</h2>
          <ul className={styles.grid}>
            {features.map(({ icon, title, body }) => (
              <li key={title}>
                <div className={styles.card}>
                  {icon}
                  <strong>{title}</strong>
                  <span>{body}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section}>
          <h2>Start with a chart</h2>
          <ul className={styles.grid}>
            {charts.map(({ icon, title, to }) => (
              <li key={title}>
                <Link className={styles.card} to={to}>
                  {icon}
                  <strong>{title}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${styles.section} ${styles.projects}`}>
          <h2>More open source from Nearform</h2>
          <ul className={styles.grid}>
            {projects.map(({ name, href, body }) => (
              <li key={name}>
                <a className={styles.card} href={href}>
                  <strong>{name}</strong>
                  <span>{body}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className={styles.lead} style={{ marginTop: 24 }}>
            <a href="https://commerce.nearform.com/open-source">
              See all Nearform open source projects
            </a>
          </p>
        </section>
      </main>
    </Layout>
  );
}
