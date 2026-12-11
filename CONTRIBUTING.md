# Contributing

Thank you for contributing!

<a href="https://github.com/FormidableLabs/victory-native-xl#maintenance-status">
  <img alt="Maintenance Status" src="https://img.shields.io/badge/maintenance-active-green.svg" />
</a>

### Maintainers

- [Grant Sander](https://github.com/gksander)
- [Keith Luchtel](https://github.com/keithluchtel)
- [Carlos Kelly](http://github.com/carloskelly13)
- [Eli Zibin](https://github.com/zibs)

## Development

### Installing dependencies

Use the Node version in `.node-version` and Yarn 4 through Corepack:

```sh
$ corepack enable
$ yarn install
```

### Examples

The example app in `example` is an Expo app with native modules (Skia, Reanimated, Worklets and Gesture Handler), so it does not run in Expo Go. Build and install it once on a simulator, emulator or device:

```sh
$ yarn workspace example ios
# or
$ yarn workspace example android
```

Then run the library build in watch mode and the Metro server together:

```sh
$ yarn dev
```

Each screen in `example/app` is a route. Routes whose names end in `-debug` are narrow fixtures for checking one behaviour by hand.

### Build and checks

Our task system mostly takes care of all task dependencies and things you need. When you first clone this repo or a new branch, run:

```sh
# Run all checks. Re-run this command for your normal workflow.
$ yarn check:code

# Run tests
$ yarn test
```

`check:code` also runs `check:worklets`. It fails when a function given to a gesture callback or a Reanimated worklet API in `lib/src` is not a worklet after the worklets Babel plugin runs. The usual cause is a gesture chain that does not start at `Gesture.X()`.

### Tests

Use the lowest test layer that can prove the behaviour, then add broader checks when what the user sees can regress.

| Change                                                     | Test                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Scales, domains, ticks, padding, bounds or data transforms | Unit tests next to the utility (`lib/src/**/*.test.ts`)                             |
| Exported types, props, refs or render arguments            | Type tests in `lib/type-tests/`, checked by `yarn typecheck`                        |
| Skia path building                                         | Unit tests of the path inputs                                                       |
| Headless or `explicitSize` rendering                       | Unit tests for the layout helpers, plus a headless golden test                      |
| Gesture logic                                              | Unit tests of the pure helpers, then a check in the example app                     |
| Mounted charts, gestures and animation                     | A check in the example app on a device or simulator; say what you checked in the PR |
| Docs snippets                                              | Keep them to exported APIs; type-check a TSX snippet when you can                   |

Some guidelines:

- Keep chart math in pure functions so unit tests can run it in Node.
- Prefer small fixtures with named edge cases, and check coordinates and domain values directly.
- Add a regression test for a reported bug. Check that it fails before your fix.
- Do not claim a performance change without a measurement before and after, on a named device or simulator.
- For a check by hand, write down the platform, the device or simulator, the example route, the steps and what you expected.

### Headless golden tests

Headless rendering is covered by golden PNG tests under `lib/test/headless/`. They render smoke fixtures with Skia’s Node headless API and compare output to committed reference images via `pixelmatch`. These tests run as part of `yarn test` and `yarn check:code`. They prove headless rendering and lock down a few deterministic fixtures; they do not replace a check of a mounted chart in the example app.

From the repo root:

```sh
$ yarn workspace victory-native test:headless
```

To refresh golden images after an intentional visual change:

```sh
$ yarn workspace victory-native test:headless:update-golden
```

Look at the generated `*.diff.png` files before you accept a new golden image, and do not commit them. Do not update goldens to make a failing test pass.

The characterization tests compare scene-graph JSON files under `lib/test/headless/__characterization__/`. To record them again after an intentional change:

```sh
$ yarn workspace victory-native test:headless:record
```

Review the JSON diff before you commit it, as you would a golden image.

### Performance lab

The example route `/perf-lab` ("Performance Lab (Debug)") measures fixed chart cases with seeded data. Use it for every performance claim: measure, change, measure again.

Each case mounts a chart, waits 1 s, then records for a fixed time (5 s by default) while its workload runs:

| Case          | Chart and workload                                              |
| ------------- | --------------------------------------------------------------- |
| `line-1k`     | Line, 1,000 points, new data every 250 ms                       |
| `line-10k`    | Line, 10,000 points, new data every 250 ms                      |
| `scatter-1k`  | Scatter, 1,000 points, new data every 250 ms                    |
| `bars-300`    | 300 labelled bars, new data every 250 ms                        |
| `bars-365cat` | 365 category bars, `viewport.x` [0, 6], `setViewport` pan loop  |
| `line-anim`   | Line, 31 points, timing animation 600 ms, new data every 800 ms |
| `bars-anim`   | 31 bars, timing animation 600 ms, new data every 800 ms         |
| `panzoom-1k`  | Line, 1,000 points, `setViewport` pan and zoom loop             |
| `stream-500`  | Line, 500-point window, one point appended every 50 ms          |

Three more cases mount a live Gallery example as it is, with its own stream: `heart-monitor`, `sliding-window` and `price-ticker`. They have no commit probe; in development builds `profiler` counts their React renders.

A run reports, in ms:

- UI thread: `useFrameCallback` frame intervals (mean, p50, p95, max) and dropped frames against the display period.
- JS thread: `requestAnimationFrame` intervals and dropped frames.
- Motion (`stream-500` and the Gallery cases): on each UI frame, the thing that moves (the window's right edge, the sweep head) in data units. The case or the example reports it with `useMotionProbe` (`example/components/MotionProbe.tsx`). `motion.ratio` is the largest step between two frames over the median step, and `null` when the median step is 0 (most frames stood still). `motion.meanRatio` is the largest step over the mean step, and `motion.still` the share of frames that did not move. Smooth motion gives ratios near 1 and `still` near 0; a chart that moves only on React commits stands still for frames, then jumps.
- Commit: from the first render of the case's chart in a render pass to the layout effect of its last Skia child. This span includes the Skia Canvas's own React root, which renders in a layout effect, and works in Release builds. It does not include passive effects or the drawing on the UI thread. In `bars-365cat` and `panzoom-1k` it starts after the chart's own hooks have run. `React.Profiler` reports only in development builds and does not see the Skia root, so its numbers are an extra `profiler` field there.

Each run ends with one JSON line in the console and in the `perf-results` text (one line per run). Measure frame times and commits in Release builds: development builds are several times slower and their numbers do not compare. Live charts must also move smoothly in the default development build (`installDebug` on Android), so measure `motion` there too, and compare debug runs only with debug runs.

Open a case by hand from the route's buttons, or with a deep link:

```sh
$ xcrun simctl openurl <udid> "foobar:///perf-lab?case=line-1k&runs=5&ms=5000&auto=1&t=1"
$ adb shell am start -a android.intent.action.VIEW -d "'foobar:///perf-lab?case=line-1k&runs=5&auto=1&t=1'"
```

Give `t` a new value to start a case again while the route is open. On Android, keep the inner single quotes: without them the device shell cuts the link at the first `&`.

To run every case 5 times on one device and write CSVs, install a Release build, then use the runner. It drives the app with the Argent CLI (`argent` on `PATH`, npm package `@swmansion/argent`):

```sh
$ node scripts/perf-lab.mjs run --device <udid-or-serial> --runs 5 --label base --out /tmp/vnxl-perf
```

It writes `<label>-…-runs.csv` (one row per run), `-summary.csv` (median, min, max and spread per case and metric) and `-host.txt` (the machine load before and after). The runner restarts the app before each case and runs one extra first run, which it drops (a cold start; change it with `--discard`). It reads the UI only after the expected time of all runs, because a UI read costs the app frames. If the case is late, it waits for the runs left and reads again. A failed case is listed in `-host.txt`, the other cases still run, and the exit code is 1. The host line is the load average and the free memory.

To compare two heads, build and run each head on the same device, then:

```sh
$ node scripts/perf-lab.mjs compare /tmp/vnxl-perf/base-…-summary.csv /tmp/vnxl-perf/head-…-summary.csv
```

Run each head at least twice and alternate them (A B A B). A difference smaller than the run-to-run spread of the same head is noise. Simulators and emulators use the Mac's CPU and GPU, so other work on the Mac moves the numbers; measure on a quiet machine and keep the host line with the results. They are not phone numbers: confirm a large claim on a physical device.

How noisy it is, measured on an iOS simulator and an API 36 Android emulator (4 GB) on one Mac, 5 runs per case, same build twice:

- iOS simulator: UI and JS frame means moved 3% or less between two batches, and commit p95 moved 10% or less. Commit p50 can jump between two levels (16.6 ms, then 11.6 ms in `line-1k`), so compare commit p95 or several batches. Dropped-frame counts are small numbers and vary a lot from run to run.
- Android emulator: the first batch was stable, but later batches on the same build became 2 to 3 times slower within 25 minutes, and a guest reboot did not fix it. JS `requestAnimationFrame` also switches between 30 and 60 Hz. Cold-boot the emulator before each A B pair, and compare each batch only with the batch next to it.

### Before submitting a PR

Thanks for taking the time to help us make Victory Native XL even better! Before you go ahead and submit a PR, make sure that you have done the following:

- Run all checks using `yarn check:code`.
- Add a [changeset](#changesets) if your PR requires a version change for any of the packages in this repo.
- Everything else included in our [pull request checklist](.github/PULL_REQUEST_TEMPLATE.md).

### Changesets

We use [changesets](https://github.com/changesets/changesets) to create package versions and publish them.

If your work contributes changes that require a change in version to any of the packages, add a changeset by running:

```sh
$ yarn changeset
```

which will open an interactive CLI menu. Use this menu to select which packages need versioning, which semantic version changes are needed, and add appropriate messages accordingly.

After this, you'll see a new uncommitted file in `.changeset` that looks something like:

```
$ git status
# ....
Untracked files:
  (use "git add <file>..." to include in what will be committed)
	.changeset/flimsy-pandas-marry.md
```

Review this file, make any necessary adjustments, and commit the file to source. During the next package release, the changes (and changeset notes) will be automatically incorporated based on these changeset files.

### Releasing a new version to NPM

<details>
<summary>
<i>Only for project administrators</i>
</summary>

We use [changesets](https://github.com/changesets/changesets) to create package versions and publish them.

Our official release path is to use automation (via GitHub actions) to perform the actual publishing of our packages. The steps are:

1. Developers add changesets, ideally as part of their PR that have version impacts.
2. On merge of a PR with a changeset file, our automation opens a "Version Packages" PR.
3. On merging the "Version Packages" PR, the automation system publishes the packages.

This streamlines releasing too: ensuring PRs have changeset files added as necessary, and approving the "Version Packages" PR generated from GitHub actions to publish a release to all affected packages.

#### Manual Releases

For exceptional circumstances, here is a quick guide to manually publish from a local machine using changesets.

1. Add a changeset with `yarn changeset`. Generate the changeset file, review it, and commit it.
2. Make a version. Due to our changelog formatting package you will need to create a personal token and pass it to the environment.

   ```sh
   $ GITHUB_TOKEN=<INSERT TOKEN> yarn run version
   ```

   Review git changes, tweak, and commit.

3. Publish.

   First, build necessary files:

   ```sh
   $ yarn run build
   ```

   Then publish:

   ```sh
   # Test things out first
   $ yarn -r publish --dry-run

   # The real publish
   $ yarn changeset publish --otp=<insert otp code>
   ```

   Note that publishing multiple packages via `changeset` to npm with an OTP code can often fail with `429 Too Many Requests` rate limiting error. Take a 5+ minute coffee break, then come back and try again.

   Then issue the following to also push git tags:

   ```sh
   $ git push && git push --tags
   ```

</details>

## Contributor Covenant Code of Conduct

### Our Pledge

In the interest of fostering an open and welcoming environment, we as
contributors and maintainers pledge to making participation in our project and
our community a harassment-free experience for everyone, regardless of age, body
size, disability, ethnicity, gender identity and expression, level of experience,
nationality, personal appearance, race, religion, or sexual identity and
orientation.

### Our Standards

Examples of behavior that contributes to creating a positive environment
include:

- Using welcoming and inclusive language
- Being respectful of differing viewpoints and experiences
- Gracefully accepting constructive criticism
- Focusing on what is best for the community
- Showing empathy towards other community members

Examples of unacceptable behavior by participants include:

- The use of sexualized language or imagery and unwelcome sexual attention or
  advances
- Trolling, insulting/derogatory comments, and personal or political attacks
- Public or private harassment
- Publishing others' private information, such as a physical or electronic
  address, without explicit permission
- Other conduct which could reasonably be considered inappropriate in a
  professional setting

### Our Responsibilities

Project maintainers are responsible for clarifying the standards of acceptable
behavior and are expected to take appropriate and fair corrective action in
response to any instances of unacceptable behavior.

Project maintainers have the right and responsibility to remove, edit, or
reject comments, commits, code, wiki edits, issues, and other contributions
that are not aligned to this Code of Conduct, or to ban temporarily or
permanently any contributor for other behaviors that they deem inappropriate,
threatening, offensive, or harmful.

### Scope

This Code of Conduct applies both within project spaces and in public spaces
when an individual is representing the project or its community. Examples of
representing a project or community include using an official project e-mail
address, posting via an official social media account, or acting as an appointed
representative at an online or offline event. Representation of a project may be
further defined and clarified by project maintainers.

### Enforcement

Instances of abusive, harassing, or otherwise unacceptable behavior may be
reported by contacting the project team at coc@formidable.com. All
complaints will be reviewed and investigated and will result in a response that
is deemed necessary and appropriate to the circumstances. The project team is
obligated to maintain confidentiality with regard to the reporter of an incident.
Further details of specific enforcement policies may be posted separately.

Project maintainers who do not follow or enforce the Code of Conduct in good
faith may face temporary or permanent repercussions as determined by other
members of the project's leadership.

### Attribution

This Code of Conduct is adapted from the Contributor Covenant, version 2.0,
available [here](https://www.contributor-covenant.org/version/2/0]).

### Links

- [Contributor Covenant](http://contributor-covenant.org)
- [Code of Conduct](https://www.contributor-covenant.org/version/2/0/code_of_conduct)
- [Formidable Github](https://www.github.com/FormidableLabs)
