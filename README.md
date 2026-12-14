# Sawitku — Monitoring Kebun Plasma

Aplikasi web sederhana untuk mencatat modal awal, pemasukan hasil panen, biaya operasional, keuntungan bersih, dan pengembalian modal kebun sawit plasma.

## Menjalankan aplikasi

Buka `index.html` di browser modern. Aplikasi tidak memerlukan instalasi atau server.

## Menerbitkan ke GitHub Pages

1. Buat repositori GitHub baru, lalu unggah semua file proyek ini ke branch `main`.
2. Buka **Settings → Pages** di repositori dan pilih **GitHub Actions** sebagai sumber deploy.
3. Workflow `.github/workflows/deploy-pages.yml` akan menerbitkan situs setiap kali ada perubahan di branch `main`. Setelah workflow selesai, alamat situs tersedia di halaman **Settings → Pages**.
4. Buka alamat tersebut dari ponsel atau perangkat lain.

## Cara menggunakan

1. Pilih **Atur profil kebun** untuk mengisi nama kebun, total modal awal, luas lahan, dan tanggal investasi.
2. Pilih **Tambah pemasukan** untuk mencatat pemasukan hasil panen dan biaya operasional per bulan. Setiap bulan hanya memiliki satu catatan; menyimpan bulan yang sudah ada akan memperbaruinya.
3. Pantau keuntungan bersih, grafik arus kas, dan ROI di dashboard. Keuntungan bersih adalah total pemasukan dikurangi total biaya operasional; ROI adalah keuntungan bersih dibagi modal awal, dikali 100%.
4. Pilih **Ekspor Excel** untuk mengunduh file `.xlsx` berisi ringkasan investasi dan riwayat bulanan.

Data disimpan secara lokal di browser pada perangkat yang digunakan. GitHub Pages menerbitkan aplikasi, bukan menyimpan data pengguna, sehingga catatan tidak otomatis tersinkron ke perangkat lain; ekspor laporan secara berkala sebagai cadangan.
