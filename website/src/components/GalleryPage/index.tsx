import BrowserOnly from "@docusaurus/BrowserOnly";
import Link from "@docusaurus/Link";
import Heading from "@theme/Heading";
import Layout from "@theme/Layout";
import PaginatorNavLink from "@theme/PaginatorNavLink";
import clsx from "clsx";
import { Suspense, lazy, useId } from "react";
import liveStyles from "../LiveExample/styles.module.css";
import { apiDocsPath, chartTypeName } from "./apiDocs";
import type { Load } from "./GalleryPreview";
import styles from "./styles.module.css";
import { webNote } from "./webNotes";

const REPO = "https://github.com/FormidableLabs/victory-native-xl/blob/main";

type ExampleLink = { title: string; route: string };

type MenuSection = {
  id: string;
  title: string;
  examples: (ExampleLink & { id: string })[];
};

/** An entry of `example/gallery.manifest.json`, with its section's title. */
type GalleryExample = {
  id: string;
  title: string;
  summary: string;
  sectionTitle: string;
  chartType: string;
  apis: readonly string[];
  themes: readonly string[];
  route: string;
  file: string;
};

type Props = {
  example: GalleryExample;
  previous: ExampleLink | null;
  next: ExampleLink | null;
  menu: MenuSection[];
  /** Imports the example's file; called in the browser only. */
  load: Load;
};

// React Native Web, Reanimated, Skia and the example load only in the
// browser, in `live-` chunks (see plugins/react-native-web.js).
const GalleryPreview = lazy(
  () =>
    import(/* webpackChunkName: "live-gallery-preview" */ "./GalleryPreview"),
);

export default function GalleryPage({
  example,
  previous,
  next,
  menu,
  load,
}: Props) {
  const id = useId();
  const summaryId = `${id}-summary`;
  const note = webNote(example.id);

  // Same name and description as the example's charts, which replace it.
  const placeholder = (
    <div
      className={clsx(liveStyles.placeholder, styles.placeholder)}
      role="img"
      aria-label={example.title}
      aria-describedby={summaryId}
      aria-busy="true"
    >
      <span className={liveStyles.placeholderLabel}>Loading live example…</span>
    </div>
  );

  return (
    <Layout title={`${example.title} | Gallery`} description={example.summary}>
      <div className={clsx("container", styles.page)}>
        <div className="row">
          <aside className={clsx("col col--3", styles.aside)}>
            <nav className={clsx("menu", styles.menu)} aria-label="Gallery">
              <Link className={styles.menuHome} to="/docs/gallery">
                Gallery
              </Link>
              {menu.map((section) => (
                <div key={section.id} className={styles.menuSection}>
                  <span className={styles.menuSectionTitle}>
                    {section.title}
                  </span>
                  <ul className="menu__list">
                    {section.examples.map((entry) => (
                      <li key={entry.id} className="menu__list-item">
                        <Link
                          className={clsx(
                            "menu__link",
                            entry.id === example.id && "menu__link--active",
                          )}
                          aria-current={
                            entry.id === example.id ? "page" : undefined
                          }
                          to={entry.route}
                        >
                          {entry.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>
          <main className={clsx("col col--9", styles.main)}>
            <nav aria-label="Breadcrumbs" className={styles.breadcrumbs}>
              <ul className="breadcrumbs">
                <li className="breadcrumbs__item">
                  <Link className="breadcrumbs__link" to="/docs/gallery">
                    Gallery
                  </Link>
                </li>
                <li className="breadcrumbs__item breadcrumbs__item--active">
                  <span className="breadcrumbs__link">
                    {example.sectionTitle}
                  </span>
                </li>
              </ul>
            </nav>
            <Heading as="h1">{example.title}</Heading>
            <p className={styles.lead} id={summaryId}>
              {example.summary}
            </p>

            <div className={styles.frame}>
              <BrowserOnly fallback={placeholder}>
                {() => (
                  <Suspense fallback={placeholder}>
                    <GalleryPreview
                      load={load}
                      placeholder={placeholder}
                      label={example.title}
                      describedBy={summaryId}
                      themes={example.themes}
                    />
                  </Suspense>
                )}
              </BrowserOnly>
              {note && (
                <p className={clsx(liveStyles.notice, styles.notice)}>{note}</p>
              )}
            </div>

            <dl className={styles.details}>
              <dt>Chart</dt>
              <dd>{chartTypeName(example.chartType)}</dd>
              <dt>APIs</dt>
              <dd>
                <ul className={styles.apis}>
                  {example.apis.map((api) => {
                    const docs = apiDocsPath(api);
                    return (
                      <li key={api}>
                        {docs ? (
                          <Link to={docs}>
                            <code>{api}</code>
                          </Link>
                        ) : (
                          <code>{api}</code>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </dl>

            <p className={styles.source}>
              <a href={`${REPO}/${example.file}`}>View the source on GitHub</a>
            </p>

            <nav className="pagination-nav" aria-label="More examples">
              {previous && (
                <PaginatorNavLink
                  permalink={previous.route}
                  title={previous.title}
                  subLabel="Previous"
                />
              )}
              {next && (
                <PaginatorNavLink
                  permalink={next.route}
                  title={next.title}
                  subLabel="Next"
                  isNext
                />
              )}
            </nav>
          </main>
        </div>
      </div>
    </Layout>
  );
}
