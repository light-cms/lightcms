---
title: "Image Handling"
description: "how are images handled in LightCMS"
serial: 5
date: 2026-09-01T16:44:00Z
draft: false
tags:
  - lightcms
  - cms
  - git
  - ssg
  - images
  - proxy
  - webp
---

## Image Handling in LightCMS

LightCMS provides a robust image handling system that allows you to serve optimized images.
Previously, images were served via cheverto compatible cdn's such as [imagebb](https://imagebb.com/)
[free image host](https://freeimage.host/).

## Current Image Hosting policy

LightCMS currently uses github to store images. images are stored in the `/static/images` directory.
images with file type `.jpg`, `.jpeg`, `.png`, are converted into `.webp` format and served. This will improve the performance of your website and the SEO.

Imagebb or other cdn's can be bad for SEO and performance.

`https://raw.githack.com/` cdn can be used to serve images from github.

`https://raw.githack.com/example/repo/main/static/images/random-image.webp`

Alternatively, rawgit can be used to serve images from github.

`https://rawgit.com/example/repo/main/static/images/random-image.webp`
