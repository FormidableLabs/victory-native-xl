/**
 * One page per Gallery example, at the example's own route (for example
 * `/gallery/live/price-ticker`). The pages come from
 * `example/gallery.manifest.json`, so a new example gets a page with no
 * edits here. Each page renders the example's real file, loaded only in the
 * browser (see the `?lazy` query in live-example-loader.js).
 */
const fs = require("fs");
const path = require("path");
const { normalizeUrl } = require("@docusaurus/utils");

const repoRoot = path.resolve(__dirname, "../..");
const manifestPath = path.join(repoRoot, "example/gallery.manifest.json");

/** @type {import('@docusaurus/types').PluginModule} */
module.exports = function galleryPages(context) {
  return {
    name: "victory-native-docs-gallery-pages",
    getPathsToWatch() {
      return [manifestPath];
    },
    async loadContent() {
      return JSON.parse(await fs.promises.readFile(manifestPath, "utf8"));
    },
    async contentLoaded({ content, actions }) {
      const sections = content.sections.map((section) => ({
        id: section.id,
        title: section.title,
        examples: section.examples.map(({ id, title, route }) => ({
          id,
          title,
          route,
        })),
      }));
      const menu = await actions.createData(
        "gallery-menu.json",
        JSON.stringify(sections),
      );
      const examples = content.sections.flatMap((section) =>
        section.examples.map((example) => ({
          ...example,
          sectionTitle: section.title,
        })),
      );
      const link = (example) =>
        example ? { title: example.title, route: example.route } : null;
      examples.forEach((example, index) => {
        actions.addRoute({
          path: normalizeUrl([context.baseUrl, example.route]),
          component: "@site/src/components/GalleryPage/index.tsx",
          exact: true,
          modules: {
            menu,
            load: `${path.join(repoRoot, example.file)}?lazy`,
          },
          props: {
            example,
            previous: link(examples[index - 1]),
            next: link(examples[index + 1]),
          },
        });
      });
    },
  };
};
