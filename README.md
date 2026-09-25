# DOJI AI Dashboard

Build "DOJI" — a clean, modern, minimal AI Intelligence Platform dashboard (web app).



VISUAL DESIGN SYSTEM (strict — follow exactly, do not deviate):

- Primary Background: Pure White #FFFFFF

- Main Surface: Soft White #F8FBFF

- Primary Blue: #0066FF

- Electric Blue: #1683FF

- Deep Navy Text: #0B2454

- Secondary Text: #49688F

- Light Blue Surface: #EEF6FF

- Border: #DCEBFA

- Soft Blue Glow: rgba(0, 102, 255, 0.10)



Style rules:

- Background predominantly white. Blue used only for accents, icons, buttons, highlights, and key UI elements.

- Cards: white / light-blue glassmorphism style, very soft shadows, subtle blue glow, extremely light and clean borders.

- Premium, minimal, spacious, professional feel — like an AI intelligence / fintech platform, NOT a gaming or colorful social app.

- No purple, pink, orange, green, or dark-black themes. No heavy or overly colorful gradients.

- 3D illustrations/icons should stay within the white + blue + electric-blue palette.

- Consistent color language across the whole dashboard.

- Design feel: Clean, Premium, Cinematic, Modern, Minimal, Intelligent, Professional.



LEFT SIDEBAR NAVIGATION (only these items, nothing extra):

- Logo "DOJI" with tagline "AI Intelligence App" and a small blue diamond/star icon

- Home

- Daily Brief

- Market Intelligence

- Deep Research

- Brain

- A small promo card near the bottom: "Better Information. Smarter Decisions." over a soft blue mountain illustration

- User account chip at the very bottom: avatar, name "Piyush", "Free Plan" label, chevron



TOP BAR:

- A large search bar "Ask anything..." with search icon and a "Ctrl+K" hint on the right side of the bar

- Notification bell icon

- User avatar + name + dropdown chevron on the far right



MAIN DASHBOARD (Home) — build exactly this layout:

1. Hero banner (light blue surface, rounded corners): small label "DOJI — AI INTELLIGENCE APP", large heading "Good Morning, Piyush" (with "Piyush" in primary blue), subtext "Your AI-powered hub for real-time news, market insights, deep research and long-term knowledge." On the right side, a 3D-style glowing blue globe illustration with a floating badge card that says "Better Information. Smarter Decisions."



2. Below the hero, exactly 4 feature cards in a row (white cards, light blue tag badge at top-left of each, soft shadow, hover-lift effect), each with a 3D-style icon illustration, title, short description, small tag list at the bottom, and a circular arrow button:

   - Card 1: tag "Live Updates", 3D icon of newspaper+globe, title "Daily Brief", description "Get verified and important news from around the world. Real, reliable and up to date.", tags "Global · India · AI · Tech"

   - Card 2: tag "Market Focus", 3D icon of bar chart + "IPO" block, title "Market Intelligence", description "Track IPOs and get market insights with real-time data and verified information.", tags "Upcoming · Open · Closed"

   - Card 3: tag "Web + Internal", 3D icon of magnifying glass over globe/documents, title "Deep Research", description "Go deeper with AI-powered research. Explore internal data and the web for detailed insights.", tags "Web · Internal · Insights"

   - Card 4: tag "Long-Term Memory", 3D icon of a glowing brain, title "Brain", description "Your knowledge store. Save important information, strategies and preferences.", tags "Info · Strategies · Preferences"



3. Bottom banner (light blue rounded panel): small blue diamond icon, heading "Smarter Information. Better Decisions.", subtext "DOJI helps you understand the world, find opportunities and build a better future.", with a soft blue mountain illustration on the right.



Make it fully responsive, with the sidebar collapsing on mobile. Build this Home dashboard as the main page. For now, make Daily Brief, Market Intelligence, Deep Research, and Brain simple placeholder pages reachable from the sidebar (we will build their full functionality in later steps: news verification pipeline, IPO database with Upcoming/Open/Closed states, Deep Research with a Website Mode toggle for web search, and a Brain long-term memory store with save/update/delete). Do not add any extra features, sections, or UI elements beyond what's described above.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/1e928ba0-3a91-472f-99eb-aa3920d62417).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
