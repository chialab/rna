---
"@chialab/vitest-provider-browserstack": patch
---

Fix the provider with Vitest 5. The tunnel stays open until Vitest is closed: Vitest 5 closes the provider of each instance as soon as its tests are done, so the first one closed the tunnel of all the others, which failed with "local testing through BrowserStack is not connected". The page opened by the provider can be resized: tests failed with "The browser has no open pages". With Vitest 5, set the host and the port of the server in `test.api`, since `test.browser.api` is ignored.
