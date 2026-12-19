# Alaric WhatsApp Bot Dashboard

Dashboard web untuk mengelola blacklist grup dan target notifikasi UGC bot WhatsApp.

## Fitur
- Login dashboard dengan cookie HttpOnly.
- Melihat grup WhatsApp yang sudah disinkronkan bot.
- Menambah/menghapus blacklist grup.
- Menambah/menghapus target notifikasi UGC.
- Mengaktifkan/menonaktifkan UGC watcher.
- Perintah manual WhatsApp tetap tersedia.

## Environment Variables di Vercel
Atur pada Project Settings → Environment Variables:

- `UPSTASH_REDIS_REST_URL`: URL Upstash Redis yang sama dengan bot.
- `UPSTASH_REDIS_REST_TOKEN`: token Upstash Redis yang sama dengan bot.
- `DASHBOARD_PASSWORD`: password khusus untuk login dashboard.
- `DASHBOARD_SESSION_SECRET`: secret acak panjang (minimal 32 karakter), khusus untuk menandatangani sesi.

Jangan menaruh nilai rahasia di `index.html`, commit GitHub, atau membagikannya di chat.

Setelah mengatur environment variables, lakukan redeploy Vercel.

## Environment bot
Bot harus tetap memiliki `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`. Modul `group-registry.js` menyimpan nama dan ID grup yang bot ikuti ke Redis saat koneksi WhatsApp terbuka.

Dashboard dan bot berbagi Redis key:
- `wa_security:group_blacklist`
- `wa_ugc:state`
- `wa_dashboard:groups`

Perintah WhatsApp manual tidak dihapus.
