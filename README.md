# grafana-steps

Cucumber step definitions for Grafana, the open-source observability platform, for
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

Grafana draws its pages in the browser from its HTTP API: a dashboard's panels are regions named by their titles, a
query runs in Explore, and an alert rule's state is in its list. The steps work on them as a person sees them, by the
names a person reads, and wait on what the app itself shows, never for a fixed time. No step phrase names the app.

The steps, their features, the two test sites and CI come with the first release, `2.0.0`.
