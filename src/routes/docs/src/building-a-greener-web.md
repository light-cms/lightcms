---
title: "How Static Sites can help in building a greener Web"
description: "Explore how static websites can reduce server side work and support a more sustainable web, plus the trade offs to consider when choosing a site architecture."
date: null
draft: false
tags:
  - sustainability
  - static-sites
  - green-web
  - co2
  - ssg
---

## How Static Sites Contribute to a Greener Web

Web pages require energy on every visit. Dynamic pages frequently consume CPU and database resources for each request. In contrast, static sites are created once and delivered from CDN caches. This approach significantly lowers energy consumption per visit.

Why Static Sites Lessen Carbon Emissions

- Built once, served multiple times: HTML is generated during the build process and sent to CDN edge nodes. Serving a cached file requires much less energy than rendering a page for each request.
- Backend not always active: Users do not activate a backend with every visit.
- Reduced file sizes: Converting Markdown to HTML usually results in smaller pages and minimized JavaScript and CSS bundles.
- CDN compatibility: CDNs minimize origin requests and decrease latency.

A well-optimized static page can produce significantly lower CO2 emissions per visit compared to a resource-heavy dynamic page.

Assessing the Impact

Helpful tools include:

- [Website Carbon](https://www.websitecarbon.com/) — estimates the grams of CO2 produced per page view.
- [GreenFrame](https://www.greenframe.com/) — calculates energy consumption.
- [WebPageTest](https://www.webpagetest.org/) — offers performance diagnostics with carbon emission estimates.
- [Green Web Checker](https://www.thegreenwebfoundation.org/green-web-checker/) — evaluates if a host utilizes renewable energy sources.

Monitor Core Web Vitals and data transfer sizes, as these metrics are linked to energy consumption.

Actionable Steps for a Sustainable Site

1. Deliver static content via a CDN.
2. Reduce JavaScript and include only essential interactive elements (island architecture).
3. Optimize images and serve responsive versions in modern formats like WebP.
4. Configure cache headers and enable compression.

How [LightCMS](https://www.lightcms.com/) Contributes

[LightCMS](https://www.lightcms.com/) commits your Markdown into your repository. Your static site generator produces HTML, and your hosting provider distributes the files through a CDN. [LightCMS](https://www.lightcms.com/) is active only during content editing, so it doesn't affect readers’ runtime energy usage.

Hosting Alternatives

Static hosting options include GitHub Pages, Cloudflare Pages, Vercel, Netlify, Render, and S3 along with a CDN. These alternatives typically have lower costs and a reduced environmental footprint compared to traditional always-on
