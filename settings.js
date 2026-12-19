/* SILVERNOTE SETTINGS
   Isi konfigurasi Google Cloud milik Anda di bawah ini.
   API key dan OAuth Client ID tidak bisa diambil dari akun ChatGPT.
   Untuk keamanan, batasi API key ke domain website Anda dan Google Drive API.
*/
window.APP_SETTINGS = {
  appName: "SilverNote",
  owner: "ByannZ",
  officialChannel: "https://whatsapp.com/channel/0029VbAX53w4NVigH0UJZt0q",
  instagram: "https://www.instagram.com/yanzftl?fqnt=MXl6d25uOWw5eG9s",
  google: {
    apiKey: "ISI_GOOGLE_API_KEY_DI_SINI",
    clientId: "ISI_OAUTH_CLIENT_ID_DI_SINI.apps.googleusercontent.com",
    discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"],
    scopes: "https://www.googleapis.com/auth/drive.file"
  },
  anotepad: {
    enabled: false,
    baseUrl: "https://api.anotepad.com/api/v1",
    personalAccessToken: "ISI_PERSONAL_ACCESS_TOKEN_DI_SINI",
    // API aNotepad membutuhkan PAT dari akun Pro/Max.
    // Token di frontend dapat dilihat pengunjung. Untuk website publik, gunakan backend/proxy.
    defaultAccess: "Private"
  },
  loading: {
    enabled: true,
    durationMs: 1100,
    // Opsional: taruh gambar loading sendiri di listpict/loading.png,
    // lalu ubah jadi "listpict/loading.png". Kosongkan untuk UI loading minimal.
    image: ""
  },
  storage: {
    localFallback: true,
    // Foto ikut disimpan dalam data catatan; untuk foto besar, gunakan ukuran file yang wajar.
    maxImageMB: 5
  }
};