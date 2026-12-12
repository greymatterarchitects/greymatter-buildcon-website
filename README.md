# Greymatter Buildcon LLP website

Static site for https://www.greymatterarchitects.com/. No build step. Vercel publishes every push to `main`.

Run it locally from any static server (the scripts are modules, so opening the file directly will not work):

```powershell
python -m http.server 4173
```

## Where things are

- `index.html`: all text, projects, team, SEO tags and structured data. Each project is one `<li>` in the `#index` list; add or edit a project there.
- `site.css`: styles, with the day and night colours at the top.
- `js/site.js`: scrolling, project panel, services drum, journey dial, enquiry form.
- `js/scene.js`: the WebGL spiral and the crystal. `js/gem.js` is the crystal traced from the logo. `js/art.js` draws the project cards.
- `vendor/three.module.min.js`: three.js r170.
- `choosing-an-architect-in-hyderabad.html`: the guide page, which still uses `styles.css`.

Keep the `google-site-verification` tag in the `<head>`.

The enquiry form prepares an email to greymatterarchitects@gmail.com in the visitor's own mail app. Nothing is sent to or stored on a server.

The previous design is saved under the git tag `site-before-crystal-redesign`.
