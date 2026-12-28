# CYBERQUEST

**Learn. Play. Defend.** Website pembelajaran keselamatan siber untuk pelajar PSIS. Pelajar belajar melalui nota, kajian kes, kuiz, makmal, simulasi 3D dan permainan, sambil mengumpul XP, lencana dan syiling.

Website ini ada dalam **Bahasa Inggeris dan Bahasa Melayu**. Tukar bahasa dengan butang *English / Melayu* di bahagian atas menu.

## Kandungan

- [Jalankan website di komputer](#jalankan-website-di-komputer)
- [Tiga jenis pengguna](#tiga-jenis-pengguna)
- [Panduan pelajar](#panduan-pelajar)
- [Panduan pensyarah](#panduan-pensyarah)
- [Panduan pentadbir](#panduan-pentadbir)
- [Database Supabase](#database-supabase)
- [Ambil dan simpan versi baharu](#ambil-dan-simpan-versi-baharu)
- [Fail yang tidak boleh dimuat naik](#fail-yang-tidak-boleh-dimuat-naik)
- [Masalah biasa](#masalah-biasa)
- [Untuk pembangun](#untuk-pembangun)

## Jalankan website di komputer

**Yang diperlukan:** [Node.js](https://nodejs.org) versi 22.12 atau lebih baharu, [Git](https://git-scm.com), dan projek Supabase yang sudah disediakan.

Arahan di bawah untuk PowerShell di Windows. Di Mac atau Linux, guna `npm` dan bukan `npm.cmd`.

1. Ambil kod:

   ```bash
   git clone https://github.com/aishahzainiar/cyberquest-psis.git
   ```

   ```bash
   cd cyberquest-psis
   ```

2. Pasang bahan yang diperlukan (sekali sahaja, dan setiap kali `package.json` berubah):

   ```bash
   npm.cmd install
   ```

3. Buat satu fail bernama `.env` dalam folder projek, dengan dua baris ini. Nilainya ada dalam tetapan projek di Supabase.

   ```ini
   VITE_SUPABASE_URL=https://nama-projek.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=kunci_publishable_anda
   ```

   Guna kunci **publishable** sahaja. Jangan guna kunci **secret** atau **service_role**, kerana semua yang ada dalam website boleh dilihat oleh pengguna.

4. Jalankan website:

   ```bash
   npm.cmd run dev
   ```

5. Buka alamat selepas perkataan **Local**, biasanya `http://localhost:5173/`.

Untuk berhenti, tekan **Ctrl + C** dalam PowerShell.

**Cuba di telefon:** sambungkan telefon ke Wi-Fi yang sama, jalankan `npm.cmd run phone`, kemudian buka alamat **Network** di telefon. Pelayar akan memberi amaran kerana sijil keselamatan dibuat sendiri; ini biasa untuk ujian di Wi-Fi sendiri.

## Tiga jenis pengguna

| Pengguna | Cara mendapat akaun | Boleh buat apa |
| --- | --- | --- |
| **Student** (pelajar) | Daftar sendiri di **Join Now** | Belajar, bermain dan melihat kemajuan sendiri |
| **Lecturer** (pensyarah) | Daftar di **Join Now**, pilih *Lecturer* dan masukkan **Lecturer Code** daripada pentadbir | Urus kelas, kuiz, papan dan laporan kelas sendiri, serta cuba semua bahan pelajar |
| **Admin** (pentadbir) | Admin sedia ada menambahnya di **Manage Users**. Admin yang pertama: pemilik projek menukar `role` kepada `admin` dalam jadual `profiles` di Supabase | Urus semua pengguna, kelas dan kandungan |

Tiada sesiapa boleh mendaftar sendiri sebagai pentadbir.

## Panduan pelajar

1. **Daftar** di *Join Now* dengan nama penuh, nombor pelajar, e-mel dan kata laluan. Pastikan nama penuh betul, kerana nama itu muncul pada sijil.
2. **Sertai kelas:** di *My Dashboard*, masukkan kod kelas daripada pensyarah.
3. **Tekan *View My Class*** untuk membuka laluan pembelajaran.
4. **Siapkan setiap chapter mengikut turutan:** Pre-Survey, semua subtopik, Case Study, Chapter Quiz, kemudian Post-Survey. Survey hanya wajib apabila pentadbir sudah membukanya.

| Menu | Kegunaan |
| --- | --- |
| **Learning Hub** | Semua chapter, subtopik, kajian kes, kuiz dan Test Zone |
| **Class Boss** | Boss baharu setiap Isnin. XP seluruh kelas ialah serangan. Jika boss tewas, setiap pelajar dapat 20 XP |
| **Hero Shop** | Beli topi, jubah, bingkai dan haiwan untuk hero. Setiap XP juga bernilai satu syiling, dan membeli tidak mengurangkan XP |
| **Daily Missions** | Tiga misi kecil setiap hari untuk syiling. Satu misi sehari mengekalkan streak |
| **Mystery Chest** | Satu peti untuk setiap chapter yang siap, dan satu lagi setiap 7 hari streak |
| **3D Simulations, Quiz Games, Cyber Labs, Tool Simulator, Cyber Games** | Latihan. Makmal Tool Simulator dibuka oleh pensyarah |
| **Join Class Game** | Sertai permainan langsung dengan kod 6 digit |
| **Class Boards** | Papan nota kelas |
| **My Badges, Leaderboard, My Activity** | Lencana, kedudukan dalam kelas, serta tarikh dan masa setiap cubaan |
| **My Certificate** | Sijil PDF selepas semua chapter siap dalam kelas yang sama |

Ada soalan tentang website? Tekan **Ask BYTE** di bawah sebelah kanan.

## Panduan pensyarah

1. **Buat kelas** di *My Classes*. Tetapkan masa kelas dibuka dan ditutup jika perlu.
2. **Berikan kod kelas** kepada pelajar. Pelajar juga boleh ditambah sendiri dari halaman kelas.
3. **Buka makmal** di *Tool Simulator*. Semua makmal ini tertutup sehingga dibuka untuk kelas.
4. **Buat kuiz sendiri** di *My Quizzes*. Pilih *Play Live* untuk permainan dalam kelas, atau *Homework* dengan tarikh akhir.
5. **Buat papan nota** di *My Boards*, dan hantar tugasan atau mesej melalui *Inbox*.
6. **Lihat kemajuan** di *Reports*. Untuk simpan laporan sebagai PDF, pilih **Save as PDF** dalam tetingkap cetak.
7. **Pilih tahap Class Boss** di halaman *Class Boss*: mudah, biasa, sukar atau tiada boss.

Untuk pelajar yang mengulang, buat **kelas baharu** bagi sesi baharu. Mereka bermula semula dalam kelas itu, dan keputusan kelas lama tetap disimpan.

## Panduan pentadbir

| Menu | Kegunaan |
| --- | --- |
| **Manage Lecturers** | Tambah, edit dan padam pensyarah, tetapkan semula kata laluan, dan ambil atau tukar **Lecturer Code** |
| **Manage Classes** | Urus semua kelas |
| **Manage Users** | Lihat semua pengguna; tambah, edit dan padam pelajar, pensyarah dan admin, dan tetapkan semula kata laluan |
| **Manage Students** | Tambah, edit dan padam pelajar, tetapkan semula kata laluan, dan masukkan ke dalam kelas |
| **Content Manager** | Tambah, ubah, sembunyi atau padam nota, soalan, kajian kes, makmal dan permainan |
| **Analytics, Reports** | Keputusan semua kelas |
| **Research Surveys** | Tulis dan buka soalan pre-survey dan post-survey setiap chapter |

Berikan Lecturer Code kepada pensyarah sahaja. Jika kod itu tersebar, tekan **New Code**; kod lama terus tidak boleh digunakan.

## Database Supabase

Folder `supabase` mengandungi fungsi dan peraturan keselamatan database. Folder ini **bukan salinan penuh database**: jadual asas seperti `profiles`, `classes` dan `topics` dibuat terus di Supabase, manakala nota, soalan dan jawapan disimpan dalam fail berasingan yang tidak dimuat naik ke sini. Untuk memulakan database yang baharu, dapatkan bahan itu daripada pentadbir projek.

**Menjalankan satu fail SQL:** buka *SQL Editor* di Supabase, tampal keseluruhan isi fail, dan tekan **Run**. Semua fail boleh dijalankan lebih daripada sekali. Jika ada fail lain yang perlu dijalankan dahulu, mesej ralat akan menyebut namanya.

Turutan fail:

<!-- sql-order -->
1. `student_learning.sql`, `quiz.sql`, `xp_badges.sql`, `badge_points.sql`, `user_profile.sql`
2. `missions.sql`, `pop_quiz.sql`, `topic_order.sql`, `syllabus.sql`
3. `manage_students.sql`, `lecturer_dashboard.sql`, `leaderboard.sql`
4. `cyber_labs.sql`, `simulators.sql`, `sim_catalogue.sql`, `summit_game.sql`, `cyber_games.sql`, `arena_games.sql`, `quiz_games.sql`, `class_games.sql`
5. `content_admin.sql`, `translations.sql`, `notifications.sql`, `surveys.sql`
6. `self_registration.sql`, `lecturer_space.sql`, `staff_learning.sql`, `class_sessions.sql`
7. `tests.sql`, `reports.sql`, `class_boss.sql`, `hero_shop.sql`, `hero_rewards.sql`, `manage_users.sql`
<!-- /sql-order -->

**Selepas menjalankan semula fail lama** (kumpulan 1 hingga 5), jalankan semula kumpulan 6 dan 7 mengikut turutan. Fail lama membawa balik peraturan yang asal, dan fail dalam kumpulan itu mengemas kininya semula.

Projek Supabase percuma boleh berhenti sementara jika lama tidak digunakan. Hidupkan semula di dashboard Supabase.

## Ambil dan simpan versi baharu

Ambil versi terbaharu, dalam folder projek:

```bash
git pull origin main
```

Kemudian jalankan `npm.cmd run dev` semula, dan tekan **Ctrl + Shift + R** dalam pelayar. Jika versi itu ada fail SQL baharu, jalankan juga di Supabase.

Sebelum menyimpan perubahan ke GitHub, semak dahulu fail yang terlibat:

```bash
git status
```

Tambah fail satu demi satu dengan `git add nama-fail`. Elakkan `git add .` supaya fail peribadi tidak termuat naik.

## Fail yang tidak boleh dimuat naik

Repositori ini **public**: sesiapa sahaja boleh membacanya. Simpan fail berikut di luar folder projek, dan buat salinan di tempat peribadi:

- soalan, jawapan dan nota, termasuk fail SQL kandungan dan PDF semakan
- dokumen silibus
- senarai pelajar, laporan kelas dan sijil
- fail `.env`, kata laluan dan kunci rahsia

Jangan letak fail peribadi dalam folder `public`. Semua isi folder itu menjadi sebahagian daripada website.

## Masalah biasa

| Masalah | Penyelesaian |
| --- | --- |
| `npm` disekat dalam PowerShell | Guna `npm.cmd`, contohnya `npm.cmd run dev` |
| Perubahan tidak kelihatan | Pastikan alamat yang dibuka sama dengan alamat **Local** dalam PowerShell, kemudian tekan **Ctrl + Shift + R** |
| Alamat bertukar kepada 5174 | Website lama masih berjalan di tetingkap lain. Guna alamat baharu, atau tutup yang lama dengan **Ctrl + C** |
| Halaman kosong selepas dijalankan | Semak fail `.env`: nama fail, dua baris tetapan dan nilainya. Kemudian jalankan website semula |
| "This part is not in the database yet" | Jalankan fail SQL yang disebut dalam mesej itu di Supabase |
| `git pull` berhenti dengan "would be overwritten" | Ada fail anda yang sama nama dengan fail baharu. **Alihkan** fail itu ke luar folder projek, kemudian cuba semula |
| Tidak dapat mendaftar | Nombor pelajar atau nombor staf mungkin sudah digunakan. Semak di *Manage Students* atau *Manage Lecturers* |
| Pelajar tidak dapat membuka kelas | Semak masa buka dan tutup kelas di *My Classes* |

## Untuk pembangun

React 19, Vite, React Router, Supabase dan three.js.

| Lokasi | Isi |
| --- | --- |
| `src` | Halaman dan komponen |
| `src/lib` | Sambungan ke Supabase dan fungsi bersama |
| `src/lang/malay.txt` | Terjemahan antara muka, satu baris bagi setiap teks: `English => Melayu` |
| `src/byte` | Jawapan BYTE. BYTE tidak menggunakan perkhidmatan AI luar |
| `supabase` | Fungsi dan peraturan database |

| Arahan | Kegunaan |
| --- | --- |
| `npm run dev` | Jalankan website semasa membangun |
| `npm run build` | Bina website ke folder `dist` |
| `npm run preview` | Lihat hasil binaan |
| `npm run lint` | Semak kod |

XP, markah dan ganjaran dikira dalam database, bukan dalam pelayar.
