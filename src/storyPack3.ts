/* Pek 3.3.0 — beat kontekstual + plot twist jalan raya.
   Beat dipilih ikut peringkat umur tepat dan keadaan hidup semasa
   (sekolah, bidang belajar, kerja, bisnes, belum kerja, tinggal
   dengan mak ayah atau sendiri, kahwin, anak, kesihatan, duit,
   bandar atau kampung). Orang yang disebut hanya orang yang memang
   wujud: {parent} {friend} {sibling} {spouse}. Jiran tidak dinamakan.
   Kesan hanya statistik dan hubungan — tiada tunai, sebab beat
   tahunan ditulis selepas kiraan kewangan tahun itu. */
export type CtxBeat = {id:string;cat:string;min:number;max:number;need:string;
  text:string;effCode?:string;rare?:boolean;money?:boolean};
type R=[string,string,number,number,string,string,(string|undefined)?,(string|undefined)?];
const beat=(r:R):CtxBeat=>({id:r[0],cat:r[1],min:r[2],max:r[3],need:r[4],text:r[5],
  effCode:r[6],rare:r[7]==="rare",money:r[7]==="money"});
const RAW:R[]=[
/* ===== 7–12 sekolah rendah ===== */
["cx7-kasut-sebelah","sekolah",7,9,"sekolah","Kasut sekolah kau hilang sebelah masa Pendidikan Jasmani dan satu kelas tolong cari. Rupanya kasut tu bawah bangku kantin, tempat kau tukar kasut pagi tadi. Kau balik kelas pakai kasut tu sambil kawan-kawan tepuk tangan macam kau jumpa harta.","bahagia+2"],
["cx7-bekal-tumpah","sekolah",7,10,"sekolah","Bekal kau tumpah dalam beg masa bas sekolah brek mengejut. Nasi dan lauk bersepah atas buku latihan, dan cikgu tolong lap beg kau di bilik guru sambil kata benda ni pernah jadi pada semua orang.","bahagia-1,disiplin+1"],
["cx7-pensel-pinjam","persahabatan",7,12,"friend","Pensel kau patah masa ujian ejaan dan {friend} hulur pensel simpanan dia tanpa cakap apa-apa. Lepas ujian kau pulangkan pensel tu siap asah tajam-tajam.","friend+3"],
["cx7-hujan-pagar","cuaca",7,12,"sekolah","Hujan lebat masa balik sekolah dan air longkang depan pagar naik sampai buku lali. Cikgu tahan budak-budak bawah pondok sampai hujan reda, dan kau tengok kasut putih semua orang jadi coklat sama rata.","bahagia+1"],
["cx7-blackout-rumah","keluarga",7,12,"parent","Elektrik rumah putus masa makan malam dan {parent} keluarkan lilin dalam laci. Korang makan dalam cahaya lilin dan bayang tangan atas dinding jadi persembahan lepas makan.","bahagia+3,parent+2"],
["cx7-kucing-parit","alam",7,12,"","Anak kucing kurus mengiau dalam parit kering tepi jalan balik sekolah. Kau dan dua kawan angkat dia keluar guna kotak, lepas tu jiran sebelah kata dia akan jaga kucing tu.","bahagia+3,reputasi+2"],
["cx7-gigi-longgar","kesihatan",7,10,"","Gigi depan kau goyang seminggu dan akhirnya cabut masa makan roti. Kau tunjuk gigi tu pada semua orang rumah macam trofi, lepas tu simpan dalam bekas kecil tepi katil.","bahagia+2"],
["cx7-salah-kelas","sekolah",7,9,"sekolah","Kau masuk kelas yang salah lepas rehat dan duduk dua minit sebelum perasan muka cikgu lain. Satu kelas gelak masa kau keluar, dan cikgu kelas sebelah kata tak apa, tahun lepas pun ada yang sesat.","bahagia+1"],
["cx7-main-tanah","alam",7,10,"kampung","Lepas hujan kau dan kawan-kawan buat empangan kecil dalam parit tepi rumah guna tanah dan daun. Empangan tu pecah tiga kali, kali keempat air lalu ikut laluan yang korang buat.","bahagia+3"],
["cx7-bas-rosak","pengangkutan",8,12,"sekolah","Bas sekolah rosak tepi jalan pagi ni dan semua budak turun tunggu bas ganti bawah pokok. Cikgu yang ikut bas tu bagi teka-teki sampai bas ganti sampai, jadi lambat pun tak terasa.","bahagia+2"],
["cx7-dompet-kantin","kebaikan",8,12,"sekolah","Dompet kecil tertinggal atas meja kantin sebelah tempat kau duduk. Kau serah pada makcik kantin, dan petangnya budak kelas sebelah datang kelas kau ucap terima kasih depan semua orang.","reputasi+3,bahagia+2"],
["cx7-berebut-bola","persahabatan",8,12,"friend","Kau dan {friend} berebut bola masa main petang sampai dua-dua jatuh atas rumput. Lepas tu korang gelak sebab bola tu sebenarnya dah bergolek jauh dari korang.","friend+3,bahagia+2"],
["cx7-kenduri-lorong","komuniti",7,12,"","Kenduri jiran satu lorong, kau kena tugas susun kerusi plastik dengan budak-budak lain. Lepas siap korang dapat air sirap dulu sebelum tetamu datang, rasa macam pekerja majlis betul.","bahagia+2,reputasi+1"],
["cx7-telefon-parent","teknologi",9,12,"parent","Kau guna telefon {parent} ambil gambar kucing jiran sampai galeri dia penuh gambar kucing yang sama dari sudut berbeza. {parent} kata simpan tiga je, yang lain padam sama-sama.","bahagia+2,parent+1"],
["cx7-pokok-tumbang","cuaca",8,12,"","Pokok besar tepi padang tumbang masa ribut petang dan dahan dia tutup separuh jalan kecil. Esoknya orang kawasan potong dahan tu sama-sama, dan budak-budak tengok dari jauh sambil pegang air kotak.","bahagia+1"],
["cx7-jiran-bising","komuniti",8,12,"","Jiran sebelah buat majlis sampai lewat malam dan bunyi muzik masuk bilik kau. Kau tertidur juga akhirnya, dan esok pagi jiran tu hantar kuih lebihan majlis ke rumah kau.","bahagia+1"],
["cx7-buku-koyak","sekolah",8,12,"sekolah","Buku teks kau koyak masa kawan tarik beg kau main-main. Dia minta maaf dan tolong tampal muka surat tu dengan pita pelekat sampai kemas, cikgu pun tak perasan.","disiplin+1,bahagia+1"],
["cx7-sepupu-datang","keluarga",7,12,"parent","Sepupu kau datang tidur rumah hujung minggu dan korang buat khemah guna selimut atas sofa. {parent} bagi korang makan dalam khemah tu sekali, lepas tu suruh kemas sebelum tidur.","bahagia+3"],
["cx7-malu-baca","sekolah",8,11,"sekolah","Cikgu suruh kau baca kuat-kuat depan kelas dan kau tersalah sebut perkataan panjang. Kawan sebelah betulkan perlahan-lahan, kau sambung sampai habis dan duduk dengan muka panas.","disiplin+2,bahagia+1"],
["cx7-bangga-lukisan","bakat",7,12,"sekolah","Lukisan kau cikgu tampal di papan belakang kelas tahun ni. Tiap kali lalu papan tu kau jalan perlahan sikit, pura-pura tengok lukisan orang lain.","bahagia+3,reputasi+1"],
["cx7-banjir-kilat-sekolah","cuaca",8,12,"sekolah","Banjir kilat naik depan sekolah masa hujan tengah hari dan kereta ibu bapa beratur panjang. Kau tunggu dalam dewan makan biskut yang cikgu agihkan sampai air surut.","bahagia+1"],
["cx7-barang-hilang-jumpa","kejadian",8,12,"sekolah","Botol air kegemaran kau hilang tiga hari dan kau dah reda. Hari keempat botol tu ada atas meja guru bertugas dengan pelekat nama kau yang dah separuh tanggal.","bahagia+3"],
["cx7-tolong-adik","keluarga",9,12,"sibling","{sibling} menangis sebab kerja rumah dia tak siap dan kau tolong ajar satu-satu sampai dia faham. Dia bagi kau gula-gula terakhir dalam poket dia sebagai upah.","bahagia+2"],
["cx7-pasar-malam-hujan","budaya",8,12,"parent","Pasar malam baru nak mula, hujan turun dan peniaga tutup gerai laju-laju. {parent} belikan kau keropok dari gerai yang masih buka, korang makan dalam kereta sambil tengok hujan.","bahagia+2,parent+2"],
/* ===== 13–17 sekolah menengah ===== */
["cx13-salah-mesej","teknologi",13,17,"friend","Kau tersilap hantar mesej yang patutnya untuk {friend} ke group kelas. Nasib baik mesej tu cuma pasal bekal, tapi group tu sakat kau seminggu dengan ayat yang sama.","bahagia+1,friend+1"],
["cx13-telefon-jatuh-longkang","teknologi",13,17,"","Telefon kau terjatuh tepi longkang masa hujan dan skrin dia gelap sekejap. Kau keringkan dalam beras semalaman ikut nasihat orang rumah, esoknya telefon tu hidup balik macam tak ada apa-apa.","bahagia+2,disiplin+1"],
["cx13-basikal-rantai","pengangkutan",13,17,"","Rantai basikal kau tercabut tengah jalan balik dari padang. Tangan kau hitam minyak betulkan sendiri tepi jalan, dan sampai rumah kau basuh tangan tiga kali baru hilang bau dia.","disiplin+2"],
["cx13-kawan-lama-mesej","persahabatan",14,17,"friend","Kawan sekolah rendah yang dah pindah bertahun dulu mesej kau tiba-tiba sebab jumpa gambar lama. Korang borak sampai tengah malam pasal cikgu dan kantin dulu, {friend} pun kau cerita benda ni esoknya.","bahagia+3"],
["cx13-malu-presentation","sekolah",13,17,"sekolah","Masa bentang depan kelas slaid kau tersangkut di muka surat yang salah. Kau tarik nafas, cerita guna ingatan sendiri, dan cikgu kata bahagian tu paling jelas dalam pembentangan korang.","reputasi+2,disiplin+2"],
["cx13-gotong-royong-sekolah","komuniti",13,17,"sekolah","Gotong-royong sekolah tahun ni kelas kau kena cuci longkang belakang kantin. Kerja paling kotor, tapi lepas siap cikgu belanja air dan kelas korang paling bising gelak masa rehat.","bahagia+2,reputasi+1"],
["cx13-blackout-belajar","kejadian",15,17,"parent","Elektrik putus masa kau tengah ulang kaji malam sebelum ujian. {parent} letak lampu suluh atas meja dan duduk sebelah baca surat khabar lama sampai elektrik hidup balik.","parent+3,disiplin+2"],
["cx13-kucing-sekolah","alam",13,17,"sekolah","Kucing kantin sekolah beranak bawah tangga blok dan budak-budak bergilir bagi makan. Pengawal sekolah buat kotak khas untuk dia, dan anak kucing tu jadi selebriti sekolah seminggu.","bahagia+3"],
["cx13-salah-faham-kawan","persahabatan",13,17,"friend","Salah faham kecil buat kau dan {friend} senyap dua hari. Bila akhirnya borak di kantin, rupanya dua-dua dengar cerita separuh dari orang lain.","friend+3,bahagia+1"],
["cx13-hujan-motor-kawan","pengangkutan",15,17,"friend","Hujan lebat masa kau tumpang {friend} balik dari kelas tambahan dan korang berteduh bawah jambatan dengan orang asing. Sampai rumah kasut kau penuh air, tapi korang gelak sepanjang jalan.","friend+3,bahagia+2"],
["cx13-dompet-bas","kebaikan",13,17,"","Dompet orang tertinggal atas kerusi bas sebelah kau. Kau bagi pada pemandu bas dan dia umumkan dalam bas, pemilik dompet tu berlari dari belakang bas ucap terima kasih.","reputasi+3,bahagia+2"],
["cx13-bosan-cuti","personaliti",13,16,"","Cuti sekolah tahun ni bosan betul sampai kau kemas laci dan jumpa buku conteng lama. Kau baca contengan sendiri dan gelak sorang-sorang dalam bilik.","bahagia+2"],
["cx13-rindu-kampung","keluarga",13,17,"parent","Kau teringat rumah kampung dan masakan orang tua di sana sampai telefon {parent} tanya bila nak balik. Hujung bulan korang balik juga, dan perjalanan jauh tu berbaloi masa pintu rumah kampung buka.","parent+3,bahagia+2"],
["cx13-pokok-sekolah-tumbang","cuaca",13,17,"sekolah","Dahan pokok besar dalam kawasan sekolah patah masa ribut dan jatuh atas tempat letak basikal. Nasib baik masa tu cuti, dan esoknya budak-budak ambil gambar dahan tu macam tempat pelancongan.","bahagia+1"],
["cx13-kerja-kedai-cuti","kerja",15,17,"sekolah","Cuti sekolah ni kau tolong susun barang di kedai runcit dekat rumah beberapa petang. Tuan kedai bagi kau air kotak dan ajar cara kira baki tanpa kalkulator.","disiplin+2,kepintaran+1"],
["cx13-telefon-hilang-sekolah","teknologi",13,17,"sekolah","Telefon kau hilang masa Pendidikan Jasmani dan perut kau rasa senak sepanjang hari. Rupanya telefon tu dalam beg kawan yang kau tumpang letak, dia pulangkan masa balik sekolah.","bahagia+2"],
["cx13-kenduri-tolong-dapur","komuniti",13,17,"","Kenduri jiran, kau kena tugas kupas bawang di dapur dengan makcik-makcik. Mata berair, tangan bau bawang, tapi borak dapur kenduri rupanya paling seronok dalam majlis.","bahagia+2,reputasi+1"],
["cx13-bangga-pasukan","bakat",13,17,"sekolah","Pasukan sekolah kau menang perlawanan yang semua orang sangka kalah. Balik dalam bas korang nyanyi sampai pemandu bas pun senyum tengok cermin.","bahagia+4,reputasi+2"],
["cx13-jiran-karaoke","komuniti",13,17,"","Jiran sebelah karaoke sampai tengah malam dan lagu dia kau hafal sebab ulang tiga kali. Esoknya kau tegur dia elok-elok, dia minta maaf dan bagi kau kuih.","bahagia+1,reputasi+1"],
["cx13-banjir-jalan-sekolah","cuaca",13,17,"banjir","Air banjir naik di jalan utama masa musim tengkujuh dan sekolah tutup dua hari. Kau tolong orang rumah angkat barang ke tempat tinggi, lepas tu duduk atas tangga tengok air lalu depan rumah.","disiplin+2"],
["cx13-tersilap-bas","pengangkutan",13,15,"sekolah","Kau naik bas yang salah masa balik sekolah dan perasan bila jalan dah tak kenal. Pemandu bas turunkan kau di perhentian seterusnya dan tunjuk bas yang betul, kau sampai rumah lambat sejam.","disiplin+1,bahagia-1"],
["cx13-kawan-pinjam-buku","persahabatan",13,17,"friend","{friend} pinjam buku nota kau dan pulangkan siap dengan nota kecil terima kasih terselit dalam buku. Nota tu kau simpan dalam beg sampai sekarang.","friend+3,bahagia+2"],
["cx13-makanan-kantin-viral","sekolah",13,17,"sekolah","Gerai kantin sekolah buat menu baharu dan beratur dia panjang sampai tangga. Kau dan kawan-kawan beratur juga semata-mata nak rasa, lepas tu putuskan menu lama lagi sedap.","bahagia+2"],
["cx13-ribut-atap","cuaca",13,17,"parent","Ribut petang buat atap zink rumah jiran berbunyi kuat dan pokok pisang belakang rumah tumbang. {parent} ajak kau tengok dari tingkap, lepas hujan reda korang tolong jiran alihkan dahan yang jatuh.","parent+2,bahagia+1"],
/* ===== 18–25 mula dewasa ===== */
["cx18-bilik-sewa-bocor","tempat",18,25,"sewa","Paip bilik sewa kau bocor tengah malam dan air menitik atas lantai. Kau letak baldi, mesej tuan rumah, dan tidur dengar bunyi titis sampai pagi.","disiplin+1,bahagia-1"],
["cx18-masak-pertama-sendiri","pencapaian",18,25,"tinggal-sendiri","Kau masak lauk sendiri di dapur rumah sewa dan rasanya menjadi juga akhirnya. Kau ambil gambar pinggan tu hantar pada orang rumah, bangga macam chef.","bahagia+3,disiplin+1"],
["cx18-tinggal-mak-ayah-kerja","keluarga",18,25,"tinggal-mak-ayah","Tinggal dengan {parent} masa dah kerja ada untungnya — masakan rumah dan baju berlipat, tapi kau kena jawab soalan balik pukul berapa tiap kali keluar malam.","parent+2,bahagia+1"],
["cx18-belajar-bidang-susah","sekolah",18,25,"belajar-bidang","Subjek paling susah dalam bidang {bidang} akhirnya kau faham lepas tiga malam ulang kaji dengan kawan sekuliah. Masa pensyarah tanya dalam kelas, tangan kau naik dulu.","kepintaran+3,bahagia+2"],
["cx18-belajar-kawan-nota","persahabatan",18,24,"belajar","Minggu peperiksaan, kawan sekuliah kongsi nota dan makanan dalam perpustakaan sampai pengawal tegur suruh balik. Nota dia ada contengan lucu tepi muka surat yang buat kau ingat isi dia.","bahagia+2,kepintaran+1"],
["cx18-kerja-pertama-salah","kerja",18,25,"kerja","Kau buat silap di tempat kerja dan pelanggan perasan dulu sebelum bos. Kau mengaku terus terang dan betulkan, bos kata orang yang mengaku silap senang dia percaya.","reputasi+2,disiplin+2"],
["cx18-belum-kerja-temuduga","kerja",18,26,"belum-kerja","Temuduga kali ni kau jawab dengan tenang walaupun dalam hati berdebar. Balik rumah kau tak tahu dapat ke tak, tapi kau bangga sebab kali ni kau tak sangkut tengah ayat.","disiplin+2,bahagia+1"],
["cx18-freelance-projek-kecil","kerja",18,28,"freelance","Projek kecil yang kau ambil sambil cari kerja tetap siap dan pelanggan puas hati. Dia kata akan cadangkan nama kau pada kawan dia, dan ayat tu buat kau semangat cari peluang seterusnya.","reputasi+2,bahagia+2"],
["cx18-bisnes-viral","kerja",19,30,"bisnes","Gambar produk perniagaan kau orang kongsi ramai-ramai dalam group kawasan dan tempahan masuk tak berhenti dua hari. Kau dan orang yang tolong kau bungkus barang sampai lewat malam, penat tapi berbaloi.","bahagia+4,reputasi+3"],
["cx18-bisnes-tipu-pembekal","kerja",19,30,"bisnes","Pembekal baharu yang janji harga murah hilang lepas kau bayar deposit kecil. Sakit hati, tapi lepas ni kau semak betul-betul sebelum bayar sesiapa, dan pembekal lama kau tolong carikan stok ganti.","disiplin+2,bahagia-2"],
["cx18-majikan-tutup","kerja",19,30,"kerja","Tempat kerja kau umumkan cawangan ni akan tutup hujung tahun. Rakan sekerja semua senyap masa bos cakap, lepas tu korang tolong-menolong cari kerja baharu sama-sama.","bahagia-2,disiplin+2"],
["cx18-tawaran-kerja-jauh","kerja",20,28,"kerja","Ada tawaran kerja jauh dari {state} dengan gaji lebih sikit. Kau fikir seminggu, bincang dengan orang rapat, dan keputusan kau buat dengan kepala yang jelas kali ni.","kepintaran+1,disiplin+2"],
["cx18-telefon-dicuri","kejadian",18,30,"","Telefon kau dicuri masa dalam kesesakan pasar malam. Seminggu tanpa telefon buat kau rasa pelik — orang kena cari kau cara lama, dan kau hafal balik nombor penting atas kertas.","bahagia-2,disiplin+1"],
["cx18-dompet-pulang","kebaikan",18,30,"","Dompet tebal tertinggal atas kerusi kedai makan sebelah meja kau dan kau kejar pemilik dia sampai tempat letak kereta. Dia terkejut, semak dompet, lepas tu paksa kau terima belanja makan.","reputasi+3,bahagia+3"],
["cx18-kawan-lama-peluang","persahabatan",20,28,"friend","{friend} yang lama tak jumpa mesej bawa peluang kerja sambilan yang sesuai dengan kau. Korang lepak mamak dulu borak benda lain, peluang tu jadi alasan untuk rapat balik.","friend+3,bahagia+2"],
["cx18-kawan-pinjam-hilang","persahabatan",20,28,"friend","Kenalan lama pinjam duit sikit dan lepas tu mesej kau tak berbalas berminggu-minggu. {friend} kata lupakan je, tapi kau belajar tetapkan batas lepas ni walaupun dengan orang lama.","disiplin+2,bahagia-2"],
["cx18-salah-hantar-mesej-bos","teknologi",19,28,"kerja","Mesej yang patutnya untuk kawan kau tersilap hantar pada bos. Nasib baik isi dia cuma pasal makan tengah hari, bos balas dengan emoji gelak dan kau lega separuh mati.","bahagia+1"],
["cx18-blackout-sewa","kejadian",18,28,"sewa","Elektrik rumah sewa putus masa semua orang tengah masak malam. Rakan serumah keluarkan lampu telefon dan korang makan sama-sama di ruang tamu gelap sambil borak benda yang tak pernah borak.","bahagia+2"],
["cx18-banjir-bilik","cuaca",18,28,"banjir","Air banjir kilat masuk bilik sewa kau sampai buku lali masa hujan lebat petang. Kau angkat beg dan kasut ke atas katil, lepas air surut kau mop lantai dengan rakan serumah sampai malam.","disiplin+2,bahagia-1"],
["cx18-motor-rantai-putus","pengangkutan",18,28,"motor","Rantai motor kau putus tepi jalan masa balik kerja dan bengkel paling dekat tutup dah. Orang lalu-lalang tolong tolak motor kau ke kedai makan, kau tunggu situ sampai kawan datang ambil.","bahagia-1,disiplin+1"],
["cx18-kereta-bateri","pengangkutan",20,28,"kereta","Bateri kereta kau kong pagi Isnin dan jiran sebelah tolong jump-start tanpa banyak soal. Petang tu kau hantar kuih ke rumah dia sebagai terima kasih.","reputasi+1,bahagia+2"],
["cx18-duit-ketat-hujung-bulan","kewangan",18,28,"duit-ketat","Hujung bulan ni duit ketat betul dan kau masak sendiri tiap malam minggu ni. Peliknya masakan sendiri tu sedap juga, dan kau simpan resipi murah yang menjadi dalam nota telefon.","disiplin+3,bahagia+1","money"],
["cx18-duit-lega-simpan","kewangan",20,28,"duit-lega","Simpanan kau akhirnya cukup untuk benda yang lama kau tangguh. Kau tak beli terus pun — kau tengok angka tu lama-lama dan rasa tenang sebab ada pilihan sekarang.","bahagia+3,disiplin+1","money"],
["cx18-bekas-terserempak","cinta",21,28,"pernah-kahwin","Di kedai buku kau terserempak bekas pasangan yang dah lama tak jumpa. Korang borak lima minit yang sopan pasal kerja dan hidup masing-masing, lepas tu kau balik dengan rasa lega yang pelik.","bahagia+1"],
["cx18-kucing-jalanan-ikut","alam",18,28,"","Kucing jalanan ikut kau dari kedai runcit sampai depan pintu rumah. Kau bagi dia makan tepi pintu, dan sejak hari tu dia tunggu tempat sama tiap petang.","bahagia+3"],
["cx18-jiran-bising-sewa","komuniti",18,28,"sewa","Jiran sebelah pasang muzik kuat pukul satu pagi dan esok kau ada urusan awal. Kau ketuk pintu cakap elok-elok, dia minta maaf dan lepas tu selalu tegur kau dulu bila jumpa.","reputasi+2,bahagia+1"],
["cx18-sakit-tiba-tiba","kesihatan",18,28,"sihat-rendah","Badan kau tumbang demam teruk dua hari dan semua rancangan minggu tu batal. Orang rapat hantar bubur dan ubat, kau baring tengok siling fikir betapa nikmatnya sihat.","kesihatan+1,bahagia-1"],
["cx18-gotong-royong-taman","komuniti",18,28,"bandar","Gotong-royong taman perumahan tahun ni kau kena tugas cat bangku dan tanam pokok kecil. Budak-budak kawasan tolong siram, dan petang tu semua orang makan bihun bawah khemah.","reputasi+2,bahagia+2"],
/* ===== 26–40 bina hidup ===== */
["cx26-pasangan-masak-penat","cinta",26,40,"spouse","Kau balik penat dan {spouse} dah masak lauk kegemaran kau tanpa bagitahu dulu. Bau masakan sambut kau di pintu, penat hari tu cair sikit-sikit.","bahagia+3"],
["cx26-anak-demam-malam","anak",26,40,"anak","Anak demam dan tidur atas dada kau sepanjang malam. Kau tak bergerak takut dia terjaga, tangan lenguh pun kau tahan sampai pagi.","bahagia+1,kesihatan-1"],
["cx26-anak-tadika-pintu","anak",26,40,"anak-kecil","Anak kau mula tadika dan pegang tangan kau kuat-kuat di pintu kelas. Cikgu pujuk dengan mainan, kau lambai sampai dia hilang masuk kelas, lepas tu kau duduk dalam kereta sekejap sebelum jalan.","bahagia+2"],
["cx26-anak-soalan-susah","anak",27,42,"anak-sekolah","Anak kau tanya kenapa orang tua kena pergi masa makan malam. Meja jadi senyap, kau jawab perlahan ikut umur dia, dan dia angguk lepas tu sambung makan.","bahagia+2,kepintaran+1"],
["cx26-kerja-naik-tanggung","kerja",26,40,"kerja","Kau diberi jaga orang baharu di tempat kerja tahun ni. Masa ajar dia, kau teringat diri kau dulu yang takut nak tanya soalan, jadi kau jawab soalan dia semua sekali.","reputasi+2,bahagia+2"],
["cx26-majikan-buang-orang","kerja",26,45,"kerja","Tempat kerja kau buang beberapa orang tahun ni sebab pesanan makin kurang. Suasana pejabat senyap berminggu-minggu, dan kau mula kemas resume senyap-senyap walaupun kerja kau masih ada.","bahagia-2,disiplin+2"],
["cx26-bisnes-pelanggan-tetap","kerja",26,45,"bisnes","Pelanggan tetap perniagaan kau bawa kawan-kawan dia datang dan kata tempat ni dia percaya. Ayat tu kau ingat masa hari jualan perlahan, sebab reputasi dibina orang macam dia.","reputasi+3,bahagia+2"],
["cx26-bisnes-pekerja-berhenti","kerja",26,45,"bisnes","Orang yang tolong perniagaan kau berhenti tiba-tiba dan kau kena buat semua sendiri seminggu. Penatnya lain macam, tapi kau belajar semua bahagian kerja yang selama ni kau serah pada orang.","disiplin+2,kesihatan-1"],
["cx26-belum-kerja-kawan-ajak","kerja",26,40,"belum-kerja","Kawan lama ajak kau tolong projek dia hujung minggu sementara kau cari kerja tetap. Kerja tu kecil je, tapi keluar rumah dan ada jadual buat kepala kau ringan sikit.","bahagia+2,disiplin+1"],
["cx26-freelance-klien-lambat","kerja",26,40,"freelance","Klien projek sambilan kau lambat bayar sampai kau kena ingatkan tiga kali. Bila duit masuk juga akhirnya, kau tetapkan peraturan deposit dulu untuk projek seterusnya.","disiplin+2,bahagia-1"],
["cx26-rumah-bocor-besar","tempat",26,45,"rumah","Bumbung rumah bocor masa hujan lebat dan air menitik tepat atas katil. Kau letak baldi dan tidur di sofa malam tu, esoknya tukang baiki jumpa punca dia dan betulkan.","disiplin+1,bahagia-1"],
["cx26-sewa-tuan-rumah-baik","tempat",26,40,"sewa","Tuan rumah datang baiki paip bocor dan borak pasal kawasan ni masa dulu. Kau buat air untuk dia dan dengar cerita lama sampai paip siap.","bahagia+2"],
["cx26-tinggal-mak-ayah-duit-dapur","keluarga",26,32,"tinggal-mak-ayah","Kau mula bagi duit dapur tetap pada {parent} tiap bulan walaupun masih tinggal rumah yang sama. {parent} kata tak payah, tapi dia simpan duit tu dalam sampul khas.","parent+3,disiplin+2"],
["cx26-kawan-lama-kenduri","persahabatan",28,42,"friend","Di kenduri kau jumpa {friend} yang dah lama tak lepak sebab masing-masing sibuk. Korang duduk meja belakang borak sampai majlis nak habis, janji jumpa lagi yang kali ni korang tepati.","friend+4,bahagia+3"],
["cx26-telefon-retak-kerja","teknologi",26,42,"kerja","Telefon kau jatuh masa turun tangga tempat kerja dan skrin dia retak di bucu. Kau tampal pelindung baharu dan pakai juga, retak tu jadi pengingat jangan pegang telefon masa turun tangga.","disiplin+1"],
["cx26-banjir-rumah-angkat","cuaca",26,48,"banjir","Air banjir masuk rumah sampai paras betis dan kau angkat dokumen serta barang elektrik ke atas meja. Jiran-jiran tolong satu sama lain, lepas air surut lorong korang penuh lumpur dan orang keluar mop sama-sama.","disiplin+2,reputasi+2"],
["cx26-blackout-kenduri","komuniti",26,48,"","Elektrik putus masa kenduri yang kau tolong anjurkan dan tetamu tengah ramai. Lampu kecemasan dan lampu telefon keluar, majlis jalan terus dan tetamu kata kenduri ni paling diingati sebab gelap dia.","reputasi+3,bahagia+2"],
["cx26-jatuh-kerja-fizikal","kesihatan",26,50,"kerja-fizikal","Kau terjatuh masa buat kerja fizikal dan buku lali kau bengkak teruk. Doktor suruh rehat beberapa hari, dan rakan sekerja cover bahagian kau tanpa banyak soal.","kesihatan-2,bahagia-1"],
["cx26-dapur-api-kecil","kejadian",26,48,"dapur-rumah","Kuali atas dapur berasap teruk masa kau leka jawab telefon dan api kecil naik tepi kuali. Kau tutup api dan alihkan kuali dengan kain basah, jantung berdegup lama lepas tu dan kau janji tak tinggal dapur lagi.","disiplin+2,bahagia-1"],
["cx26-sungai-piknik","alam",26,45,"pantai","Keluarga berkelah tepi sungai dan budak-budak main air di tempat cetek sambil orang dewasa tengok dari tikar. Kau duduk tepi air rendam kaki, lama tak rasa tenang macam tu.","bahagia+3"],
["cx26-duit-ketat-anak","kewangan",27,42,"duit-ketat","Belanja sekolah dan dapur naik serentak bulan ni dan kau duduk kira satu-satu di meja makan. Angka dia ketat, tapi lepas susun semula korang nampak mana boleh potong tanpa anak terasa.","disiplin+3","money"],
["cx26-bujang-rumah-sendiri","tempat",27,40,"bujang","Orang tanya bila nak kahwin, kau tunjuk pokok dan kucing yang kau jaga elok-elok di rumah sendiri. Hidup bujang kau bukan kosong, jadualnya je kau yang susun.","bahagia+2"],
["cx26-pasangan-gaduh-baik","cinta",26,42,"spouse","Kau dan {spouse} bergaduh pasal benda kecil sebab dua-dua penat, rumah senyap lepas tu. Kau minta maaf dulu walaupun rasa kau betul separuh, dia pun lembut dan korang makan sama-sama.","bahagia+3,disiplin+1"],
["cx26-anak-hilang-pasar","anak",27,42,"anak-sekolah","Anak kau hilang dari pandangan seminit di pasar malam dan jantung kau berhenti sekejap. Rupanya dia berhenti tengok gerai mainan dua langkah belakang, kau pegang tangan dia kuat-kuat lepas tu.","bahagia-1,disiplin+1"],
["cx26-kucing-beranak-porch","alam",26,48,"rumah","Kucing yang selalu datang makan di porch rumah kau beranak dalam kotak kasut lama. Anak-anak dia kau tengok dari jauh, dan jiran sebelah kata dia nak ambil seekor bila dah besar sikit.","bahagia+3"],
["cx26-pokok-tumbang-jalan","cuaca",26,48,"kampung","Pokok besar tumbang tutup jalan kampung masa ribut petang. Orang kampung keluar bawa parang dan gergaji, sejam kemudian jalan boleh lalu sebelah dan semua orang minum teh di warung tepi jalan.","reputasi+2,bahagia+1"],
["cx26-salah-mesej-group-keluarga","teknologi",26,42,"parent","Mesej yang patutnya untuk kawan kau tersilap masuk group keluarga. {parent} balas dengan tanda soal, kau terangkan cepat-cepat dan group tu gelak seminggu.","bahagia+1,parent+1"],
["cx26-tawaran-jauh-keluarga","kerja",28,42,"kerja","Tawaran kerja jauh datang masa hidup kau dah mula tetap di {state}. Kau bincang lama dengan orang rapat sebelum jawab, sebab keputusan kali ni bukan pasal gaji je.","kepintaran+1,disiplin+2"],
/* ===== 41–60 pertengahan hidup ===== */
["cx41-anak-remaja-pintu","anak",41,58,"anak-remaja","Anak remaja kau tutup pintu bilik lebih kerap sekarang. Kau ketuk, tanya khabar, dan belajar hormat ruang dia walaupun rindu borak lama masa dia kecil.","bahagia+1,disiplin+1"],
["cx41-anak-kerja-pertama","anak",42,60,"anak-dewasa","Anak kau dapat kerja pertama dan belanja kau makan dengan gaji dia. Kau order yang murah juga, perangai tu rupanya turun-temurun dan dia perasan sambil gelak.","bahagia+4"],
["cx41-pasangan-jalan-pagi","cinta",41,60,"spouse","Kau dan {spouse} mula jalan pagi sama-sama hujung minggu. Boraknya pasal anak, pokok, dan apa nak masak tengah hari, perlahan-lahan tapi tetap.","bahagia+3,kesihatan+1"],
["cx41-parent-uzur-singgah","keluarga",41,60,"parent","Kau singgah rumah {parent} lebih kerap tahun ni, bawa makanan dan betulkan lampu yang rosak. Duduk borak sampai dia mengantuk jadi rutin yang kau jaga betul-betul.","parent+4,bahagia+2"],
["cx41-kerja-orang-lama","kerja",41,59,"kerja","Di tempat kerja kau sekarang orang yang dirujuk bila benda sangkut. Orang baharu tanya, kau jawab sambil teringat siapa yang ajar kau dulu.","reputasi+3,bahagia+2"],
["cx41-majikan-tutup-cawangan","kerja",41,59,"kerja","Cawangan tempat kerja kau diumumkan tutup dan orang lama semua kena pilih pindah atau berhenti. Kau fikir lama pasal umur dan jarak, keputusan kau buat lepas bincang dengan keluarga.","bahagia-2,disiplin+2"],
["cx41-bisnes-viral-tua","kerja",41,59,"bisnes","Perniagaan kau tiba-tiba orang sebut-sebut dalam group kawasan dan pelanggan baharu datang cari kedai kau. Kau tambah kerusi dan meja, tapi kekalkan cara lama yang pelanggan tetap suka.","bahagia+3,reputasi+3"],
["cx41-kawan-sakit-ziarah","persahabatan",42,60,"friend","{friend} kurang sihat tahun ni dan kau ziarah bawa buah. Korang borak pasal zaman muda sampai dia gelak dan batuk sekali, lepas tu dia kata jangan risau sangat.","friend+4,bahagia+1"],
["cx41-lutut-bunyi","kesihatan",45,60,"","Lutut kau berbunyi masa naik tangga dan kau gelak sorang-sorang. Lepas tu kau mula buat senaman ringan depan televisyen tiap pagi sebelum orang lain bangun.","kesihatan+2,bahagia+1"],
["cx41-rumah-sunyi-anak-besar","tempat",45,60,"rumah","Rumah terasa sunyi sikit sekarang anak-anak makin besar dan jarang ada di rumah. Kau duduk di beranda petang-petang dengar bunyi kawasan sendiri, sunyi yang lain macam rasanya.","bahagia+1"],
["cx41-kebun-belakang","alam",41,60,"kampung","Kebun kecil belakang rumah jadi tempat kau hilang sejam tiap pagi. Cili, serai dan daun sup semua kau petik sendiri untuk masak, hasil lebih kau agih pada jiran.","bahagia+3,kesihatan+1"],
["cx41-jiran-uzur-teh","komuniti",42,60,"","Jiran sebelah makin uzur dan kau mula singgah bawa teh petang-petang. Dia cerita kisah kawasan ni masa jalan pun belum bertar, kau dengar sampai teh sejuk.","reputasi+2,bahagia+2"],
["cx41-telefon-anak-ajar","teknologi",43,60,"anak-dewasa","Anak ajar kau guna aplikasi baharu dalam telefon dan kau catat langkah dia atas kertas. Seminggu kemudian kau guna sendiri tanpa tanya, anak terkejut tengok.","kepintaran+2,bahagia+2"],
["cx41-banjir-angkat-barang","cuaca",41,60,"banjir","Musim tengkujuh tahun ni air naik depan rumah dan kau angkat barang ke tempat tinggi dengan jiran-jiran sampai malam. Esoknya lorong korang gotong-royong cuci lumpur sama-sama.","disiplin+2,reputasi+2"],
["cx41-blackout-majlis","komuniti",41,60,"","Elektrik satu lorong putus masa majlis keluarga tengah meriah. Semua orang keluarkan lampu telefon, majlis jalan terus dalam cahaya kecil-kecil tu dan gambar malam tu jadi paling cantik.","bahagia+3"],
["cx41-jatuh-tangga-rumah","kesihatan",45,62,"rumah","Kau tersilap langkah turun tangga rumah dan pinggang kau sakit seminggu. Lepas tu kau pasang pemegang besi tepi tangga, benda yang lama kau tangguh.","kesihatan-1,disiplin+2"],
["cx41-dompet-pasar","kebaikan",41,60,"","Dompet orang jatuh depan kau di pasar dan kau kejar dia sampai hujung lorong. Dia pegang tangan kau ucap terima kasih berkali-kali, penjual sebelah senyum tengok.","reputasi+3,bahagia+3"],
["cx41-kawan-lama-kenduri","persahabatan",43,60,"friend","Di kenduri kau jumpa kawan yang dah berpuluh tahun tak nampak dan {friend} pun ada sekali. Muka berubah, gelak dia sebijik macam dulu, korang bertukar nombor sebelum balik.","friend+3,bahagia+3"],
["cx41-duit-lega-anak","kewangan",43,58,"duit-lega","Simpanan kau akhirnya cukup untuk tolong anak mula hidup dia tanpa kau sesak sendiri. Kau bagi dengan syarat dia catat dan rancang, bukan sebab kau nak balik duit tu.","bahagia+3,disiplin+1","money"],
["cx41-sakit-amaran-doktor","kesihatan",42,60,"sihat-rendah","Doktor kata angka kesihatan kau kena jaga betul-betul mulai sekarang, ayat dia lembut tapi maksudnya jelas. Kau ubah makan dan jalan tiap pagi, bulan depan angka tu turun sikit.","kesihatan+3,disiplin+2"],
/* ===== 61+ usia emas ===== */
["cx61-jalan-pagi-taman","kesihatan",61,90,"","Jalan pagi di taman jadi acara tetap kau dan kawan-kawan taman dah hafal laluan kau. Bila kau tak datang sehari, esoknya tiga orang tanya kau pergi mana.","bahagia+3,kesihatan+1"],
["cx61-pasangan-teh-beranda","cinta",61,92,"spouse","Petang-petang kau dan {spouse} minum teh di beranda tengok orang lalu. Borak sikit-sikit, senyap pun selesa, itu pun satu bentuk bahagia yang lama dibina.","bahagia+3"],
["cx61-bujang-rutin","tempat",61,90,"bujang","Rutin kau kemas sekarang, pasar pagi, pokok siram, radio buka. Jiran-jiran tahu kalau langsir kau tak buka pagi, mereka akan ketuk pintu tanya khabar.","bahagia+2,reputasi+1"],
["cx61-cucu-video","keluarga",61,90,"anak-dewasa","Anak telefon video dan cucu lambai dari skrin sambil tunjuk lukisan dia. Kau lambai balik lama-lama walaupun panggilan dah nak habis.","bahagia+4"],
["cx61-masak-anak-cucu","keluarga",61,88,"anak-dewasa","Bila anak cucu balik, kau masak lauk kegemaran mereka dari pagi. Dapur bising, meja penuh, hati kau paling penuh masa semua orang makan.","bahagia+4"],
["cx61-kebun-pencen","alam",61,88,"kampung","Kebun kau sekarang jadi tempat kau habiskan pagi. Hasilnya tak banyak, tapi cukup untuk agih pada jiran sebelah menyebelah dan borak tepi pagar.","bahagia+3,kesihatan+1"],
["cx61-klinik-rutin","kesihatan",62,92,"","Temujanji klinik jadi rutin yang kau dah hafal, nombor giliran, kerusi kegemaran, jururawat yang kenal nama kau. Balik klinik kau singgah pasar beli buah untuk seminggu.","disiplin+1,bahagia+1"],
["cx61-gambar-lama","ingatan",63,92,"","Kau kemas album gambar lama dan jumpa gambar masa muda yang kau lupa wujud. Kau tunjuk pada anak dan cerita siapa orang dalam gambar tu satu-satu.","bahagia+3"],
["cx61-radio-lagu-lama","ingatan",61,90,"","Lagu lama di radio buat kau nyanyi perlahan sambil lipat kain. Liriknya kau masih hafal semua, pelik betul ingatan ni simpan benda yang lama.","bahagia+3"],
["cx61-pasar-kenal","komuniti",61,88,"","Penjual di pasar dah tahu pesanan kau dan simpan yang elok-elok untuk kau. Kau borak pasal harga dan cucu dia sekali sebelum balik.","bahagia+2,reputasi+1"],
["cx61-kawan-taman-catur","persahabatan",61,88,"friend","{friend} ajak main catur bawah pokok taman tiap petang. Korang kalah menang bergilir, boraknya lebih penting dari permainan tu sendiri.","friend+3,bahagia+3"],
["cx61-beranda-hujan","cuaca",61,95,"","Hujan petang turun dan kau duduk di beranda dengan air panas. Bunyi hujan atas bumbung jadi muzik petang kau, dan kucing jiran berteduh bawah kerusi kau.","bahagia+3"],
["cx61-blackout-lilin","kejadian",61,90,"","Elektrik putus malam ni dan kau keluarkan lilin yang memang kau simpan dalam laci. Jiran sebelah ketuk pintu tanya kau okay tak, korang borak tepi pagar dalam gelap sampai elektrik hidup balik.","bahagia+2,reputasi+1"],
["cx61-pokok-jiran-cantas","komuniti",61,88,"rumah","Dahan pokok kau masuk halaman jiran dan daunnya jatuh atas kereta dia. Korang cantas sama-sama hujung minggu, lepas siap minum teh dan dia bagi kau buah dari pokok dia pula.","reputasi+2,bahagia+2"],
["cx61-telefon-cucu-ajar","teknologi",61,88,"anak-dewasa","Cucu ajar kau hantar gambar guna telefon dan kau hantar gambar pokok kau pada anak. Anak balas dengan gambar cucu, telefon tu jadi jambatan keluarga korang.","bahagia+3,kepintaran+1"],
["cx61-kucing-beranda","alam",61,92,"","Kucing jiran sekarang tidur di beranda kau tiap petang macam rumah dia sendiri. Kau letak bekas air tepi kerusi, dan dia bangun gesel kaki kau masa kau keluar.","bahagia+3"],
];
export const CONTEXT_BEATS:CtxBeat[]=RAW.map(beat);

/* ===== Plot twist jalan raya =====
   Kemalangan hanya bila watak memang berada di jalan tahun itu:
   kerja penghantar atau pemandu, motor atau kereta sendiri,
   berbasikal atau berjalan kaki masa remaja, naik bas ke sekolah,
   tempat belajar atau tempat kerja, urusan harian orang dewasa.
   Bayi dan kanak-kanak kecil di rumah: tiada pendedahan langsung.
   Kanak-kanak sekolah: nyaris kena dan cedera ringan sahaja. */
export type RoadCtx={age:number;jobTitle:string|null;hasMotor:boolean;hasCar:boolean;
  studying:boolean;working:boolean;business:boolean;retired:boolean;
  health:number;rain:boolean;physicalJob:boolean};
export type RoadExposure={mode:string;prob:number;fatalShare:number;
  seriousShare:number;disabilityShare:number};
export function roadExposure(c:RoadCtx):RoadExposure|null {
  const job=String(c.jobTitle||"");
  let base:RoadExposure|null=null;
  if (c.age<7) return null;
  if (c.age<=12) base={mode:"bas-sekolah",prob:0.0016,fatalShare:0,seriousShare:0.01,disabilityShare:0};
  else if (c.age<=17) base={mode:"basikal-jalan",prob:0.0032,fatalShare:0.005,seriousShare:0.05,disabilityShare:0.004};
  else if (/rider|penghantar/i.test(job)&&!c.retired)
    base={mode:"rider",prob:0.028,fatalShare:0.035,seriousShare:0.13,disabilityShare:0.025};
  else if (/pemandu/i.test(job)&&!c.retired)
    base={mode:"pemandu",prob:0.018,fatalShare:0.02,seriousShare:0.11,disabilityShare:0.02};
  else if (c.hasMotor&&c.age<75)
    base={mode:"motor",prob:c.age>=61?0.007:0.014,fatalShare:0.025,seriousShare:0.12,disabilityShare:0.022};
  else if (c.hasCar&&c.age<80)
    base={mode:"kereta",prob:c.age>=61?0.006:0.010,fatalShare:0.012,seriousShare:0.09,disabilityShare:0.015};
  else if (c.business&&!c.retired)
    base={mode:"urusan-bisnes",prob:0.008,fatalShare:0.01,seriousShare:0.08,disabilityShare:0.012};
  else if ((c.working||c.studying)&&!c.retired)
    base={mode:"bas-kerja",prob:0.004,fatalShare:0.006,seriousShare:0.06,disabilityShare:0.008};
  else if (c.age>=61)
    base={mode:"jalan-pagi",prob:0.0022,fatalShare:0.01,seriousShare:0.08,disabilityShare:0.015};
  else if (c.age>=18)
    base={mode:"jalan-urusan",prob:0.0026,fatalShare:0.006,seriousShare:0.06,disabilityShare:0.008};
  if (!base) return null;
  let prob=base.prob;
  if (c.rain) prob*=1.35;                 /* hujan lebat, jalan licin */
  if (c.physicalJob) prob*=1.2;           /* penat selepas kerja fizikal */
  const frail=c.health<35?1.5:c.health<55?1.2:1;
  return {...base,prob,
    fatalShare:Math.min(0.09,base.fatalShare*frail*(c.rain?1.3:1)),
    seriousShare:Math.min(0.3,base.seriousShare*frail),
    disabilityShare:Math.min(0.08,base.disabilityShare*frail)};
}
export type RoadOutcome="nyaris"|"ringan"|"parah"|"upaya"|"mati";
export function roadOutcome(exp:RoadExposure,roll:number):RoadOutcome {
  if (roll<exp.fatalShare) return "mati";
  if (roll<exp.fatalShare+exp.disabilityShare) return "upaya";
  if (roll<exp.fatalShare+exp.disabilityShare+exp.seriousShare) return "parah";
  if (roll<exp.fatalShare+exp.disabilityShare+exp.seriousShare+0.30) return "ringan";
  return "nyaris";
}
