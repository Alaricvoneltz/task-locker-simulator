# Alaric FlowAuth Panel

Dashboard mobile-friendly untuk FlowAuth API v1 melalui proxy server-side Vercel.

## Deploy
Import repository ini ke Vercel, lalu tambahkan:
- `FLOWAUTH_API_BASE` = `https://flowauth.net`
- `FLOWAUTH_API_TOKEN` = API token FlowAuth (rahasia)
- `PANEL_PASSWORD` = password panel yang kuat

Redeploy setelah mengatur environment variables. Jangan masukkan token ke HTML atau GitHub.

Dashboard mencakup profil, automation, projects, upload/detail/update script, keys, durasi, reset HWID, import keys, checkpoints, dan logs. Payload selain upload script dapat disesuaikan dengan skema API FlowAuth yang ditampilkan di akunmu.
