---
title: "How static sites help build a greener web"
description: "Why static websites use less server energy per visit, plus tools to measure page weight and hosting emissions."
date: null
draft: false
keywords:
  - sustainability
  - static sites
  - green web
  - carbon emissions
  - static site generator
tags:
  - sustainability
  - static-sites
  - green-web
  - co2
  - ssg
---

Dynamic pages often run CPU and database queries on every visit. Static sites build once and serve cached HTML from a CDN, which reduces the server work required for each page view.

## Why static sites use less energy

- HTML files build once and copy out to CDN edge nodes, so serving a visit avoids rendering the page again.
- There is no application server or database waiting on every reader request.
- Markdown compiled to plain HTML keeps CSS and JavaScript bundles smaller.
- Static files can live in object storage or edge caches instead of virtual machines running around the clock.

## Tools for measuring impact

- [Website Carbon](https://www.websitecarbon.com/): estimates grams of CO2 per page view.
- [GreenFrame](https://www.greenframe.com/): estimates energy use for a page or flow.
- [WebPageTest](https://www.webpagetest.org/): runs performance diagnostics alongside carbon estimates.
- [Green Web Checker](https://www.thegreenwebfoundation.org/green-web-checker/): checks whether a host runs on renewable energy.

Tracking Core Web Vitals and total transfer size is a practical proxy, because smaller pages usually take less work to transfer and render.

## Practical steps

1. Serve static files through a CDN.
2. Ship less JavaScript and hydrate only the interactive parts that need it.
3. Convert and resize images into formats like WebP.
4. Set cache headers and enable HTTP compression.

## How LightCMS fits in

[LightCMS](https://www.lightcms.me/) commits Markdown and WebP images straight to your repository. Your static site generator builds HTML, and your host serves those files from a CDN. LightCMS only runs while someone is editing, so readers never hit it at runtime.

### Static hosting options

Common options include GitHub Pages, Cloudflare Pages, Vercel, Netlify, Render, surge.sh, and S3 compatible object storage.
