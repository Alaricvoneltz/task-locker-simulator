# Alaric FlowAuth Panel

Dashboard multi-halaman untuk FlowAuth API v1.

## Environment Variables Vercel
- `FLOWAUTH_API_BASE`: base URL API FlowAuth (default pada proxy: `https://flowauth.net`; pastikan cocok dengan URL dari dokumentasi akun).
- `FLOWAUTH_API_TOKEN`: backend API key FlowAuth. Rahasiakan.
- `PANEL_PASSWORD`: password login panel; dipakai untuk menandatangani sesi cookie.

Login menggunakan cookie HttpOnly, Secure, SameSite=Strict selama 7 hari. Password tidak disimpan di browser dan tidak perlu dimasukkan ulang saat refresh selama cookie masih berlaku.

## Catatan API
Panel otomatis memuat `/v1/me`, `/v1/automation`, dan `/v1/projects` setelah login. Endpoint yang tersedia untuk scripts hanya upload berdasarkan project serta detail/update berdasarkan script ID; dokumentasi endpoint yang diberikan belum mencantumkan daftar scripts. Karena itu panel tidak berpura-pura menampilkan daftar script yang belum didukung API.

Payload untuk create key, duration, import, dan checkpoint perlu mengikuti skema resmi FlowAuth pada akunmu. Panel menampilkan respons API untuk membantu diagnosis.
