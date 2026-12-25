# TGX Wooding deployment

The public catalogue is a static GitHub Pages site. Supabase provides its
catalogue data, Google sign-in, owner-only editing, and public product-image
storage. The admin page is reachable at `/admin.html`, but only an account
explicitly approved in Supabase can see or change the dashboard.

## 1. Create Supabase project and database

1. Create a Supabase project and keep its project URL and **public anon/publishable key**.
   These two values are used by the browser; never use a service-role or secret key.
2. In the Supabase SQL Editor, run the contents of `supabase/schema.sql`.
   It creates the products/settings tables, public read access, owner-only write
   policies, and the public product-image bucket.
3. Configure Google as an Auth provider in Supabase. Create a Google OAuth client
   in Google Cloud and enter its client ID and client secret in Supabase Auth
   provider settings. Use the callback URL shown by Supabase as the authorized
   redirect URI in Google Cloud.
4. In Supabase Auth URL configuration, set the deployed site as the Site URL and
   allow the exact admin redirect URL, `https://YOUR-USERNAME.github.io/tgx-wooding-site/admin.html`.
   For local preview, also allow `http://127.0.0.1:4173/admin.html`.
5. In `supabase-config.js`, enter the project URL and public anon/publishable key.
   These are not passwords. Do not put an OAuth client secret or service-role key
   in this file.

## 2. Approve the owner account

1. Deploy the site and visit `/admin.html`; sign in with the owner's Google account.
   Until approved, the page will show that the account is not authorized.
2. In Supabase Dashboard → Authentication → Users, copy the UUID for that signed-in
   account.
3. In the Supabase SQL Editor, run this statement with that UUID:

   ```sql
   insert into public.tgx_admins (user_id)
   values ('PASTE-THE-OWNER-UUID-HERE')
   on conflict (user_id) do nothing;
   ```

Only that UUID is granted editing access. Do not share the UUID, Google credentials,
OAuth secret, or service-role key in public files or chat.

## 3. Publish through GitHub Pages

1. Push the site files to a public GitHub repository you control. GitHub Pages
   publishes the repository's site files and images publicly as well.
2. In the repository, open Settings → Pages, select the `main` branch and `/`
   (root) as the publishing source, then save.
3. The project site URL will be `https://YOUR-USERNAME.github.io/tgx-wooding-site/`.
   The site resolves images and admin links relative to this project path.
4. Add `https://YOUR-USERNAME.github.io/tgx-wooding-site/admin.html` to Supabase
   Auth's redirect allow list, then test Google sign-in. Test with an unapproved
   Google account too: it must see the access-denied message and must not be able
   to write products/settings.

The site can be previewed locally on Windows with `start-server.bat` and opened at
`http://127.0.0.1:4173`. Without Supabase values, the public page uses the bundled
`products.json` and `site-settings.json`; the admin page intentionally shows setup
instructions rather than enabling local unauthenticated edits.

GitHub Pages is for static files; the catalogue, contact links, and browser-side
Supabase integration do not require a separate application server. Check current
GitHub and Supabase plan details before relying on them for a production business
site.
