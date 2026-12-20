import type { CaptionFontId, PaperTintId, PrintFrameId, PrintLayoutId, PrintLookId, StampId } from '../../../shared/printTemplates'

type Named<T extends string> = Record<T, string>

type StudioCopy = {
  title: string
  back: string
  boothLabel: string
  startEyebrow: string
  startHeading: string
  startHeadingEm: string
  startBody: string
  snapOne: string
  snapOneDetail: string
  snapStrip: string
  snapStripDetail: string
  fromRoll: string
  fromRollDetail: string
  privacy: string
  resumeTitle: string
  resumeBody: string
  resume: string
  startOver: string
  preview: string
  previewHint: string
  expand: string
  closeExpanded: string
  tabs: { photos: string; layout: string; frame: string; look: string; words: string }
  layouts: Named<PrintLayoutId>
  layoutDetails: Named<PrintLayoutId>
  frames: Named<PrintFrameId>
  papers: Named<PaperTintId>
  paperLabel: string
  picksLabel: string
  picks: { boarding: string; midnight: string; orchid: string; songket: string; scrapbook: string }
  looks: Named<PrintLookId>
  strength: string
  grain: string
  leak: string
  fonts: Named<CaptionFontId>
  fontLabel: string
  stamps: Named<StampId>
  stampLabel: string
  dateStamp: string
  caption: string
  captionPlaceholder: string
  captionIdeas: string
  captionChips: string[]
  signature: string
  signaturePlaceholder: string
  optional: string
  date: string
  chooseDate: string
  dayOne: string
  dayTwo: string
  checkingDates: string
  shot: string
  emptyShot: string
  selectedShot: string
  addPhoto: string
  takePhoto: string
  choosePhoto: string
  replace: string
  retake: string
  rotate: string
  resetCrop: string
  earlier: string
  later: string
  zoom: string
  cropHint: string
  keyboardCrop: string
  remaining: (count: number) => string
  loading: string
  rendering: string
  save: string
  saving: string
  send: string
  saved: string
  pressToSave: string
  download: string
  done: string
  uploadsClosed: string
  dateRequired: string
  errors: {
    loadError: string
    sizeError: string
    formatError: string
    batchError: string
    renderError: string
    exportError: string
    visibilityError: string
    dateChanged: string
    uploadsClosed: string
  }
  retry: string
  footer: string
}

const en: StudioCopy = {
  title: 'The wedding photo booth',
  back: 'Gallery',
  boothLabel: 'THE WEDDING PHOTO BOOTH',
  startEyebrow: 'ALEEM & NURULAIN',
  startHeading: 'Make your',
  startHeadingEm: 'Polaroid.',
  startBody: 'Take photos here or pick some you already took. Choose a frame, add a few words, then send it to the wedding wall or keep it.',
  snapOne: 'Snap a Polaroid',
  snapOneDetail: 'One photo · a timeless favourite',
  snapStrip: 'Photo strip',
  snapStripDetail: 'Four poses · a little film story',
  fromRoll: 'Choose from your photos',
  fromRollDetail: 'Use photos already on your phone',
  privacy: 'Made on your phone. Nothing is shared until you send it.',
  resumeTitle: 'Your print is still here',
  resumeBody: 'Pick up where you left off.',
  resume: 'Continue',
  startOver: 'Start a new one',
  preview: 'Your print',
  previewHint: 'Drag · pinch to zoom · double-tap to reset',
  expand: 'See your print larger',
  closeExpanded: 'Close large view',
  tabs: { photos: 'Photos', layout: 'Layout', frame: 'Frame', look: 'Look', words: 'Words' },
  layouts: { strip: 'Photo strip', grid: 'Four-frame', single: 'Polaroid', wide: 'Wide Polaroid' },
  layoutDetails: { strip: '4 photos', grid: '4 photos', single: '1 photo', wide: '1 photo · group shots' },
  frames: {
    ivory: 'Ivory vows', airmail: 'Love, airmail', boarding: 'Boarding pass', songket: 'Songket', midnight: 'Midnight gold',
    film: '35 mm film', clouds: 'Above the clouds', orchid: 'Orchid', jasmine: 'Jasmine', kraft: 'Kraft & washi',
  },
  papers: { ivory: 'Ivory', blush: 'Blush', sage: 'Sage', navy: 'Navy', black: 'Black' },
  paperLabel: 'Paper',
  picksLabel: 'Couple’s picks',
  picks: { boarding: 'First class', midnight: 'After dark', orchid: 'Garden party', songket: 'Songket gold', scrapbook: 'Scrapbook' },
  looks: { original: 'Natural', golden: 'Golden hour', warm: 'Warm film', soft: 'Soft glow', mono: 'Black & white', disposable: 'Disposable' },
  strength: 'Strength',
  grain: 'Film grain',
  leak: 'Light leak',
  fonts: { serif: 'Classic', hand: 'Handwritten', type: 'Typewriter' },
  fontLabel: 'Writing style',
  stamps: { none: 'None', plane: 'Paper plane', hearts: 'Hearts', postmark: 'Postmark', seal: 'Wax seal' },
  stampLabel: 'Stamp',
  dateStamp: 'Camera date stamp',
  caption: 'A few words',
  captionPlaceholder: 'Table 12, all together',
  captionIdeas: 'Ideas',
  captionChips: ['Best day ever', 'Selamat Pengantin Baru!', 'From SIN to forever', 'Happily ever after', 'With love from our table'],
  signature: 'Sign it',
  signaturePlaceholder: 'Faris & Hana',
  optional: 'optional',
  date: 'Wedding date',
  chooseDate: 'Choose a date',
  dayOne: '21 August 2027',
  dayTwo: '22 August 2027',
  checkingDates: 'Checking the wedding date…',
  shot: 'Photo',
  emptyShot: 'empty',
  selectedShot: 'Selected photo',
  addPhoto: 'Add a photo',
  takePhoto: 'Take a photo',
  choosePhoto: 'Choose a photo',
  replace: 'Replace',
  retake: 'Retake',
  rotate: 'Rotate',
  resetCrop: 'Reset',
  earlier: 'Move earlier',
  later: 'Move later',
  zoom: 'Zoom',
  cropHint: 'Drag the photo in the preview to move it. Pinch to zoom.',
  keyboardCrop: 'Use the arrow keys to move the selected photo.',
  remaining: (count) => count === 1 ? 'Add 1 more photo' : `Add ${count} more photos`,
  loading: 'Opening your photo…',
  rendering: 'Developing…',
  save: 'Save to phone',
  saving: 'Preparing…',
  send: 'Send to the wall',
  saved: 'Saved. Look in your downloads or photos.',
  pressToSave: 'Press and hold the print, then choose “Save to Photos”.',
  download: 'Download instead',
  done: 'Done',
  uploadsClosed: 'Sending is closed for this date. You can still save your print.',
  dateRequired: 'Choose the wedding date for your print.',
  errors: {
    loadError: 'This photo could not be opened. Try another one.',
    sizeError: 'Choose a photo smaller than 25 MB.',
    formatError: 'Choose a JPG, PNG, WebP or HEIC photo.',
    batchError: 'Choose up to four photos at a time.',
    renderError: 'The preview could not be prepared. Please try again.',
    exportError: 'Your print could not be saved. Please try again.',
    visibilityError: 'We couldn’t check the wedding date. Your photos and edits are safe. Please try again.',
    dateChanged: 'The wedding date changed. Check the date and try again. Your print is safe.',
    uploadsClosed: 'Sending is closed for this date. You can still save your print.',
  },
  retry: 'Try again',
  footer: 'A little piece of our forever.',
}

const ms: StudioCopy = {
  title: 'Ruang foto perkahwinan',
  back: 'Galeri',
  boothLabel: 'RUANG FOTO PERKAHWINAN',
  startEyebrow: 'ALEEM & NURULAIN',
  startHeading: 'Buat',
  startHeadingEm: 'Polaroid anda.',
  startBody: 'Ambil foto di sini atau pilih foto yang sudah ada. Pilih bingkai, tulis beberapa patah kata, kemudian hantar ke dinding perkahwinan atau simpan sendiri.',
  snapOne: 'Ambil satu Polaroid',
  snapOneDetail: 'Satu foto · kenangan abadi',
  snapStrip: 'Jalur foto',
  snapStripDetail: 'Empat gaya · kisah dalam jalur',
  fromRoll: 'Pilih daripada foto anda',
  fromRollDetail: 'Guna foto yang sudah ada dalam telefon',
  privacy: 'Dibuat pada telefon anda. Tiada apa dikongsi sehingga anda menghantarnya.',
  resumeTitle: 'Cetakan anda masih di sini',
  resumeBody: 'Sambung dari tempat anda berhenti.',
  resume: 'Sambung',
  startOver: 'Mula yang baharu',
  preview: 'Cetakan anda',
  previewHint: 'Seret · cubit untuk zum · ketik dua kali untuk set semula',
  expand: 'Lihat cetakan lebih besar',
  closeExpanded: 'Tutup paparan besar',
  tabs: { photos: 'Foto', layout: 'Susun atur', frame: 'Bingkai', look: 'Warna', words: 'Kata-kata' },
  layouts: { strip: 'Jalur foto', grid: 'Empat bingkai', single: 'Polaroid', wide: 'Polaroid lebar' },
  layoutDetails: { strip: '4 foto', grid: '4 foto', single: '1 foto', wide: '1 foto · foto berkumpulan' },
  frames: {
    ivory: 'Janji cinta', airmail: 'Kiriman kasih', boarding: 'Pas masuk', songket: 'Songket', midnight: 'Emas malam',
    film: 'Filem 35 mm', clouds: 'Di atas awan', orchid: 'Orkid', jasmine: 'Melur', kraft: 'Kraf & washi',
  },
  papers: { ivory: 'Gading', blush: 'Merah jambu', sage: 'Hijau sage', navy: 'Biru tua', black: 'Hitam' },
  paperLabel: 'Kertas',
  picksLabel: 'Pilihan pengantin',
  picks: { boarding: 'Kelas pertama', midnight: 'Malam syahdu', orchid: 'Taman bunga', songket: 'Songket emas', scrapbook: 'Buku skrap' },
  looks: { original: 'Asli', golden: 'Senja keemasan', warm: 'Filem hangat', soft: 'Lembut', mono: 'Hitam putih', disposable: 'Kamera pakai buang' },
  strength: 'Kekuatan',
  grain: 'Butiran filem',
  leak: 'Sinaran cahaya',
  fonts: { serif: 'Klasik', hand: 'Tulisan tangan', type: 'Mesin taip' },
  fontLabel: 'Gaya tulisan',
  stamps: { none: 'Tiada', plane: 'Kapal terbang kertas', hearts: 'Hati', postmark: 'Cap pos', seal: 'Mohor lilin' },
  stampLabel: 'Setem',
  dateStamp: 'Cap tarikh kamera',
  caption: 'Beberapa patah kata',
  captionPlaceholder: 'Meja 12, semua bersama',
  captionIdeas: 'Idea',
  captionChips: ['Selamat Pengantin Baru!', 'Semoga kekal ke jannah', 'Hari penuh bermakna', 'Dari SIN ke selamanya', 'Dengan kasih daripada kami'],
  signature: 'Tandatangan',
  signaturePlaceholder: 'Faris & Hana',
  optional: 'pilihan',
  date: 'Tarikh perkahwinan',
  chooseDate: 'Pilih tarikh',
  dayOne: '21 Ogos 2027',
  dayTwo: '22 Ogos 2027',
  checkingDates: 'Menyemak tarikh perkahwinan…',
  shot: 'Foto',
  emptyShot: 'kosong',
  selectedShot: 'Foto dipilih',
  addPhoto: 'Tambah foto',
  takePhoto: 'Ambil foto',
  choosePhoto: 'Pilih foto',
  replace: 'Ganti',
  retake: 'Ambil semula',
  rotate: 'Putar',
  resetCrop: 'Set semula',
  earlier: 'Alih ke hadapan',
  later: 'Alih ke belakang',
  zoom: 'Zum',
  cropHint: 'Seret foto dalam pratonton untuk mengalihkannya. Cubit untuk zum.',
  keyboardCrop: 'Gunakan kekunci anak panah untuk mengalihkan foto yang dipilih.',
  remaining: (count) => `Tambah ${count} lagi foto`,
  loading: 'Membuka foto anda…',
  rendering: 'Sedang dicuci…',
  save: 'Simpan ke telefon',
  saving: 'Menyediakan…',
  send: 'Hantar ke dinding',
  saved: 'Disimpan. Semak muat turun atau foto anda.',
  pressToSave: 'Tekan lama pada cetakan, kemudian pilih “Simpan ke Foto”.',
  download: 'Muat turun',
  done: 'Selesai',
  uploadsClosed: 'Penghantaran ditutup untuk tarikh ini. Anda masih boleh menyimpan cetakan anda.',
  dateRequired: 'Pilih tarikh perkahwinan untuk cetakan anda.',
  errors: {
    loadError: 'Foto ini tidak dapat dibuka. Cuba foto lain.',
    sizeError: 'Pilih foto yang lebih kecil daripada 25 MB.',
    formatError: 'Pilih foto JPG, PNG, WebP atau HEIC.',
    batchError: 'Pilih sehingga empat foto pada satu masa.',
    renderError: 'Pratonton tidak dapat disediakan. Sila cuba lagi.',
    exportError: 'Cetakan anda tidak dapat disimpan. Sila cuba lagi.',
    visibilityError: 'Tarikh perkahwinan tidak dapat disemak. Foto dan suntingan anda selamat. Sila cuba lagi.',
    dateChanged: 'Tarikh perkahwinan telah berubah. Semak tarikh dan cuba lagi. Cetakan anda selamat.',
    uploadsClosed: 'Penghantaran ditutup untuk tarikh ini. Anda masih boleh menyimpan cetakan anda.',
  },
  retry: 'Cuba lagi',
  footer: 'Secebis kenangan selamanya.',
}

export const polaroidCopy: Record<'en' | 'ms', StudioCopy> = { en, ms }
export type { StudioCopy }
