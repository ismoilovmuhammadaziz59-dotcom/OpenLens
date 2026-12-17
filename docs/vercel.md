# Vercel deployment

This is an alternative **public frontend** for OpenLens, not a backend/database migration. Import the repository in Vercel, use framework preset Other, root directory repository root, and the checked-in `vercel.json` for build/output configuration. No secrets or data archive are required.

The existing OpenLens deployment at https://openlens-civic-data.devotedimpala64.chatgpt.site remains the authority for live records, analyses, scheduled data refreshes and downloads. Vercel rewrites only the enumerated public endpoints and research downloads to that origin. Owner-only MCP feed updates and pilot submission are not proxied. Users submit authenticated feedback on the original site. Build-time archive count is the frozen 5,052-lot archive snapshot, not a new measurement. This design does not offer independent hosting if the original server is unavailable.

After deployment, verify the root, search results, all three interface languages, API responses, and downloads from the actual Vercel domain. Do not advertise the new URL before those checks pass. No GitHub or Sites access changes are made by this configuration.
