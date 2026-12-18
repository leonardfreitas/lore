# Rendering

## Rule

Split every page by who it is for:

- **A public page** arrives rendered: its content is fetched on the server or at build time, never from the browser.
- **A signed-in page** renders in the browser, which fetches through the contract as the person.

Treat every call from the app's server, or from its build, as anonymous. Never read the session there.

Keep every page static by default. Make one dynamic only when the response depends on who asked, and write one comment
line saying why.

An app no search engine reads, built for signed-in people, renders entirely in the browser.

## Rationale

A framework built for search engines is chosen for its public pages, so a public page that does not arrive rendered
defeats it: fetching its content from the browser leaves the HTML empty and shows the crawler a shell.

**The signed-in area runs in the browser because that is where the session is.** The API sets its cookies for its own
origin, and the browser sends them on its own; the server that renders the page never sees them. Rendering a signed-in
page on the server would mean proxying the API through this app, a second cookie model and a refresh on the server,
for pages no search engine reads. In the browser the signed-in area is the same as in an app that runs only there, with
the same contract, the same forms and the same tests.

Static by default because a page that turns dynamic gains a server to run on every visit, the crawler's included, and
it should state why.

## Applies to

Every page of every web app.

## Examples

```
✅  a public page fetching posts at build time
✅  an orders page under the signed-in area, fetching in the browser
❌  a public page rendering its content from a browser fetch
❌  a server component under the signed-in area asking the API for /users/me      the server has no session
```

## Enforcement

**Review only.** That no public page renders its content from a browser fetch, that nothing signed-in fetches on the
server, and that a dynamic page carries its reason.
