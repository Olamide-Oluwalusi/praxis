# Privacy Policy — Praxis for Confluence, Rovo & Jira

**Effective Date:** December 1, 2026  
**Contact:** olamideoluwalusi@gmail.com

## 1. Overview
Praxis ("the App") is an interactive learning and SOP readiness application built natively on the **Atlassian Forge** platform for Atlassian Confluence, Rovo, and Jira. We are committed to protecting your workspace data and user privacy.

## 2. Architecture & Zero External Egress
* **100% Hosted on Atlassian Forge:** Praxis runs entirely on Atlassian's managed Forge cloud infrastructure.
* **No Third-Party Servers or External Data Transfer:** Praxis does not transmit, copy, or store Confluence page content, Jira issue data, or user information on any external servers outside Atlassian's cloud environment.

## 3. Data We Access and Store
To deliver interactive learning quests and track comprehension metrics, Praxis accesses and stores only the minimum data necessary inside **Atlassian Forge Key-Value Storage (`@forge/kvs`)**:
* **Confluence Page Content & Metadata:** Page ID, page title, page version number, and structured text content (Atlassian Document Format) read on demand to generate interactive learning quests.
* **User Identifier (`accountId`):** Atlassian user `accountId` used solely to associate learning progress, Understanding Scores, and competency breakdowns with the corresponding learner.
* **Learning Records & Cached Quests:** Generated quest structures, Understanding Scores (0–100%), mastery status, and completion timestamps scoped strictly to your Atlassian site installation.

## 4. How Data Is Used
Stored data is used exclusively to:
1. Render interactive learning simulations from your team's Confluence documentation.
2. Persist individual Understanding Scores and flag when a Confluence SOP has been updated to a newer version requiring re-certification.
3. Surface team readiness summaries and refresher gaps through the **Praxis Learning Coach** Rovo agent and Jira readiness view.

## 5. Data Retention & Deletion
* All application data resides inside your Atlassian instance's isolated Forge Storage partition.
* Uninstalling Praxis from your Atlassian site removes the app's access and purges Forge Storage data in accordance with Atlassian's standard Forge data lifecycle policies.
* Workspace administrators or users may request data deletion or ask privacy questions at any time by contacting **olamideoluwalusi@gmail.com**.
