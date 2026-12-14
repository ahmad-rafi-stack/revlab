# Product Requirements Document (PRD): Reverse Engineering Visual Lab (`revlab`)

## 1. Ringkasan Proyek (Executive Summary)
**Reverse Engineering Visual Lab** adalah aplikasi web interaktif berbasis edukasi yang membantu pemula mempelajari konsep dasar *reverse engineering* dan *game modding* secara visual, tanpa harus langsung berhadapan dengan kode mesin yang rumit atau risiko merusak aplikasi asli. Semua game, memori, dan transaksi di dalamnya adalah **simulasi fiktif**.

* **Target Pengguna:** Pemula mutlak (tanpa latar belakang *coding* atau *assembly* yang mendalam).
* **Prinsip Utama:** Ringan, 100% *frontend-only* (tanpa backend/database), interaktif, dan responsif di laptop maupun browser HP.

---

## 2. Tech Stack & Arsitektur
* **Framework:** React + Vite (TypeScript)
* **Styling:** Tailwind CSS, tema gelap ala terminal modern. Gunakan satu versi secara konsisten (disarankan v4 dengan plugin `@tailwindcss/vite`).
* **Testing:** Vitest untuk logika memori.
* **Deployment:** GitHub Pages. Set `base: '/revlab/'` di `vite.config.ts`.
* **Struktur Folder:** Modular (`src/modules/memory-scanner/`, dst.) agar modul baru bisa ditambah tanpa merombak navigasi. Fase 1 belum memerlukan *router*.

---

## 3. Roadmap
* **Fase 1 (MVP, fokus saat ini): Simulator Scan Memori.** RAM, alamat heksadesimal, *First Scan*, *Next Scan*, *Edit Value*, *Freeze Value*.
* **Fase 2: Latihan Pointer.** Menjawab pertanyaan dari Fase 1: kenapa alamat berubah setelah game di-*restart*.
* **Fase 3: Client vs. Server.** Animasi alur transaksi di toko dan game **fiktif** (Game → Toko → Server), dengan fokus pada alasan validasi server penting. Tidak meniru atau menyebut tweak bypass pembelian tertentu.
* **Fase 4: Binary Patching (ARM64 Dasar).** Simulasi mengubah instruksi sederhana seperti `SUB` menjadi `ADD` atau `NOP`.

---

## 4. Spesifikasi Fase 1

### A. Tata Letak
* **Navigasi Atas:** Judul dan menu modul (Fase 1 aktif, Fase 2–4 berlabel *Coming Soon*).
* **Desktop:** 2 kolom. Kiri: Mini-Game. Kanan: Memory Scanner.
* **Mobile:** Tab *Game* / *Scanner*. Berpindah tab tidak boleh menghapus *state*.
* **Kotak Misi:** Di bagian atas.

### B. Mini-Game Simulasi
Tema bertahan hidup sederhana.

| Variabel | Awal | Aturan |
|---|---|---|
| `Coins` | 100 | Minimal 0 |
| `HP` | 100 | Minimal 0, batas pemulihan 100 |
| `Gems` | 5 | Minimal 0 |

| Tombol | Efek |
|---|---|
| `Cari Koin` | Coins +10 |
| `Beli Upgrade` | Coins -25. Jika kurang dari 25, gagal dan tampil pesan |
| `Kena Serangan` | HP -15 (tidak di bawah 0) |
| `Pulihkan HP` | HP +20, maksimal 100. Jika HP sudah 100 atau lebih, tidak berubah |
| `Buka Peti` | Gems +1 |
| `Restart Game` | Lihat bagian E |

* **Game Over:** Jika HP = 0 setelah *freeze* diterapkan, semua tombol aksi nonaktif kecuali `Restart Game`. Jika HP diubah lewat *Edit Value* menjadi lebih dari 0, permainan lanjut.
* *Edit Value* boleh melewati batas 100 pada HP, seperti alat asli.

### C. Simulasi RAM
* 80 alamat berukuran 4 byte, dari `0x004A1F00` sampai `0x004A203C`.
* Posisi alamat diacak:
  * 3 alamat asli: `Coins`, `HP`, `Gems`.
  * 10 alamat umpan bernilai awal `100` (minimal 5 alamat di antaranya **tetap statis** dan tidak diubah oleh timer *noise*, agar hasil *First Scan* angka `100` selalu ramai meski pengguna menunggu lama).
  * 5 alamat umpan bernilai awal `5`.
  * 62 alamat *noise* bernilai acak 0–999.
* Setiap ±2 detik, sebagian alamat umpan dinamis dan *noise* berubah. Alamat asli dan alamat umpan statis tidak ikut berubah.

### D. Memory Scanner
**Pencarian**
* Input hanya menerima bilangan bulat 0 sampai 2.147.483.647. Input kosong, desimal, atau negatif ditolak (input kosong tidak boleh dianggap 0).
* **First Scan:** Menampilkan semua alamat dengan nilai yang cocok. Aktif hanya jika belum ada scan.
* **Next Scan:** Menyaring hanya dari hasil sebelumnya. Aktif hanya setelah *First Scan*.
* **Reset Scan:** Mengosongkan hasil pencarian. **Daftar Tersimpan tidak terhapus.**
* Tampilkan jumlah hasil. Jika 0, sarankan *Reset Scan*.
* Kolom hasil: Alamat, Nilai Sekarang (*real-time*), Nilai Sebelumnya (saat scan terakhir).

**Daftar Tersimpan**
* Klik hasil scan untuk menambahkannya ke daftar (tanpa duplikat).
* **Edit Value:** Menulis angka baru ke alamat tersebut. Game langsung mengikuti.
* **Freeze (toggle):** Menyimpan nilai saat diaktifkan. Setiap kali nilai berubah (naik atau turun, oleh game atau *noise*), nilai itu ditulis ulang.
* Mengedit alamat yang sedang di-*freeze* juga memperbarui nilai *freeze*.
* Log menampilkan prosesnya, contoh: `Game menulis 85 → Freeze menulis ulang 100`. Batasi daftar log maksimal **50 entri terbaru** (hapus yang paling lama secara otomatis) agar performa browser tetap ringan.

### E. Restart Game
* Nilai game kembali ke awal, seluruh posisi alamat diacak ulang, dan status Game Over hilang.
* Hasil scan, Daftar Tersimpan, dan *freeze* dikosongkan.
* Tampilkan pesan: "Alamat memori berubah. Cari lagi dari awal."
* Status misi yang sudah selesai tetap tersimpan selama halaman belum dimuat ulang.

### F. Misi Terpandu
* **Misi 1:** Temukan alamat `Coins`, lalu ubah menjadi minimal `9999`. Selesai hanya jika dilakukan lewat *Edit Value* pada alamat `Coins` yang asli.
* **Misi 2:** Temukan alamat `HP`, aktifkan *Freeze*, lalu tekan `Kena Serangan`. Selesai jika alamat yang di-*freeze* adalah `HP` asli dan HP lebih dari 0.

**Hint / tooltip**
* *Kenapa hasil First Scan banyak?* Banyak alamat kebetulan bernilai sama.
* *Kenapa perlu Next Scan?* Ubah nilai di game, lalu saring. Hanya alamat yang ikut berubah sesuai yang bertahan.
* *Apa itu Freeze?* Scanner tidak mengunci memori, hanya menulis ulang nilainya. Di alat asli penulisan ulang terjadi berkala, sehingga game masih sempat mengubah nilai sesaat.

---

## 5. Aturan Teknis
* **Satu sumber data:** Array memori adalah satu-satunya tempat nilai disimpan. Game membaca `memory[alamatCoins]`, dan tidak punya *state* `coins` terpisah.
* **`useReducer`:** Semua aksi (game, scan, edit, freeze, noise, restart) lewat satu *reducer*.
* **Freeze diterapkan di reducer** setelah setiap aksi yang menulis memori, bukan lewat `useEffect` + `setInterval` terpisah.
* **Reducer harus murni:** Angka dan alamat acak dibuat di luar *reducer*, lalu dikirim lewat *action*.
* **Timer noise** dibersihkan saat komponen *unmount*.

---

## 6. Urutan Pengerjaan (untuk AI Coding Agent)
1. Setup Vite, Tailwind, dan Vitest.
2. Tulis tipe data, *reducer*, dan tesnya. Belum ada UI.
3. Buat panel Mini-Game dan Scanner.
4. Tambahkan Daftar Tersimpan, log, misi, dan hint.
5. Rapikan tampilan mobile, lalu *build* dan *deploy*.

---

## 7. Definition of Done (Fase 1)
1. `npm run dev`, `npm run test`, dan `npm run build` berjalan tanpa error.
2. Tes mencakup:
   * *Next Scan* hanya menyaring hasil sebelumnya.
   * *Freeze* bertahan setelah aksi game dan *noise*.
   * HP di atas 100 tidak turun saat `Pulihkan HP`.
   * *Restart* mengosongkan scan, Daftar Tersimpan, dan *freeze*.
3. Alur *First Scan* → ubah nilai → *Next Scan* → *Edit/Freeze* tersinkron *real-time*.
4. Kedua misi dapat diselesaikan dan menampilkan *Mission Complete*.
5. Tampilan nyaman di laptop dan browser HP.

### Di Luar Scope Fase 1
Tipe data lain (*float*, dll.), *unknown initial value scan*, penyimpanan progres, dan suara.

---

## 8. Spesifikasi Fase 2: Latihan Pointer

### A. Modul & Navigasi
* Modul baru di `src/modules/pointer-lab/`.
* Menu **"2. Pointer"** pada navigasi atas menjadi aktif. Perilaku dan tes Fase 1 tidak berubah.
* Memanfaatkan ulang utilitas/komponen yang relevan tanpa menambah *dependency* baru.

### B. Simulasi RAM & Struktur Blok
* 80 alamat berukuran 4 byte (`0x004A1F00` sampai `0x004A203C`), sama seperti Fase 1.
* Data pemain disimpan sebagai **satu blok berurutan**:
  * `Coins`: offset `+0x0` (awal `100`)
  * `HP`: offset `+0x4` (awal `100`)
  * `Gems`: offset `+0x8` (awal `5`)
* Alamat `0x004A1F00` (indeks 0) adalah **Base Pointer** yang menyimpan alamat awal blok pemain. Base pointer **tidak bisa diedit atau di-*freeze***.
* Terdapat **2 pointer basi** (*stale pointers*) yang awalnya juga berisi alamat blok pemain, tetapi **tidak ikut berubah** saat *Restart*.
* Timer *noise* tidak boleh mengubah blok pemain, base pointer, maupun pointer basi.

### C. Alur Pointer Scanner & Entri Pointer
* Pengguna mencari alamat `Coins` lewat *First Scan* / *Next Scan* seperti Fase 1.
* Fitur **Cari Pointer** (input heksadesimal) mencari alamat di RAM yang nilainya sama dengan alamat target.
* Pengguna membuat **Entri Pointer** (`base + offset`) yang menampilkan alamat hasil (*resolved address*) dan nilai *real-time*-nya.
* **Edit Value** dan **Freeze** pada entri pointer mengikuti alamat hasil dari pointer tersebut.

### D. Restart Game (Fase 2)
* Nilai game kembali ke awal (`Coins = 100`, `HP = 100`, `Gems = 5`) dan **blok data WAJIB berpindah** ke alamat baru.
* Base pointer (`0x004A1F00`) diperbarui ke alamat blok baru; 2 pointer basi tetap menunjuk alamat lama.
* **Entri pointer dan alamat biasa tetap tersimpan** (sehingga terlihat alamat biasa dan pointer basi menjadi basi, sementara entri pointer asli tetap sinkron).
* Hasil scan nilai dan hasil Cari Pointer dikosongkan.

### E. Visualisasi, Misi, & Hint
* **Visualisasi Panah:** Menampilkan panah dari base pointer ke blok data yang berpindah saat *Restart* (menghormati `prefers-reduced-motion`).
* **Misi 1:** Buat entri pointer `HP` dari base pointer asli (`0x004A1F00` + `0x4`), lalu aktifkan *Freeze*.
* **Misi 2:** Tekan *Restart*, lalu tekan `Kena Serangan`, dan pastikan `HP` tidak turun lewat entri pointer tersebut.
* **Hint Singkat:** Menjelaskan apa itu *pointer*, *offset*, dan mengapa *pointer basi* gagal setelah *Restart*.

### F. Tes Wajib Fase 2
* Blok pemain berpindah alamat saat *Restart*.
* Base pointer (`0x004A1F00`) ikut diperbarui, sedangkan 2 pointer basi tidak berubah.
* *Freeze* lewat entri pointer tetap berjalan setelah *Restart*.
* Syarat Misi 1 dan Misi 2 terpenuhi hanya dengan kondisi yang benar.
