# BYPL Work Order Mailer — Vercel frontend

This repository contains ONLY the browser interface. No vendor/staff CSV, PDF, password or Notes mailbox data belongs in the GitHub repository or on Vercel.

## Deploy (GitHub to Vercel)
1. Extract this website ZIP.
2. Create a new PRIVATE GitHub repository named bypl-work-order-mailer (or an approved name).
3. Upload the extracted contents so `vercel.json`, `README.md` and the `public` folder are at the repository root. Preserve subfolders.
4. In Vercel, Add New > Project, import that GitHub repository, select Other framework, root directory repository root, output directory public. Leave Build and Install commands empty. Deploy.
5. Copy the stable production HTTPS address, not a changing preview URL.
6. Distribute the separate private Windows Connector ZIP to authorized colleagues only.

## Each colleague
1. Extract Windows Connector ZIP into a writable directory. Open and sign in to HCL Notes.
2. Run START_WEB_CONNECTOR.bat and enter the exact production HTTPS URL once (it remembers this origin). The window prints a temporary connection code and opens the web app.
3. Enter the code into the web page and click Connect. Permit local network access if Edge/Chrome asks. Keep the connector window open.
4. Upload, analyze, edit and draft as before. All traffic for the workflow goes to 127.0.0.1:8765, not Vercel. Inspect Notes Drafts before sending.
5. If company browser policy blocks local network access, click Open local app and use the unchanged local workflow. Ask IT to approve the hosted connection.

The site is only a frontend. It does not provide centrally managed accounts or a shared database. Every workstation maintains its own masters. The connection code is generated locally per launch and kept in browser memory; never paste it into an unapproved site. Do not make the repository public or share the connector archive with unauthorized recipients. BYPL IT should review this integration, project access, and approved browser policy before rollout. The Notes connector requires Windows, signed-in Notes, and approved Python/dependencies or the IT-built Windows executable. This build has not been tested against a live Notes mailbox or on Vercel.
