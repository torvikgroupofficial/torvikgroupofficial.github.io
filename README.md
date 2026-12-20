# Torvik Group — GitHub website

The public website that lists every open project from Torvik Group.
**Everything Your Business Desires.**

## How it works

- Plain HTML, CSS and JavaScript. No build step.
- The project list is loaded live from the GitHub API, so every new public repository appears on the site by itself (cached for one hour in the visitor's browser).
- Hosted free on GitHub Pages.

## Make a project look good on the site

| On the repository | Shows on the site as |
|---|---|
| **About → Description** | The card text |
| **About → Website** | A "Live demo" link |
| **About → Topics** | Small tags (add the topic `featured` to pin a project to the top) |
| Primary language | Language filter and colour dot |

Archived and private repositories are not shown.

## Change the GitHub account

Edit `GITHUB_USER` at the top of `site.js`.

## Files

```
index.html          main page
404.html            not-found page
site.css            styles (Torvik navy + gold)
site.js             menu, animations, GitHub project list
*.png / *.jpg       logo, favicon, social banner
```

© Torvik Group, Karachi.
