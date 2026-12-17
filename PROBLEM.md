# PROBLEM.md: EXCEPTIONS 2026, Path 4: The Dunder Mifflin Supply Chain Disaster

Team: Anuraag (backend), Ivan (frontend), Kartik (skills not specified; see Open Questions).
Sources: the Path 4 slides (10, 11), the "What every path expects" slide (2), and the organisers' WhatsApp message.
Convention: anything not stated in those sources is labelled **ASSUMPTION**.

---

## 1. Requirements checklist

### Explicit must-haves

| # | Requirement | Source line |
|---|---|---|
| 1 | Pick exactly one path and stay on it | "Each team chooses a single path and stays on it for the whole hackathon." |
| 2 | Complete all four checkpoints, in order | "Each path has four mandatory checkpoints, two per day, completed in sequence." |
| 3 | Build one evolving solution, not restart | "Each checkpoint builds on what you already have. Adapt it; don't start afresh." |
| 4 | Develop intelligent solutions for four areas | "Teams must develop intelligent solutions to improve shipment visibility, inventory management, supplier reliability and distribution efficiency." |
| 5 | Address the scenario through the checkpoints | "Your mission: Address these challenges through four checkpoints." |
| 6 | Show SDG support (SDG 12, 13, 9) | "Each path suggests three SDGs. Show how your solution supports them." |
| 7 | Use Git and GitHub, committing at the right points | "Git & GitHub are mandatory. Commit your work at the right points." |
| 8 | Submit the repo link via the coordinators' form | "Share your Git repository link with the coordinators through the form we've sent." |
| 9 | Walk judges through history at Checkpoints 2 and 4 | "At Checkpoints 2 and 4, be ready to walk the judges through your commit history, the changes you made and your working solution." |
| 10 | Demo and pitch | "Judging: working product, handling of checkpoints, SDG alignment, design, usefulness, and demo & pitch." |

### Scenario facts the solution must respond to

- "A shipment of paper has gone missing, suppliers are delaying deliveries and customers are threatening to cancel orders. Michael has promised every shipment will be on time."
- Four tackle areas, each with a one-line hint:
  - Shipment visibility: "Where did the paper go?"
  - Inventory management: "Stock that never runs dry."
  - Supplier reliability: "Suppliers keep delaying deliveries."
  - Distribution efficiency: "Every order delivered, as promised."
- Domain tags shown: Cloud, Data Science, Networks, Agentic AI.

### Deadlines and logistics

- Day 1 (Thu 17 Dec): 10:30 AM to 6:00 PM, Build Part 1.
- Day 2 (Fri 18 Dec): 9:00 AM to 1:00 PM, Build Part 2.
- Venue: Innovation Hub & MCA 210, RVCE (footer: RVCE, Bengaluru).
- "Problem statements will be revealed tomorrow at 9:30 AM." (message sent the day before, so kickoff is 9:30 AM on 17 Dec).

### Constraints

- "No work outside the allotted schedule."
- "The problem is revealed in stages, starting at kickoff, so it can't be prepared in advance."
- "Each checkpoint brings a new business scenario or constraint. Keep improving your existing solution rather than starting over."
- Four paths exist, each with four mandatory checkpoints.

### Not stated (gaps)

- The contents of Checkpoints 1 to 4 (only revealed in stages).
- Exact checkpoint times and the demo/pitch length and slot.
- Allowed tools, AI assistants, APIs or datasets.
- Team size limits (we are 3).

---

## 2. Hidden expectations (what a judge would reasonably expect)

All items below are **ASSUMPTION**s about judge expectations.

1. **A working end-to-end flow beats a polished fragment.** "Working product" is the first judging item. The demo must run live, with no mock-only screens.
2. **A visible narrative from the scenario.** The "missing paper shipment" and "Michael's promise" are the story. Judges will want to see that exact incident resolved, not a generic logistics dashboard.
3. **Realistic data.** A believable Dunder Mifflin-style dataset (orders, suppliers, warehouses, shipments), seeded so the demo tells a story. Judges cannot assess "visibility" on empty tables.
4. **Architecture that survives surprises.** Because each checkpoint adds or changes constraints, judges will look for a modular design where a new rule or data source is a small change, and will probe that at Checkpoints 2 and 4.
5. **A clean commit history that shows evolution.** Small, meaningful commits per checkpoint, with messages that tell the story. Git is explicitly judged through "handling of checkpoints".
6. **Evidence for the SDGs, not slogans.** A concrete metric per SDG (for example, reduced expedited shipping for SDG 13, reduced overstock and waste for SDG 12, resilient logistics infrastructure for SDG 9).
7. **Handling of "intelligent".** The brief says "intelligent solutions" and lists Agentic AI as a domain tag. Judges likely expect some automated decision or prediction beyond CRUD, and that it is explainable.
8. **Usability for a non-technical operator.** A warehouse or sales manager should understand the screen in seconds.
9. **Honest limits.** Knowing what is simulated versus real, and not overclaiming.
10. **Teamwork visible in the pitch.** All three members contribute to the demo and can answer questions in their own area.

---

## 3. The underlying problem (no technology)

A business that promises on-time delivery to its customers cannot see where its goods are, cannot tell when it will run out of stock, and cannot tell which suppliers it can trust, so it finds out about failures only after customers are already angry.

---

## 4. Three candidate target users

All details are **ASSUMPTION**s derived from the scenario, as no user research is provided.

### A. Operations / logistics manager (inside the paper company)

- **Context:** Runs daily shipments, warehouse and delivery routes for a regional paper distributor.
- **Pain:** A shipment goes missing or runs late and they hear about it from an angry customer, not from a system. They cannot tell which orders are at risk.
- **Current workaround:** Phone calls to suppliers and carriers, spreadsheets, and email chains.
- **How often it hurts:** Weekly or more for late shipments, and every delay cascades into several orders.

### B. Procurement / supplier manager

- **Context:** Chooses suppliers and places restock orders to keep stock available.
- **Pain:** Suppliers repeatedly deliver late, and there is no score or history, so the same unreliable supplier keeps getting orders. Stockouts follow.
- **Current workaround:** Gut feel, memory of past incidents, and ad hoc spreadsheets.
- **How often it hurts:** Every restock cycle. The cost shows up as stockouts and rush orders.

### C. Account / customer-service manager (the one carrying "Michael's promise")

- **Context:** Owns the customer relationship and has promised delivery dates.
- **Pain:** Cannot give a customer a truthful delivery estimate, so they over-promise or go silent. Customers threaten to cancel.
- **Current workaround:** Chasing operations for updates by chat or phone, then relaying them manually.
- **How often it hurts:** Every at-risk order. Each one risks losing the customer.

---

## 5. Recommended primary user

**Operations / logistics manager (A).** They sit at the intersection of all four tackle areas (shipment, inventory, supplier, distribution), so one user lets a single evolving product cover every checkpoint without splitting focus. They also feel the pain first and most directly (a missing shipment), which makes the demo story concrete and easy to show in three minutes.

---

## 6. Value proposition

For **operations managers at a paper distributor** who **learn about missing, late or short shipments only after customers complain**, **[the product] is a supply chain control tower** that **shows where every order is, warns before a promise will be broken, and recommends the fix**, unlike **spreadsheets, phone calls and reactive firefighting**.

---

## 7. Likely judging criteria and weight guess

The six criteria below are listed by the organisers. **The weights are guesses.**

| Criterion (stated) | Weight (guess, sums to 100) | Why this guess |
|---|---|---|
| Working product | 25 | Listed first, and the brief stresses a "working solution" |
| Handling of checkpoints | 20 | Unique to this format, and judged live at Checkpoints 2 and 4 |
| Usefulness | 15 | Real-world value is a core theme |
| Demo & pitch | 15 | Final impression, and quality of storytelling |
| Design | 15 | Judged on its own, and drives the first impression |
| SDG alignment | 10 | Required, but likely a lighter-weight check |
| **Total** | **100** | |

**ASSUMPTION:** Commit history and code quality may be assessed informally under "handling of checkpoints". Code quality is not explicitly listed in this event's judging line.

---

## 8. Three measurable success criteria for a 3-minute demo

All three are proposed targets, to be confirmed against the actual dataset once the build starts.

1. **Find the missing shipment in under 10 seconds.** From a cold start, the operator searches or clicks and reaches the last known location and status of the missing paper shipment, live on screen.
2. **Flag at-risk orders before the due date.** On a seeded dataset, the product shows the list of orders likely to miss their promised date, with a reason for each, and the count is visible in one screen (for example, "7 of 40 orders at risk").
3. **One-click recommended action with a measured effect.** Pick one at-risk order, apply the suggested fix (switch supplier, reroute, or reallocate stock), and show the promised-date risk change before and after.

---

## 9. Scope traps (sound impressive, will not fit)

1. **Real carrier, GPS or IoT integrations.** Needs accounts, keys and hardware. Use simulated events instead. (ASSUMPTION: no real data is provided.)
2. **A fully trained forecasting or ML model** on thin or synthetic data. A transparent rule or score is enough and is more explainable.
3. **Autonomous multi-agent systems** that place orders by themselves. High risk, hard to demo reliably, and trust questions arise.
4. **Route optimisation across a real road network** (full vehicle-routing solver). Use a small, simple rule-based version if needed.
5. **Multi-tenant auth, roles and billing.** Not judged.
6. **Real-time streaming infrastructure** (Kafka-style pipelines) and heavy cloud orchestration.
7. **Mobile app plus web app.** Pick one, responsive web is enough.
8. **A blockchain traceability ledger.** Sounds relevant, adds nothing demonstrable in 10 hours.
9. **Rebuilding for each checkpoint.** The rules explicitly penalise this by asking you to adapt, not start afresh.

---

## 10. Open questions for organisers / sponsors (max 5)

1. Are AI coding assistants and hosted LLM / AI APIs allowed, and is there any restriction on which models or services we can use?
2. How long are the final demo and pitch, and do they happen after Checkpoint 4 only, or at each checkpoint?
3. Will a sample dataset be provided, or should we create our own synthetic data? Is pre-written seed data allowed to be committed during the event?
4. At each checkpoint, do we submit anything (a link, a deployed URL, a recording) beyond showing the repo, and are deployed demos required or is a local demo acceptable?
5. May we use boilerplate or starter templates (project scaffolding, UI kits, libraries) prepared before the event, given that "no work outside the allotted schedule"?

---

## Assumptions log

- Judge expectations in section 2 are inferred, not stated.
- Target users and their workarounds in section 4 are invented from the scenario and need validating.
- Weights in section 7 are guesses.
- Success-criteria numbers in section 8 are placeholders.
- Kickoff is taken as 9:30 AM on 17 Dec, inferred from the message "revealed tomorrow at 9:30 AM", which is assumed to have been sent on 16 Dec.
- Team skills: Anuraag = backend, Ivan = frontend, Kartik = not specified (the brief said "the remaining thing").
