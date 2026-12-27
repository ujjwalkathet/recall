# Recall • recall.ujjwalkathet.com.np

The local Vite app and the hosted site use the same Supabase account and deck. You need internet access for both. The original Docker app stays separate.

## 1. Protect the current deck

In your working Docker app choose Progress → Export backup. Keep the JSON outside the repository. Check that it contains your latest answers. This app imports answers from the backup and includes no private seed data. Export again just before migration if you continue reviewing. Keep the original data folder intact.

## 2. Set up one private deck

1. Create a dedicated Free project in the [Supabase dashboard](https://supabase.com/dashboard) in an EU region. Keep the database password in your password manager.
2. In Authentication disable public signups. Under Users add your email and a unique password with Auto Confirm enabled. Copy your user UUID.
3. Open SQL Editor. Paste setup.sql and replace YOUR_USER_UUID in the editor with that UUID, keeping the single quotes. Run once. This creates one empty row. Only that account can read and update it. The table must be accessible through the project's Data API with row level security enabled.
4. From Connect or Settings copy the project URL and the sb_publishable_ key. Never place a secret key, service role key, database password or login password in Vite variables.

## 3. Run locally

Use Node 24. In your local clone run

```sh
cp .env.example .env.local
npm ci
npm test
```

Fill in both values in .env.local, then run npm run dev. Open the local address Vite prints. Sign in and import your fresh backup once. Check your subjects, completed reviews, due dates and several answers after refreshing. Keep regular JSON exports. Restore in Progress replaces the shared deck.

## 4. Publish the app

Run publish.sql in the Supabase SQL Editor after setup.sql to enable public browsing. This makes all nonblank active questions, answers, topics and subject names readable and downloadable by anyone, including future edits and restored backups. Check for private details before importing. Archived cards, schedules, reviews and account IDs stay in recall_state. Never grant anonymous users access to that table. To unpublish, run `drop view public.recall_catalog;` in SQL Editor. Already downloaded copies cannot be recalled.

Connect this repository to Vercel.

In [Vercel](https://vercel.com/new) import the repository as a separate Vite project. Use npm run build and dist. Add the two variables from .env.local to Production before deploying. Leave previews disconnected or use a separate test project. Set main as the production branch. Sign in at the generated URL and confirm the existing deck appears. If the site asks for another import, check the URL and account first.

In project Settings → Domains add recall.ujjwalkathet.com.np. If instructed, add only the recall DNS record at your DNS provider using the exact target Vercel shows. Leave the root and www records unchanged. Verify HTTPS and sign in on your phone.

## Daily workflow

Run npm run dev. Review on one device at a time. Wait for Saving to finish. Refresh the other device when switching. A stale tab cannot overwrite newer changes. If a conflict appears, copy unsaved text, reload and retry. Each save writes a whole deck, so this is intended for personal text decks. Use a second Supabase project with test data for destructive experiments.

For code changes, run npm test and npm run build, commit and push to main. Check the Vercel deployment status. Study changes save immediately to Supabase without Git. Future schema changes need a separate SQL migration.
