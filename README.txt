HidupKuMY - Fail Penuh Update
Versi app: 3.0.2
Tarikh zip: 26 Disember 2026

YANG BAHARU DALAM UPDATE INI
- Kad keputusan SPM dan Ulang SPM dipadatkan bagi muat satu page / satu skrin telefon.
- Butang bawah kad keputusan tidak terpotong dan nampak penuh.
- Kiraan A dibetulkan: A-, A dan A+ semua dikira sebagai A.
- App buka pada welcome page dahulu.
- Warna bahagian atas sama dengan header hijau gelap.
- Safe area iOS untuk notch, Dynamic Island dan home indicator.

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
