# Praxis — Interactive Workplace Simulations for Confluence, Rovo & Jira

> **Turn static Confluence SOPs into playable workplace simulations—measuring verified employee Understanding Scores, tracking document updates, and coaching teams via Rovo.**

[![Built on Atlassian Forge](https://shields.io)](https://atlassian.com)
[![Confluence](https://shields.io)](https://atlassian.com)
[![Rovo Agent](https://shields.io)](https://atlassian.com)
[![Jira](https://shields.io)](https://atlassian.com)

---

## One-Click Installation (Confluence & Jira Cloud)
Install **Praxis** directly onto your Atlassian Cloud test site (no external API keys or servers required):

👉 **[Install Praxis on Atlassian Cloud](https://developer.atlassian.com/console/install/f4710519-a245-4cac-9807-2a4b72740f48?signature=AYABeBY2mT4SgYqZNRyVb3eX%2Bv0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4FSnYWKJ%2Bok4CTmsu4O5zgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLtw43YgOdsNmHSfwQIBEIA7dHlCMXN5gqTzAXyNlSSagqAT2zkM7k3Ej04XVG6fB4eeUk8aANAdNwpagVGOPSBTmo52q9jiV8ZOfjIAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHmoSh2rxq8QF2SOXlP6%2B8wAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMJ%2F%2FjUIdqH65%2Fo2sIAgEQgDvXMT%2BkXtvL38I5z91t4TTMEPdXD6iJ%2BI8p%2BNzZCfbAPRypUW7gKzPiL5TKBms90%2FFzefudNKJr93%2FekgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAb7sRACjzTM7%2Ba1%2B8g2zjjoAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxRY6I8YF0jUIw%2F4uECARCAO6PoqmkllPVlHz%2FeIXqCzmSQpgbi6o6K%2FiCP6VfEHV9TctEcoXPjNyPOu3e8a6ypENX%2Bs73o0Hcrp5LjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAPbp6PO1zFElyva6Om5yDIn%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKS9ITgmlrE0aIMzdp28Dek5LD0HEJUooy8kTbrhnQHOI1MT5KAltp2XeSdDzKhkTaUoTZ18W6nnUBMKiK%2BSoQBFBk%3D&product=confluence&product=jira)**

---

## Why Praxis?
As **Gen-Z** and **Gen-Alpha** workers enter the workplace, static walls of corporate text fail to engage staff. Traditional onboarding and SOP training feel like a continuation of dry schoolwork—causing employees to skim documentation and make preventable operational mistakes during real customer escalations or production incidents.

**Praxis** transforms existing Confluence playbooks into interactive, game-like simulations with **zero manual quiz authoring**—measuring true **Understanding Scores** rather than passive page views.

---

## Key Features
* **Zero-Friction Confluence Entry Points:**
  * Automatic **Practice with Praxis** byline item on every Confluence page (`confluence:contentBylineItem`), top-right menu action (`confluence:contentAction`), and inline `/praxis` macro.
* **Intelligent Readiness Classifier & Empty-Page Failsafe:**
  * Parses live Confluence Atlassian Document Format (ADF) into **`EMPTY`**, **`OUTLINE_ONLY`**, or **`READY`** states.
  * Blank pages offer a **1-click Sample SOP Demo** (*Customer Refund & Escalation SOP*) so evaluators and new users can experience a full simulation immediately.
* **Dynamic Multi-Level Quest Generation:**
  * Automatically scales across a page's headings, rules, and numbered steps to generate multi-level quests inside a spacious modal (`@forge/bridge` `Modal`, `size: 'large'`) featuring four interactive mechanics:
    1. **Briefing (`EXPLANATION`):** Distills critical rules anchored to the source section.
    2. **Rule Checks (`POPUP_QUIZ`):** Tests specific thresholds, eligibility rules, and exceptions.
    3. **Procedure Ordering (`DRAG_DROP`):** Interactive drag-and-drop sequence ordering for multi-step procedures.
    4. **Workplace Judgment (`SCENARIO_DECISION`):** Realistic ticket/incident edge cases with consequence-driven feedback and remediation.
* **Deterministic Understanding Score & Version Tracking:**
  * Computes a weighted **0–100% Understanding Score** and per-competency breakdown stored in **Forge Storage (`@forge/kvs`)**.
  * Tracks Confluence page `version.number` and flags when an SOP is edited so staff know when re-certification is required.
* **Rovo Learning Coach (`rovo:agent` & `action`):**
  * Ask **Praxis Learning Coach** inside Rovo Chat to check team Understanding Scores, spot refresher gaps, or pre-generate quests from any Confluence page.
* **Cross-Product Jira Readiness Panel (`jira:issuePanel`):**
  * Surfaces verified Confluence SOP mastery directly inside Jira issues.

---

## Architecture & Project Structure
Praxis runs **100% natively on Atlassian Forge** (`nodejs24.x`) with zero external data egress:

```text
├── manifest.yml                        # Forge modules (Confluence, Rovo Agent/Actions, Jira, KVS)
├── PRIVACY.md                          # Zero-egress privacy policy
├── src/
│   ├── index.js                        # Forge resolvers & Rovo action handlers
│   ├── adfParser.js                    # Pure JS Confluence ADF -> structured sections parser
│   ├── courseGenerator.js              # Dynamic multi-level Course -> Levels -> Cards builder
│   └── rovoActions.js                  # Rovo Learning Coach action implementations
└── static/hello-world/
    ├── public/praxis-icon.svg          # Custom Praxis brand vector icon
    └── src/
        ├── App.js                      # Multi-mode Custom UI (Summary Card, Wide Modal, Jira Panel)
        └── engine/
            ├── sampleSopCourse.js      # Built-in Customer Refund & Escalation SOP quest
            ├── scoringEngine.js        # Deterministic Understanding Score & mastery calculator
            └── QuestPlayer.jsx         # Interactive card player with drag-and-drop & remediation
```

---

## Quick Demo Walkthrough
1. **Test on Any Dense SOP Page:** Open a Confluence SOP/runbook → click **Practice with Praxis** → **Start Quest from This Page** → complete the Briefing, Rule Quiz, Drag-and-Drop Sequence, and Scenario Decision cards in the wide modal.
2. **Test on an Empty Page:** Open a blank Confluence page → click **Practice with Praxis** → **Load Sample SOP Demo**.
3. **Test Version Re-Certification:** Edit and publish a completed SOP page to increment its version, then reopen Praxis to see the automatic re-certification warning.
4. **Test Rovo Learning Coach:** Open **Rovo Chat** in Confluence → select **Praxis Learning Coach** → ask *"What are the team understanding scores?"* or *"Prepare a quest from this page."*

---

## License
Built for **Codegeist 2026: Build with Context, Ship with Confidence**.
