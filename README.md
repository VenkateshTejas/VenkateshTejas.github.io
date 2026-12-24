# Tejas Venkatesh - Portfolio

A modern, responsive portfolio website showcasing my journey as a Product Enthusiast and Technology Innovator.

## 🚀 Overview

Personal portfolio featuring my professional experience, education, projects, and leadership achievements. Built with vanilla HTML, CSS, and JavaScript for optimal performance and smooth animations.

## ✨ Features

- **Console-game front end** - A 3D title screen with the four face-button shapes floating around a player card, then one "game mode" per section
- **Liquid Glass** - Bars, controls and panes are translucent glass over a WebGL wallpaper that takes the color of the section (or case study) you are in. Rims catch the pointer's light, the current tab is a springy pill, and in Chromium on desktop the glass really bends what is behind it; every other browser gets the frosted version
- **Section moments** - Huge backlit athletes stand behind the section titles and play the shot head-on: a batsman pulls a short ball, a striker bicycle-kicks the football, a sniper fires the round in bullet time, a badminton player jump-smashes the shuttle, a pickleball player serves underhand; the object comes at you and drops into its frame (X and O drop in for Let's Play)
- **Inspectable 3D items** - Drag to spin each item; tap to replay its moment
- **Product / Program / Project reel** - The role word rolls through all three (static under reduced motion)
- **In-page resume viewer** - Renders the PDF with PDF.js so it opens in every browser, including phones without a PDF viewer
- **Shoulder-button tab bar** - L1 / R1 jump between sections; on phones the menu is a pause screen
- **Accessible by default** - Keyboard focus, skip link, support for reduced motion, reduced transparency and increased contrast, and full content without JavaScript or WebGL

## 🛠️ Tech Stack

- HTML5, CSS3 (custom properties, grid, variable fonts)
- JavaScript (ES modules)
- Three.js r169 (one WebGL canvas, scissored views, shader-drawn ball patterns)
- GSAP 3 + ScrollTrigger for motion, Lenis for smooth scrolling
- PDF.js (loaded on demand for the resume viewer)
- Fonts: Anybody for display, the system face for everything else (San Francisco on Apple devices, Inter elsewhere) · Icons: Solar & Simple Icons via Iconify

## 📂 Structure

```
portfolio/
├── index.html          # Markup and content
├── glass.css           # The glass material, wallpaper palettes and accessibility fallbacks (shared with the case studies)
├── glass.js            # Wallpaper shader, rim light, refraction, sliding pill (shared with the case studies)
├── index.css           # Design tokens, layout and components
├── script.js           # Navigation, collapsibles, reveals, resume viewer, tic-tac-toe
├── gl.js               # Three.js scenes (glass hero shapes + section items)
├── casestudy/          # Nine case study pages (robotaxi-peaks/, doordash-tipping/, home-batteries/, …) sharing assets/
│                       #   (shared assets/ + one folder per study; /casestudy/ redirects to /#case-studies)
├── favicon.svg
└── pictures/           # Player card photo, logos and resume
```

## 🎯 Key Sections

- **About** - Title screen and player bio
- **Education** - Save files with real progress bars (Training · Cricket)
- **Experience** - Career-mode timeline: LG Energy Solution Vertech, Dell, TCS, Accenture (Career mode · Football)
- **Projects** - Mission log with expandable details (Missions · Tactical shooter)
- **Case Studies** - Nine product strategy case studies, each with its own interactive page under `/casestudy/` (Challenges · Badminton)
- **Leadership** - Rotaract rank progression (Ranked · Pickleball)
- **Let's Play** - Tic-tac-toe against me (Versus)

## 🔗 Connect

- [LinkedIn](https://www.linkedin.com/in/tejas-venkateshli/)
- [GitHub](https://github.com/VenkateshTejas)
- Email: venkatesh.te@northeastern.edu

## 📄 License

© 2026 Tejas Venkatesh. All Rights Reserved.
