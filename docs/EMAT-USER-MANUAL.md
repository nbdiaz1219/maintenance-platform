# EMAT Tracking Database — User & Product Manual

**Product:** EMAT Tracking Database (Navy Sustainment)  
**Version covered:** 1.0.0  
**Audience:** End users, admins, and team leads  
**Team app URL:** https://emat-production.up.railway.app  
**Join link (share this):** https://emat-production.up.railway.app/join  

---

## 1. What this app is

EMAT Tracking Database is a shared maintenance platform for tracking:

- **Sites** (locations)
- **Assets** (equipment at those sites)
- **Work orders** (jobs and assignments)
- **Inventory** (parts on units/assets)
- **Greentagging** (arrival / field checklist work)
- **Department SOPs** (standard procedures)
- **Hours** (time logged on work)
- **Users & access** (who can do what)

Everyone on the team uses the **same cloud database**. Opening or closing the Mac app does not wipe data. Accounts and records stay on the team server.

---

## 2. How to get in (first time)

### Option A — Browser (fastest)

1. Open https://emat-production.up.railway.app/join  
2. Choose **Play in this browser**  
3. Sign in, or choose **Request access** if you do not have an account yet  

### Option B — Mac desktop app

1. Open the same Join link  
2. Run the Terminal command shown on the page, or download the zip  
3. If macOS says the app is “damaged,” double-click **Fix & Open**  
4. Open **EMAT Tracking Database** from Applications  
5. Sign in or **Request access**  

**Daily use:** Open the Mac app, or bookmark https://emat-production.up.railway.app  

---

## 3. Sign in, request access, password help

### Sign in

1. Go to the login screen  
2. Enter your **email** and **password**  
3. You land on the Dashboard  

### Request access (new account)

1. On login, choose **Request access**  
2. Enter name, email, password, and the role you need  
3. If you ask for **Operator** or **Ops Lead**, select the **sites** you need  
4. Submit — an Admin or Ops Lead must approve before you can sign in  

> The first person on a brand-new empty database can register and get in immediately. After that, everyone else waits for approval.

### Forgot password

1. On login, choose **Forgot password?**  
2. Enter your email  
3. If email is configured on the server, you get a reset link  
4. If you see an error that mail failed, ask an Admin to reset your password for you  

### Invite link (Admin sent you one)

1. Open the invite link from your email (or the link your Admin shared)  
2. Set your password  
3. You are signed in with the role the Admin chose  

---

## 4. Roles (who can do what)

| Role | Plain-English purpose |
|------|------------------------|
| **Admin** | Full access. Manage users, approve access, delete critical records, view audit log. |
| **Ops Lead** | Run operations for **assigned sites**: sites, assets, work, inventory, greentagging, SOPs; approve access (not Admin role); hours report. |
| **Operator** | Field work on **assigned sites**: update work you are assigned to, log hours, maintain sites/assets/inventory/greentagging. |
| **Requester** | View data, create work orders, assign work. Limited edit on work orders you requested. |

### Permission summary

| Action | Admin | Ops Lead | Operator | Requester |
|--------|:-----:|:--------:|:--------:|:---------:|
| View sites, assets, work orders, inventory, greentagging, SOPs | ✓ | ✓ | ✓ | ✓ |
| Add/edit sites & assets | ✓ | ✓ | ✓ | |
| Delete sites & assets | ✓ | ✓ | | |
| Add/edit inventory | ✓ | ✓ | ✓ | |
| Delete inventory | ✓ | ✓ | | |
| Create work orders | ✓ | ✓ | ✓ | ✓ |
| Update work orders | ✓ | ✓ | ✓* | ✓† |
| Delete work orders | ✓ | ✓ | | |
| Assign work orders | ✓ | ✓ | ✓ | ✓ |
| Log hours | ✓ | ✓ | ✓ | |
| Hours report | ✓ | ✓ | | |
| Greentagging create/edit | ✓ | ✓ | ✓ | |
| Greentagging delete | ✓ | ✓ | | |
| SOP create/edit/delete | ✓ | ✓ | | view only |
| Manage users / invites | ✓ | | | |
| Review access requests | ✓ | ✓ | | |
| Audit log | ✓ | | | |
| Request higher access | ✓ | ✓ | ✓ | ✓ |

\* Operator: can edit work orders **assigned to them**; cannot change site/asset.  
† Requester: can edit work orders **they requested**; title/description/assignee only (not status/priority/site/asset).

**Ops Lead and Operator** only see/manage data for sites they are assigned to (unless Admin).

---

## 5. How to use the main screens

After sign-in, the left sidebar lists:

| Menu item | What it is for |
|-----------|----------------|
| **Dashboard** | Snapshot of activity |
| **Sites** | Locations |
| **Assets** | Equipment at sites |
| **Work Orders** | Jobs and assignments |
| **Greentagging checklist** | Arrival / field checklists |
| **Inventory** | Parts tied to assets (“units”) |
| **Department SOPs** | Written procedures |
| **Hours report** | Time by person/asset (Admin, Ops Lead) |
| **Request access** | Ask for a higher role |
| **User access** | Add users / invites (Admin) |
| **Access requests** | Approve or reject requests (Admin, Ops Lead) |
| **Audit log** | Security/history trail (Admin) |

Use **Sign out** at the bottom of the sidebar when finished.

---

## 6. How to add records (step by step)

### Add a site

1. Open **Sites**  
2. Enter **Site name** (required)  
3. Optionally add **Address**  
4. Save  

Who can: Admin, Ops Lead, Operator  

### Add an asset

1. Open **Assets**  
2. Choose **Site** (required)  
3. Enter **Asset name** (required)  
4. Optional: serial number, description  
5. Set status if needed: Operational · Degraded · Offline · Decommissioned  
6. Save  

Who can: Admin, Ops Lead, Operator  

### Add a work order

1. Open **Work Orders**  
2. Enter **Title** (required)  
3. Choose **Site** (required)  
4. Optional: priority, asset, assignee, description  
5. Save  

Who can: everyone signed in  

### Add inventory

1. Open **Inventory**  
2. Choose **Unit (asset)**  
3. Enter **Part number**, **Part location**, **Quantity** (at least 1)  
4. Optional: description  
5. Save  

Who can: Admin, Ops Lead, Operator  

### Start greentagging (log arrival)

1. Open **Greentagging checklist**  
2. Enter **What arrived?** (title) and choose **Asset**  
3. Optional: assignee, notes  
4. Save — the system creates field cases and a starter checklist  

Who can: Admin, Ops Lead, Operator  

### Add a Department SOP

1. Open **Department SOPs**  
2. Enter **Title** and **Department**  
3. Optional: version, document link, summary, procedure text  
4. Save  

Who can write: Admin, Ops Lead · Everyone can read  

### Add a user (Admin)

1. Open **User access**  
2. Enter **Email** and **Role**  
3. If Ops Lead or Operator, select **Sites**  
4. Optional: name, password (one is generated if blank)  
5. Optionally email credentials if mail is set up  
6. Save — the account is **active** immediately  

### Invite a user by email (Admin)

1. Open **User access** → invite flow  
2. Enter email, role, and sites if needed  
3. Share the invite link if email is not configured  
4. User opens the link and sets a password  

### Approve access requests (Admin / Ops Lead)

1. Open **Access requests**  
2. Default view is **Pending** — use **All** to see history  
3. Adjust role/sites if needed  
4. **Approve** or **Reject**  

---

## 7. Mac app: online vs offline (optional)

Most teammates should stay **Online** (connected to the team server).

| Mode | When to use |
|------|-------------|
| **Online** | Normal team work — same data as everyone else |
| **Offline** | Only if you have a local install and need to work without network |

**Sync (Help → Sync now…)** can merge some records both ways (newest wins): sites, assets, work orders, hours, inventory, greentagging, standalone checklists.  

**Not synced:** photos, SOPs, audit log, access requests.  

Use the **same email and password** on both sides if you sync.

If the Mac app ever opens to an empty or wrong world after a team move to cloud: use **Help → Change mode / Team URL** and set Online to `https://emat-production.up.railway.app`.

---

## 8. How the software is built (overview for handover)

You do not need this to use the app day to day. It is for IT / handover.

| Layer | Built with |
|-------|------------|
| Web interface | React, Vite, Tailwind CSS |
| Server / API | Node.js 20, Express |
| Database | PostgreSQL + Prisma |
| Desktop Mac app | Electron (wraps the team web app) |
| Cloud host | Railway (always-on server + database + file volume) |

**High-level flow:** User opens browser or Mac app → talks to the cloud API → data is stored in PostgreSQL → photos and Mac downloads live on a persistent volume.

**Version:** Shown in the sidebar as `V1.0.0` (and at `/api/version`).

For deeper engineering detail, see the technical inventory in the project docs (`README.md`, `docs/RAILWAY.md`, `docs/TEAM-SETUP.md`).

---

## 9. Troubleshooting

| Problem | What to try |
|---------|-------------|
| Cannot open Join link | Confirm you have internet; open the exact HTTPS Join URL from your Admin |
| “Invalid credentials” | Check email/password; you may be on the wrong environment; use Join / team URL, not an old local bookmark |
| Account pending | Wait for Admin/Ops Lead to approve under **Access requests** |
| Cannot see Access requests menu | You need Admin or Ops Lead |
| Access list looks empty | Check filter: default is **Pending** — click **All** |
| Forgot password email never arrives | Mail may not be configured — ask Admin to reset your password |
| Mac app “damaged” | Use **Fix & Open** from the Join download |
| Mac app stuck offline / empty data | Set mode to **Online** and Team URL to `https://emat-production.up.railway.app` |
| Old screens after an update | Hard-refresh the browser, or quit and reopen the Mac app; Admin may need to redeploy |
| Photos missing after a move | Ask Admin to republish uploads |
| App looks empty after “switching to team” | You are looking at a different database — not a wipe. Use the Join / team URL |

### Do not

- Do not delete Docker volumes or run destructive database reset commands  
- Do not share `server/.env` or secrets  
- Do not assume an empty screen means data was erased — confirm you are on the team URL first  

---

## 10. Quick reference for Admins

| Task | Where |
|------|--------|
| Share team access | Send https://emat-production.up.railway.app/join |
| Approve new people | **Access requests** |
| Create users immediately | **User access** |
| Invite with password setup | **User access** → invite |
| Promote someone to Admin | Ask engineering / use approved promote script against Railway |
| Refresh Mac download for the team | Engineering: `npm run railway:publish-mac` |
| Check health | https://emat-production.up.railway.app/api/health/db |

---

## 11. Glossary

| Term | Meaning |
|------|---------|
| **Site** | A location or facility |
| **Asset** | A piece of equipment at a site |
| **Work order** | A job/ticket tied to a site (and often an asset) |
| **Greentagging** | Arrival / field verification checklist workflow |
| **SOP** | Standard operating procedure document |
| **Join link** | Public page to open the app or install the Mac client |
| **Team URL** | Cloud address of the shared app (no `/join` on the end for Mac settings) |

---

*End of manual. Paste into Google Docs: File → paste, then apply Heading 1/2 styles and convert tables if needed.*
