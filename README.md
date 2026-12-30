<div align="center">
  <a href="https://asosage.com"><img src="docs/images/readme/logo.png" alt="ASO Sage logo" width="240" /></a>
  <h1>ASO Sage</h1>
  <p><strong>ASO Sage is an open-source App Store Optimization (ASO) tool and keyword rank tracker for the Apple App Store and Google Play.</strong></p>
  <p>See where your app ranks for every keyword each day, what each update moved and what to fix next.</p>
  <p>
    <a href="#quick-start"><img alt="Self-host with Docker" src="https://img.shields.io/badge/Self--host_with_Docker-57606a?style=for-the-badge" /></a>
  </p>
</div>

https://github.com/user-attachments/assets/1c420950-d5bf-4c5d-9c58-2d65a3e1e0a1

<div align="center">
  <p><a href="https://www.youtube.com/watch?v=YIE9vV9HULA">Watch it with sound on YouTube</a></p>
  <p>Self-host ASO Sage with Docker under AGPL-3.0, or build and run it from this source repository.</p>
  <p>
    <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-0969da.svg" /></a>
    <a href="https://github.com/Web3xCooper/ASOSage/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/Web3xCooper/ASOSage?color=0969da" /></a>
    <a href="https://github.com/Web3xCooper/ASOSage"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Web3xCooper/ASOSage?style=flat&color=0969da" /></a>
  </p>
  <p>
    <a href="https://docs.asosage.com">Docs</a> ·
    <a href="https://docs.asosage.com/mcp/introduction">MCP server</a> ·
    <a href="https://docs.asosage.com/api-reference/introduction">API</a> ·
    <a href="https://github.com/Web3xCooper/ASOSage/releases">Releases</a> ·
    <a href="https://docs.asosage.com/support">Support</a> ·
    <a href="mailto:{{EMAIL_repurhhb}}">Support email</a>
  </p>
</div>

## Upstream attribution

ASO Sage is based on AsoBeast (https://github.com/AsoBeast/asobeast), licensed under AGPL-3.0-only. Thanks to its maintainers and contributors. ASO Sage is an independent fork and is not affiliated with or endorsed by AsoBeast.

The internal package scope `@asobeast/*`, environment variables such as `ASOBEAST_*`, webhook headers and the default database name remain unchanged for compatibility. They are identifiers, not claims of upstream affiliation.

## What is ASO Sage?

**ASO Sage** is a self-hostable ASO tool for App Store and Google Play keyword research and daily rank tracking. It imports a listing, tracks its keyword rankings every day, watches competitors, reviews and listing changes, and turns that history into a prioritized list of ASO work. It is an open-source alternative to AppTweak and AppFollow for keyword research and rank tracking, built for indie developers, small studios and agencies with a portfolio measured in apps rather than hundreds.

A self-hosted ASO Sage reads public store data with requests from your own server. You need no ASO vendor account or API key, your keyword list stays in your own database, and there is no telemetry.

## See it work

### Every keyword, checked every day

ASO Sage checks each tracked keyword daily in every country you add, and [charts its position](https://docs.asosage.com/guides/read-rankings) over 7, 30 or 90 days.

<img src="docs/images/readme/positions.gif" alt="Keyword positions over 90 days in ASO Sage: four keywords climb on the US App Store, geography trivia from 83 to 6" width="100%" />

### What moved after each update

Each [change to your listing](https://docs.asosage.com/guides/listing-changes) shows how positions and visibility moved after 7, 14 and 28 days.

<img src="docs/images/readme/change-impact.gif" alt="Change impact of one listing update in ASO Sage: visibility goes from 17.1 to 18.3 after 7 days, 19.6 after 14 days and 22.1 after 28 days" width="100%" />

### Know what to fix next

The [Action Center](https://docs.asosage.com/guides/action-center) runs seventeen rules over your history and ranks what to fix next, each action with the numbers behind it.

<img src="docs/images/readme/action-center.gif" alt="The Action Center in ASO Sage puts one fix first: add flag quiz to your metadata, with four steps and an impact of 56" width="100%" />

### Try a fix before you ship it

[Draft the next title, subtitle and keyword field](https://docs.asosage.com/guides/metadata-workbench#draft-a-listing) and see which tracked keywords the draft would cover.

<img src="docs/images/readme/draft.gif" alt="Adding flag, country, guessing and location to a draft iOS keyword field raises coverage from 12 to 15 of 17 tracked keywords" width="100%" />

### Ask Claude, over MCP

[Connect Claude, Cursor or VS Code](https://docs.asosage.com/mcp/setup) and ask about your own rankings in plain words.

<img src="docs/images/readme/mcp.gif" alt="Asked which keywords are closest to the top 10 on the App Store, the assistant calls ASO Sage and answers world geography 15, geography game 16 and capitals quiz 18" width="100%" />

## Quick start

Run ASO Sage on any machine with about 2.5 GB of memory and 5 GB of disk. The quickest source build uses Docker Compose from this repository:

```bash
git clone https://github.com/Web3xCooper/ASOSage.git
cd ASOSage
printf 'POSTGRES_PASSWORD=%s\nAUTH_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
chmod 600 .env
docker compose up --build -d --wait
```

See the [Railway deployment guide](https://docs.asosage.com/install/railway) for a source build on Railway. No hosted trial or paid plan is required for the self-hosted edition.

Alternatively, run the upstream published images with [Docker](https://docs.docker.com/get-docker/) Compose:

```bash
curl -fsSLO https://raw.githubusercontent.com/Web3xCooper/ASOSage/main/docker-compose.pull.yml
printf 'POSTGRES_PASSWORD=%s\nAUTH_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
chmod 600 .env
docker compose -f docker-compose.pull.yml up -d --wait
```

Open http://localhost:3001, create the owner account (registration then closes) and import a store URL. ASO Sage picks keywords from the listing and runs their first rank checks right away.

> [!NOTE]
> Over plain HTTP, sign in at `http://localhost:3001` in Chrome or Firefox. For Safari, or to open ASO Sage from another machine, put it behind HTTPS. See [troubleshooting](https://docs.asosage.com/operations/troubleshooting#signing-in-returns-to-the-sign-in-form).

A default ASO Sage installation needs only `POSTGRES_PASSWORD` and `AUTH_SECRET`. The [configuration reference](https://docs.asosage.com/configuration/reference) lists every other option, and [run a published release](https://docs.asosage.com/install/published-images) covers image tags and pinning.

If ASO Sage works for you, a star on this repository helps other app developers find it.

### Connect an AI agent over MCP

Create a personal API token on the Integrations page, then add your instance to Claude Code:

```bash
claude mcp add --transport http asobeast https://your-host/api/backend/mcp --header "Authorization: Bearer asob_…"
```

Ask the agent which keywords dropped this week, which competitor entered the top 10 or which action the Action Center ranks first. [Set up the MCP server](https://docs.asosage.com/mcp/setup) covers Claude Desktop, Cursor, VS Code, Gemini CLI, Windsurf and the local stdio server, and [MCP recipes](https://docs.asosage.com/mcp/recipes) has prompts to start from.

## Features

### Track rankings

- **Daily keyword tracking.** Import any iPhone or Google Play app by its store URL once and [track its keywords](https://docs.asosage.com/guides/track-keywords) daily in as many countries as you need. For an App Store app, setup suggests markets from the other languages your listing ships.
- **[Rank checks](https://docs.asosage.com/concepts/positions)** read as deep as each store lists, up to 200: the App Store usually returns 140 to 200 results and Google Play about 30. One search per keyword covers your app and every competitor.
- **Portfolio.** Link the App Store and Google Play listings of one product into a [portfolio](https://docs.asosage.com/guides/portfolio) group, and send a weekly portfolio digest to an alert channel.

### Research keywords and competitors

- **Keyword inspector and discovery.** Research any keyword before you track it: the [keyword inspector](https://docs.asosage.com/guides/keyword-inspections) shows popularity, difficulty, the store's autocomplete and up to the top 50 apps in any country, and [keyword discovery](https://docs.asosage.com/guides/keyword-discovery) finds the searches your app already ranks for.
- **Published scoring.** ASO Sage scores every keyword for popularity, difficulty and opportunity, and each score shows its source, calculation version, capture date and confidence. Popularity estimates a keyword's search demand, and difficulty estimates how hard its current top results are to displace. The [scoring method](https://docs.asosage.com/concepts/scoring) is published and versioned.
- **[Competitor](https://docs.asosage.com/guides/competitors) suggestions** come from live search results and the store's similar apps, with the keyword gaps where each one outranks you, and you can follow [top charts](https://docs.asosage.com/guides/top-charts) by country and category.

### Improve the listing

- The **[Action Center](https://docs.asosage.com/guides/action-center)** runs seventeen deterministic rules over your history and ranks what to do next, each action with the numbers behind it. AI can summarize an action but never adds or reorders one. The [audit](https://docs.asosage.com/guides/aso-audit) scores the listing itself.
- The **[metadata workbench](https://docs.asosage.com/guides/metadata-workbench)** lints each indexed field against its store limit and holds one private iOS keyword field per localization.
- **Change impact.** Every metadata change, yours or a competitor's, lands in the [changes feed](https://docs.asosage.com/guides/listing-changes). Your own changes show what they did to positions and visibility after 7, 14 and 28 days.

### Watch and connect

- **[Reviews](https://docs.asosage.com/guides/reviews)** sync with their ratings, and repeated phrases in reviews become keyword ideas. You can draft a reply with AI and, with the store console connected, post it once you approve it.
- **Store funnel.** Connect an App Store Connect key or a Google Play service account to read the [store's own reports](https://docs.asosage.com/guides/store-funnel): impressions, page views, Get taps and conversion on the App Store, and installs per search term on Google Play. A self-hosted instance needs `STORE_CONNECT_ENCRYPTION_KEY` set first.
- **[Alerts](https://docs.asosage.com/guides/alerts)** for rank drops, first rankings, metadata changes, chart moves, rating drops and review spikes go out by email, webhook, Slack, Discord, Microsoft Teams, Telegram or Google Chat.
- The **[MCP server](https://docs.asosage.com/mcp/introduction)** gives Claude, Cursor, VS Code and other clients more than 40 read tools and 8 opt-in write tools, and the [HTTP API](https://docs.asosage.com/api-reference/introduction) is documented with OpenAPI.

The 2.x and 1.x release notes are upstream history. ASO Sage open-source releases start at 0.0.1; every release is listed in the [repository releases](https://github.com/Web3xCooper/ASOSage/releases), and [upgrade and roll back](https://docs.asosage.com/install/upgrade) covers upgrades.

## How ASO Sage compares

|                            | ASO Sage (self-hosted)            | Subscription ASO platforms         |
| -------------------------- | --------------------------------- | ---------------------------------- |
| Where store requests run   | Your machine                      | Their infrastructure               |
| Who sees your keyword list | You                               | The vendor                         |
| Cost model                 | Your hosting bill                 | Per seat, per app or per keyword   |
| Keyword history            | Yours, retained on your terms     | Usually ends with the subscription |
| Score methodology          | Published, versioned, inspectable | Usually proprietary                |
| Extending it               | Fork it, it is AGPL-3.0           | File a feature request             |

## Frequently asked questions

### Is ASO Sage free and open source?

ASO Sage is free and open source under AGPL-3.0-only. If you offer a modified version as a network service, the AGPL asks you to share that modified source with its users. The interface provides a source-code link for the running version. Support is available at support@asosage.com.

### What is App Store Optimization (ASO)?

App Store Optimization (ASO) is the practice of improving how an app listing ranks and converts in App Store and Google Play search and charts.

### How do I track App Store and Google Play keyword rankings?

Import the app's store URL into ASO Sage. It picks keywords from the listing, runs their first rank checks right away, then checks every tracked keyword once a day in each country you add. See [track keywords](https://docs.asosage.com/guides/track-keywords).

### Is ASO Sage an alternative to AppTweak or AppFollow?

For keyword research and daily rank tracking, yes. ASO Sage tracks App Store and Google Play rankings per country, scores keywords with a published method and imports keyword lists exported from AppFollow, Astro and Sonar. ASO Sage does not replace a large commercial ASO suite: it has no download or revenue estimates, and it checks the stores at a modest rate.

### Does ASO Sage need an App Store Connect or Google Play Console account?

No. ASO Sage reads public store data, so you can track any iPhone or Google Play app, including your competitors. Connecting a console is optional. It adds impressions, page views and conversion on the App Store, and store listing visitors, conversion and installs per search term on Google Play. The key is sealed at rest. See [the store funnel](https://docs.asosage.com/guides/store-funnel).

### How often does ASO Sage check keyword rankings?

ASO Sage checks every tracked keyword once a day, by default at 03:00 UTC, on a schedule you can change. A position of `null` means the app was checked and not found within the depth checked, up to 200. See [positions](https://docs.asosage.com/concepts/positions).

### Which app stores does ASO Sage support?

ASO Sage supports the Apple App Store and Google Play. Apple indexes the title, the subtitle and a private 100-character keyword field. Google Play indexes the title, an 80-character short description and the long description. See [stores](https://docs.asosage.com/concepts/stores).

### Can I track keywords in more than one country?

Yes. An app is imported once and each tracked keyword carries its own country, so one listing can track many markets. Each market adds daily store requests, and setup shows what a suggested market costs before you add it. See [countries and markets](https://docs.asosage.com/concepts/countries).

### Can I connect ASO Sage to Claude or another AI agent?

Yes. Every ASO Sage instance serves a Model Context Protocol (MCP) endpoint. Each connection needs a personal API token and only reads by default. The tools that change data are listed only to a token you give the write scope. See [MCP tools](https://docs.asosage.com/mcp/tools).

### Can I import keywords from another ASO tool?

Yes. The keyword import reads CSV exports from Astro, AppFollow and Sonar by their column headers, or any file with a keyword column. Positions and scores in the file are not imported, because ASO Sage measures them itself, so rank history starts on the day you import. See [files from other tools](https://docs.asosage.com/guides/track-keywords#files-from-other-tools).

### Does ASO Sage send my data anywhere?

By default, a self-hosted ASO Sage sends only store requests from your server: public searches, autocomplete, charts, reviews, listing pages and their images, from your own address or through a proxy you configure. Accurate Google Play ranks abroad need proxies in those countries; ASO Sage supports your own Webshare proxy account without a referral requirement. Everything else is off until you set it up: alerts, email, OpenAI assistance, Apple Ads popularity, the store status check, web error reporting and a connected App Store Connect or Google Play Console account. There is no telemetry. See [what leaves your deployment](https://docs.asosage.com/legal/data-collection).

## Limitations

- ASO Sage scores are store-specific estimates built from public evidence. They are not comparable across stores and do not replace first-party download data.
- ASO Sage reads public store endpoints, and a store can change one without notice. When a parser breaks, its job fails and is retried with backoff. Request handling is not affected.
- Store rate limits, not hardware, cap how many keyword markets one instance can track. See [capacity and limits](https://docs.asosage.com/operations/capacity).
- On a self-hosted instance, backups, TLS, monitoring and upgrades are yours to run.

## Documentation

[Quickstart](https://docs.asosage.com/quickstart) · [Self-host with Docker Compose](https://docs.asosage.com/install/docker-compose) · [How ASO Sage works](https://docs.asosage.com/concepts/architecture) · [Feature guides](https://docs.asosage.com/guides/track-keywords) · [Backups, restore and upgrades](https://docs.asosage.com/operations/backups) · [API reference](https://docs.asosage.com/api-reference/introduction) · [MCP tools](https://docs.asosage.com/mcp/tools) · [Support](https://docs.asosage.com/support) · [Discord](https://asosage.com/discord)

For language models, the whole site is available as [llms.txt](https://docs.asosage.com/llms.txt) and [llms-full.txt](https://docs.asosage.com/llms-full.txt).

## Contributing

Pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first for the commit conventions, the compatibility promise and how to run the tests. Report bugs in [GitHub issues](https://github.com/Web3xCooper/ASOSage/issues), bring questions and ideas to [GitHub Discussions](https://github.com/Web3xCooper/ASOSage/discussions), and send security reports through [SECURITY.md](SECURITY.md), never a public issue.

ASO Sage is a TypeScript monorepo: NestJS, Prisma, PostgreSQL, BullMQ and Redis on the API side, Next.js and Tailwind on the web side. [Local development](https://docs.asosage.com/install/local-development) and [how ASO Sage works](https://docs.asosage.com/concepts/architecture) explain the setup and the architecture.

<a href="https://github.com/Web3xCooper/ASOSage/graphs/contributors"><img src="https://contrib.rocks/image?repo=Web3xCooper/ASOSage" alt="Contributors to ASO Sage" /></a>

## License

ASO Sage is licensed under [AGPL-3.0-only](LICENSE). The license grants no trademark rights. [TRADEMARKS.md](TRADEMARKS.md) explains how the ASO Sage name and logo may be used. AppTweak, AppFollow, Astro and Sonar are trademarks of their owners and are named only to describe compatibility and alternatives.
