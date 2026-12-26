HidupKuMY - Fail Penuh Update
Versi app: 3.1.0
Tarikh zip: 26 Disember 2026

YANG BAHARU DALAM UPDATE INI
- Kad keputusan SPM dan Ulang SPM diringkaskan: ayat cerita maksimum 2 ayat pendek.
- Ringkasan keputusan jadi chip jelas, contoh: Gagal, Tiada sijil, 5/8 kredit, 0 A.
- Sebab sijil satu baris ringkas, contoh: Bahasa Melayu E, tak lulus. Sejarah C, lulus.
- Tajuk kad tidak bertindih dengan badge lagi, butang dipendekkan dan nampak penuh.
- Kad keputusan kekal muat satu page / satu skrin telefon.
- Pembaikan audit 18 bug dilaksanakan pada app: story pack beat/popup/arc disambungkan, anti-repetition, konteks ibu bapa/kawan/pasangan/anak/kucing, cooldown berkabung, nota kewangan berganda, dan kiraan ekonomi atas pendapatan efektif yang sama.
- App buka pada welcome page dahulu: Sambung Hidup atau Mula Hidup Baharu.
- Warna bahagian atas sama dengan header hijau gelap, safe area iOS dijaga.

ISI FOLDER
- index.html: app siap jalan, satu fail compiled.
- manifest.webmanifest: tetapan PWA.
- sw.js: service worker untuk cache dan offline asas.
- icons/: ikon 192, ikon 512 dan logo asal.
- src/: source penuh semasa, termasuk App.tsx, index.css, storyPack.ts, storyPack2.ts dan aset logo.

CARA JALAN
1. Upload isi folder HidupKuMY ke hosting statik seperti GitHub Pages, Netlify atau Cloudflare Pages.
2. Buka index.html melalui alamat https hosting tersebut.
3. Untuk test setempat, guna local server. Contoh: python -m http.server 8000, kemudian buka http://localhost:8000

NOTA SIMPANAN
Versi folder ini guna simpanan setempat dalam browser melalui localStorage. Simpanan dalam folder ini berasingan daripada simpanan app dalam Meta AI, jadi hidup lama dalam Meta AI tidak automatik berpindah ke folder ini.
Jangan bergantung pada buka terus melalui file:// untuk PWA dan simpanan yang stabil. Guna hosting https atau local server.

NOTA SOURCE
src/App.tsx ialah source semasa app. index.html ialah versi compiled yang siap dibuka tanpa build.
