// Note: type annotations allow type checking and IDEs autocompletion
import { themes as prismThemes, type PrismTheme } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

const title = "Victory Native";

// One Light / One Dark on the site's code background. `replace` swaps
// token colors that are under WCAG AA (4.5:1) on that background for a
// shade of the same hue that passes.
function codeTheme(
  base: PrismTheme,
  backgroundColor: string,
  replace: Record<string, string>,
): PrismTheme {
  return {
    ...base,
    plain: { ...base.plain, backgroundColor },
    styles: base.styles.map((entry) => {
      const color = entry.style.color && replace[entry.style.color];
      return color ? { ...entry, style: { ...entry.style, color } } : entry;
    }),
  };
}

const GITHUB = "https://github.com/FormidableLabs/victory-native-xl";
const tagline =
  "A charting library for React Native with a focus on performance and customization.";

const config: Config = {
  title,
  tagline,
  url: "https://commerce.nearform.com/",
  baseUrl:
    // eslint-disable-next-line no-undef
    process.env.VERCEL_ENV === "preview" ? "/" : "/open-source/victory-native",
  onBrokenLinks: "throw",
  markdown: {
    hooks: {
      onBrokenMarkdownLinks: "warn",
    },
  },
  favicon: "img/favicon.png",
  organizationName: "Nearform Commerce",
  projectName: "victory-native",

  // Even if you don't use internalization, you can use this field to set useful
  // metadata like html lang. For example, if your site is Chinese, you may want
  // to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
        gtag: {
          trackingID: "G-M971D063B9",
        },
      },
    ],
  ],

  plugins: [
    "./plugins/react-native-web.js",
    async function myPlugin() {
      return {
        name: "docusaurus-tailwindcss",
        configurePostCss(postcssOptions) {
          // Appends TailwindCSS and AutoPrefixer.
          postcssOptions.plugins.push(require("tailwindcss"));
          postcssOptions.plugins.push(require("autoprefixer"));
          return postcssOptions;
        },
      };
    },
  ],

  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Victory Native XL",
      logo: {
        alt: "Nearform",
        src: "img/nearform-logo-white.svg",
      },
      items: [
        // Plain links: two `doc` items in one sidebar are both active on
        // every docs page.
        {
          to: "/docs/",
          label: "Docs",
          position: "left",
          activeBaseRegex: "/docs/(?!gallery)",
        },
        {
          to: "/docs/gallery",
          label: "Gallery",
          position: "left",
          activeBaseRegex: "/docs/gallery",
        },
        {
          href: GITHUB,
          className: "header-github-link",
          "aria-label": "GitHub Repository",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      logo: {
        alt: "Nearform logo",
        src: "img/nearform-logo-white.svg",
        href: "https://commerce.nearform.com",
        width: 100,
        height: 100,
      },
      links: [
        {
          title: "Docs",
          items: [
            { label: "Getting started", to: "/docs/getting-started" },
            { label: "Gallery", to: "/docs/gallery" },
            { label: "Migrating to v45", to: "/docs/migrating-to-v45" },
          ],
        },
        {
          title: "Community",
          items: [
            { label: "GitHub", href: GITHUB },
            { label: "Issues", href: `${GITHUB}/issues` },
            { label: "Releases", href: `${GITHUB}/releases` },
          ],
        },
        {
          title: "More",
          items: [
            {
              label: "Nearform open source",
              href: "https://commerce.nearform.com/open-source",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Nearform`,
    },
    prism: {
      theme: codeTheme(prismThemes.oneLight, "#f6f7f9", {
        "hsl(230, 4%, 64%)": "#5f6676", // comment
        "hsl(35, 99%, 36%)": "#a25f01", // number, class name
        "hsl(5, 74%, 59%)": "#d52f20", // property, tag
        "hsl(119, 34%, 47%)": "#3e7d3d", // string
        "hsl(221, 87%, 60%)": "#2666f0", // function, operator
        "hsl(198, 99%, 37%)": "#0177aa", // url
      }),
      darkTheme: codeTheme(prismThemes.oneDark, "#202123", {
        "hsl(220, 10%, 40%)": "#8d93a2", // comment
      }),
    },
    metadata: [
      {
        name: "title",
        content: `${title} - React Charting Components`,
      },
      {
        name: "description",
        content: tagline,
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        name: "keywords",
        content:
          "victory, victory-native, documentation, react, react-native, charts, charting, data, viz, d3",
      },
      { property: "og:type", content: "website" },
      {
        property: "og:url",
        content: "https://commerce.nearform.com/open-source/victory-native/",
      },
      {
        property: "og:title",
        content: `${title} - React Native Charting Components`,
      },
      {
        property: "og:description",
        content: tagline,
      },
      {
        property: "og:image",
        content:
          "https://commerce.nearform.com/open-source/victory-native/open-graph.png",
      },
      { property: "twitter:card", content: "summary_large_image" },
      {
        property: "twitter:url",
        content: "https://commerce.nearform.com/open-source/victory-native/",
      },
      {
        property: "twitter:title",
        content: `${title} - React Native Charting Components`,
      },
      {
        property: "twitter:description",
        content: tagline,
      },
      {
        property: "twitter:image",
        content:
          "https://commerce.nearform.com/open-source/victory-native/open-graph.png",
      },
    ],
  } satisfies Preset.ThemeConfig,
};

export default config;
