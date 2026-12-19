# SilverNote — website buku catatan

Website statis bernuansa silver-blue untuk di-deploy ke hosting statis lalu dibungkus menjadi APK.

## File
- `index.html` — struktur UI, halaman Catatan / Account / Credits dan halaman link berbagi.
- `style.css` — tampilan responsif, termasuk UI loading.
- `index.js` — fungsi catatan, foto, Google Drive, dan berbagi.
- `settings.js` — tempat mengganti nama aplikasi, tautan owner, API key, OAuth Client ID, dan loading.
- `listpict/` — tempat menyimpan gambar loading opsional.

## Penting: Google Drive tidak bisa langsung aktif tanpa konfigurasi milik Anda
Saya tidak bisa menyediakan API key/OAuth Client ID pribadi untuk dipakai publik. Buat kredensial sendiri di Google Cloud Console:
1. Buat project di https://console.cloud.google.com/
2. Aktifkan **Google Drive API**.
3. Siapkan OAuth consent screen; tambahkan akun penguji saat mode Testing.
4. Buat **OAuth Client ID** jenis Web application. Tambahkan domain deploy Anda ke Authorized JavaScript origins.
5. Buat API key dan batasi ke domain website serta Google Drive API.
6. Tempel nilai di `settings.js` pada `apiKey` dan `clientId`.
7. Deploy ulang. Untuk penggunaan nyata, gunakan HTTPS.

## Cara deploy
Upload `index.html`, `style.css`, `index.js`, `settings.js`, dan folder `listpict` ke root hosting statis (misalnya Netlify, Cloudflare Pages, atau GitHub Pages). Jangan hanya meng-upload `index.js`.

## Fitur
- Catatan tersimpan lokal otomatis sebagai fallback.
- Login Google dan sinkronisasi file data ke Google Drive setelah kredensial dikonfigurasi.
- Pilihan font dan ukuran teks.
- Tambah foto dari galeri.
- Membuat link baca publik untuk satu catatan melalui izin Drive “anyone with link”.
- Navigasi bawah: Catatan, Account, Credits.

## Catatan keamanan dan batasan
- Browser tidak dapat menyimpan rahasia API key; API key pada frontend harus dibatasi melalui Google Cloud.
- Link berbagi membuat file dapat dibaca siapa pun yang memiliki link. Jangan bagikan catatan pribadi/sensitif.
- Sinkronisasi dan berbagi membutuhkan persetujuan Google, koneksi internet, dan konfigurasi OAuth yang benar. Karena itu tidak mungkin menjamin semua kredensial langsung berfungsi sebelum Anda memasukkan kredensial dan menguji domain.
- Untuk produksi multi-pengguna yang lebih kuat, gunakan backend/API dengan autentikasi dan database; website statis ini adalah starter yang dapat langsung di-deploy setelah konfigurasi.
