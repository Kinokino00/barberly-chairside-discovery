# Barberly

Plain Vite + React single-page app, hosted on Vercel. Routes: `/`, `/login`, `/barbers`, `/barbers/:id`, `/bookings`, `/shop`, `/shop/bookings`, `/shop/reservations`.

A pg_cron job cancels unpaid bookings at 18:00 Taipei time on the day after they were made.

## Development

```sh
npm install
npm run dev     # local dev server
npm test        # unit and routing tests
npm run build   # production build in dist/
```

Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
