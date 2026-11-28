// A feature file, a scenario (file:line), a folder or a rerun file named on
// the command line of cucumber-js runs alone: `npx cucumber-js
// tests/features/app.feature`. cucumber-js 12 adds the paths of the
// command line to the `paths` of this file instead of using them alone, so
// `paths` is left empty when the command line names any, as in webship-js.
const OPTIONS_WITH_A_VALUE = new Set([
  '-c', '--config', '-f', '--format', '--format-options', '--i18n-keywords',
  '-i', '--import', '-l', '--loader', '--language', '--name', '--order',
  '-p', '--profile', '--parallel', '--plugin', '--plugin-options',
  '-r', '--require', '--require-module', '--retry', '--retry-tag-filter',
  '--shard', '-t', '--tags', '--world-parameters',
]);

function commandLinePaths() {
  // Only when cucumber-js itself runs, not when another script reads this file.
  if (!/cucumber(-js|\.js)?$/.test(String(process.argv[1] || ''))) return [];
  const args = process.argv.slice(2);
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('-')) {
      if (OPTIONS_WITH_A_VALUE.has(args[i])) i += 1;
    } else {
      paths.push(args[i]);
    }
  }
  return paths;
}

// The two sites of this repository's own suite (SITE=13.3 by default, or SITE=12.4), each Grafana's official image,
// made from nothing by .github/scripts/build-site.sh: its admin's password set through stdin, the TestData data source
// and this pack's own fixtures made through its HTTP API:
//   13.3   Grafana 13.3.2, the latest, at http://127.0.0.1:8570;
//   12.4   Grafana 12.4.16, the last of 12.x, at http://127.0.0.1:8571.
// LAUNCH_URL points the suite at another Grafana (the one the Webship Workspace's plugin builds).
const site = process.env.SITE === '12.4' ? '12.4' : '13.3';
const launchUrl = process.env.LAUNCH_URL || (site === '12.4' ? 'http://127.0.0.1:8571' : 'http://127.0.0.1:8570');

// The answers the browser logs as console errors ("Failed to load resource: … @ <address>") for requests the app makes
// and expects to fail, by their address; any other error fails the scenario:
const IGNORED = [
  // 13.3 asks its user storage for what it keeps for a user (the page history, the alert rules' view, a notice it
  // showed) before there is any: 404.
  'apis/userstorage\\.grafana\\.app/v0alpha1/namespaces/[^/]+/user-storage/',
  // 13.3's dashboards' search asks for the folders' and dashboards' quota usage, which a server without quotas does
  // not serve: 501.
  'apis/quotas\\.grafana\\.app/v0alpha1/namespaces/[^/]+/usage\\?',
  // A data source's page asks the plugin catalogue (grafana.com, through the app) about its plugin's version, which
  // it does not list for a plugin built into the app: 404.
  'api/gnet/plugins/[^/]+/versions/',
  // A refused sign-in: the login answers 401 ("401 (Unauthorized)", or "401 ()" over HTTP/2, which has no status text).
  'status of 401 \\([^)]*\\) @ [^ ]+/login$',
];

module.exports = {
  default: {
    // The step timeout is webship-js's (45 s, set when it loads): WEBSHIP_STEP_TIMEOUT=<milliseconds> changes it; a `timeout` key here is ignored.
    requireModule: ['tsx/cjs'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions (auto HTML report on exit; disable: WEBSHIP_REPORT_DISABLE=1).
      'tests/step-definitions/**/*.js',                                  // The step definitions of this pack.
    ],
    // FEATURES=tests/features/a.feature,tests/features/b.feature runs a subset too.
    paths: process.env.FEATURES ? process.env.FEATURES.split(',') : (commandLinePaths().length ? [] : [`tests/features/${site}/**/*.feature`]),
    // CUCUMBER_TAGS=@critical runs a lane. The default leaves out work in progress and the assertions that must fail
    // (tests/check-must-fail.js runs them). Grafana is drawn by JavaScript: there is no lane without it, but the API's
    // scenarios need no browser.
    tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
    format: [
      '@cucumber/pretty-formatter',
      // REPORT_NAME=must-fail keeps the report of another run (tests/check-must-fail.js) apart.
      `json:tests/reports/${process.env.REPORT_NAME || 'cucumber_report'}.json`,
    ],
    formatOptions: {
      // Colours follow the terminal (GitHub Actions counts as one); FORCE_COLOR=1
      // or FORCE_COLOR=0 sets them. cucumber-js 12 deprecated `colorsEnabled`.
      theme: {
        'feature keyword': ['bold', 'blue'],
        'feature name': ['blue', 'underline'],
        'feature description': ['blueBright'],
        'scenario keyword': ['bold', 'magenta'],
        'scenario name': ['magenta', 'underline'],
        'step keyword': ['bold', 'green'],
        'step text': ['greenBright', 'italic'],
      },
    },
    worldParameters: {
      launchUrl,
      // The account the scenarios name ("admin"), from the environment: the admin whose password
      // .github/scripts/build-site.sh sets with the same variable.
      users: {
        admin: { username: process.env.GRAFANA_ADMIN_USER || 'admin', password: process.env.GRAFANA_ADMIN_PASSWORD },
      },
      // Video of the browser: 'off', 'on', 'on-failure' or 'tag' (scenarios tagged @video; @no-video opts out).
      video: { mode: process.env.WEBSHIP_VIDEO || 'off', dir: './videos', size: { width: 1280, height: 720 }, filenamePattern: '{datetime}.{feature_file}.{scenario}.{status}.{ext}' },
      // JavaScript errors the page raises: 'warn' reports them, 'fail' fails the scenario, 'off' ignores them;
      // @js-fail, @js-warn and @js-off per scenario. This pack's own suite fails on any browser error but the answers
      // the browser logs as errors for requests the app makes and expects to fail (IGNORED, above).
      javascript: {
        mode: process.env.WEBSHIP_JS_ERROR_MODE || 'fail',
        levels: ['error'],
        ignore: IGNORED.join('|'),
        beforeScenario: false,
        afterScenario: true,
      },
      // The waits webship-js adds around each page, scenario and step (milliseconds). The steps of
      // this pack wait on the app itself (a panel's region and its content, a dialog shown and gone, an alert rule's state).
      minWaitTime: {
        page: 0,
        before_scenario: 0,
        after_scenario: 0,
        before_step: 0,
        after_step: 0,
      },
      selectors: {
        css: {},
        xpath: {},
        filesPath: './tests/selectors/',
        files: [],
        offset: 60,
        breakpoints: {
          xs:   { width: 375,  height: 667  },
          sm:   { width: 576,  height: 800  },
          md:   { width: 768,  height: 1024 },
          lg:   { width: 992,  height: 768  },
          xl:   { width: 1200, height: 900, default: true },
          xxl:  { width: 1400, height: 900  },
          xxxl: { width: 1920, height: 1080 },
        },
      },
      screenshot: {
        dir: './screenshots',
        purge: false,
        onFailed: true,
        onEveryStep: false,
        alwaysFullscreen: false,
        failedPrefix: 'failed_',
        filenamePattern: '{datetime}.{feature_file}.feature_{step_line}.{ext}',
        filenamePatternFailed: '{failed_prefix}{datetime}.{feature_file}.feature_{step_line}.{ext}',
        infoTypes: '',
      },
    },
  },
};
