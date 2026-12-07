// Interface language for the public pages: Thai, English, Simplified Chinese.
// Choice order: ?lang= in the URL, the visitor's saved choice, the browser language, Thai.
// Content fields come in _th (the original/primary text), _en and _zh; pick() falls back
// between them so a missing translation never leaves a blank.

export const LANGS = [
  { code: 'th', label: 'ไทย', html: 'th' },
  { code: 'en', label: 'EN', html: 'en' },
  { code: 'zh', label: '中文', html: 'zh-Hans' }
];
const CODES = LANGS.map((l) => l.code);
const KEY = 'gallery.lang';

function detect() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (CODES.includes(q)) {
      try { localStorage.setItem(KEY, q); } catch { /* storage may be blocked */ }
      return q;
    }
  } catch { /* ignore */ }
  try {
    const saved = localStorage.getItem(KEY);
    if (CODES.includes(saved)) return saved;
  } catch { /* ignore */ }
  for (const l of navigator.languages || [navigator.language || '']) {
    const c = String(l).toLowerCase();
    if (c.startsWith('th')) return 'th';
    if (c.startsWith('zh')) return 'zh';
    if (c.startsWith('en')) return 'en';
  }
  return 'th';
}

export const lang = detect();
export const locale = LANGS.find((l) => l.code === lang).html;

const FALLBACK = { th: ['th', 'en', 'zh'], en: ['en', 'th', 'zh'], zh: ['zh', 'en', 'th'] };

// pick(work, 'title') -> work.title_zh || work.title_en || work.title_th (for zh), and so on.
export function pick(obj, base) {
  if (!obj) return '';
  for (const c of FALLBACK[lang]) {
    const v = obj[`${base}_${c}`];
    if (v) return v;
  }
  return '';
}

// Text in the visitor's language only when it differs from the main one (for a second line).
export function pickOther(obj, base) {
  const main = pick(obj, base);
  const alt = lang === 'th' ? obj[`${base}_en`] : obj[`${base}_th`];
  return alt && alt !== main ? alt : '';
}

const D = {
  th: {
    siteName: 'หอศิลป์ออนไลน์', skip: 'ข้ามไปเนื้อหา', skipWorks: 'ข้ามไปที่ผลงาน', loading: 'กำลังโหลด…', language: 'ภาษา',
    navNow: 'กำลังจัดแสดง', navCall: 'เปิดรับผลงาน', navPast: 'นิทรรศการที่ผ่านมา', navStaff: 'สำหรับผู้จัด', mainMenu: 'เมนูหลัก',
    lobbyHeadline: 'หอศิลป์ที่เปิดทุกนิทรรศการไว้ในที่เดียว',
    lobbyLead: 'เลือกชมนิทรรศการที่กำลังจัดแสดง ส่งผลงานเข้าร่วมงานที่เปิดรับ หรือย้อนดูนิทรรศการที่ผ่านมา',
    nowTitle: 'กำลังจัดแสดงและเปิดรับผลงาน', pastTitle: 'นิทรรศการที่ผ่านมา',
    noNow: 'ยังไม่มีนิทรรศการที่กำลังจัด', noPast: 'ยังไม่มีนิทรรศการในคลัง',
    openCall: 'เปิดรับผลงาน', callEnded: 'ปิดรับผลงานแล้ว', callUpcoming: 'เปิดรับผลงาน {d}', nWorks: '{n} ผลงาน', nArtists: '{n} ศิลปิน', nEndorsed: 'ผ่านผู้ทรงคุณวุฒิ {n}',
    exNav: 'เมนูนิทรรศการ', works: 'ผลงาน', submit: 'ส่งผลงาน', submitCta: 'ส่งผลงานเข้าร่วม', untilDate: 'รับผลงานถึง {d}',
    filters: 'ตัวกรองผลงาน', show: 'แสดงผลงาน', all: 'ทั้งหมด', endorsedFilter: 'ผ่านผู้ทรงคุณวุฒิ',
    category: 'กลุ่มงาน', allCategories: 'ทุกกลุ่มงาน', allTechniques: 'ทุกเทคนิค', allCountries: 'ทุกประเทศ', noCountry: 'ไม่ระบุประเทศ', country: 'ประเทศ', clearFilters: 'ล้างตัวกรอง',
    techniqueDetail: 'รายละเอียดเทคนิค', techniqueDetailEn: 'รายละเอียดเทคนิค (ภาษาอังกฤษ)', techniqueDetailPh: 'เช่น บนผ้าใบ, ผสมทองคำเปลว', pickTechnique: '— เลือกเทคนิค —', errTechniquePick: 'กรุณาเลือกเทคนิคของผลงานชิ้นที่ {n}',
     search: 'ค้นหาชื่อผลงานหรือศิลปิน',
    noMatch: 'ไม่พบผลงานตามเงื่อนไข', noWorks: 'ยังไม่มีผลงานจัดแสดง', by: '{title} โดย {artist}',
    notFoundEx: 'ไม่พบนิทรรศการ', backGallery: 'กลับหอศิลป์', backGalleryArrow: '← กลับหอศิลป์',
    notFoundWork: 'ไม่พบผลงาน', backExhibition: 'กลับนิทรรศการ', zoom: 'ภาพขยาย',
    artist: 'ศิลปิน', technique: 'เทคนิค', size: 'ขนาด', year: 'ปีที่สร้าง', affiliation: 'สังกัด', concept: 'แนวคิด',
    watchVideo: 'ชมวิดีโอผลงาน', prev: 'ก่อนหน้า', next: 'ถัดไป', pager: 'ผลงานก่อนหน้าและถัดไป',
    // submit form
    submitTitle: 'ส่งผลงาน: {title}', backTo: '← {title}', maxWorks: 'ส่งได้ไม่เกิน <strong>{n}</strong> ผลงานต่อคน', closesAt: 'ปิดรับ <strong>{d}</strong>',
    categoriesLine: 'กลุ่มงาน: {list}', fileNote: 'ภาพผลงานเป็น JPG, PNG หรือ WebP ไฟล์ที่ใหญ่กว่า 10 MB ระบบจะย่อให้อัตโนมัติโดยคงความละเอียดสำหรับพิมพ์',
    artistInfo: 'ข้อมูลศิลปิน', fullName: 'ชื่อ-นามสกุล', nameEn: 'ชื่อ-นามสกุล (ภาษาอังกฤษ)', nameZh: 'ชื่อ-นามสกุล (ภาษาจีน)',
    academicTitle: 'ตำแหน่งทางวิชาการ / คำนำหน้า', academicPh: 'เช่น ผศ., อาจารย์', affiliationField: 'สังกัด / สถาบัน',
    email: 'อีเมล', emailHint: 'ไม่บังคับ · ใช้ติดต่อกลับ ไม่แสดงต่อสาธารณะ', phone: 'โทรศัพท์', notPublic: 'ไม่แสดงต่อสาธารณะ', nationality: 'สัญชาติ', pickCountry: '— เลือกสัญชาติ —', errNationality: 'กรุณาเลือกสัญชาติ',
    bio: 'ประวัติโดยย่อ', bioEn: 'ประวัติโดยย่อ (ภาษาอังกฤษ)', bioZh: 'ประวัติโดยย่อ (ภาษาจีน)',
    translations: 'ภาษาอังกฤษและภาษาจีน (ไม่บังคับ)', avatar: 'รูปศิลปิน (ไม่บังคับ)', tapPhoto: 'แตะเพื่อเลือกรูป',
    workN: 'ผลงานชิ้นที่', image: 'ภาพผลงาน', tapImage: 'แตะเพื่อเลือกไฟล์ภาพ (JPG, PNG หรือ WebP)',
    imageHint: 'ใช้ไฟล์ความละเอียดสูงสำหรับพิมพ์สูจิบัตร ด้านยาวอย่างน้อย 3,000 พิกเซล',
    pickCategory: '— เลือกกลุ่มงาน —', subtype: 'ประเภท', pickSubtype: '— เลือกประเภท —',
    videoUrl: 'ลิงก์วิดีโอ', videoHint: 'ใส่ลิงก์ YouTube, Vimeo หรือ Google Drive ที่เปิดให้ทุกคนดูได้ และอัปโหลดภาพนิ่งจากวิดีโอเป็นภาพผลงาน',
    title: 'ชื่อผลงาน', titleEn: 'ชื่อผลงาน (ภาษาอังกฤษ)', titleZh: 'ชื่อผลงาน (ภาษาจีน)',
    techniqueReq: 'เทคนิค', techniquePh: 'เช่น สีน้ำมันบนผ้าใบ', techniqueEn: 'เทคนิค (ภาษาอังกฤษ)', techniqueZh: 'เทคนิค (ภาษาจีน)',
    sizePh: 'เช่น 80 × 120 ซม.', yearPh: 'เช่น 2569', conceptEn: 'แนวคิด (ภาษาอังกฤษ)', conceptZh: 'แนวคิด (ภาษาจีน)',
    removeWork: 'ลบผลงานชิ้นนี้', addWork: '+ เพิ่มผลงานอีกชิ้น', consent: 'การยินยอม',
    consentText: 'ข้าพเจ้ายืนยันว่าเป็นเจ้าของผลงาน และยินยอมให้ผู้จัดเผยแพร่ภาพและข้อมูลผลงานในนิทรรศการออนไลน์และสูจิบัตร',
    send: 'ส่งผลงาน', sending: 'กำลังส่ง…', doneTitle: 'ส่งผลงานเรียบร้อย', backToEx: 'กลับหน้านิทรรศการ',
    doneText: 'ขอบคุณ {name} ระบบได้รับผลงาน {n} ชิ้นแล้ว ผลงานจะแสดงในนิทรรศการหลังภัณฑารักษ์ตรวจคัดเลือก',
    preparing: 'กำลังเตรียมไฟล์…', uploading: 'กำลังอัปโหลด…', uploadingResized: 'กำลังอัปโหลด (ย่อเป็น {w}×{h} px)…',
    uploaded: 'อัปโหลดแล้ว · แตะเพื่อเปลี่ยนรูป', uploadedResized: 'อัปโหลดแล้ว (ระบบย่อเหลือ {mb} MB) · แตะเพื่อเปลี่ยนรูป',
    uploadFailed: 'อัปโหลดไม่สำเร็จ แตะเพื่อลองใหม่', progress: 'ความคืบหน้า', chosenImage: 'ภาพที่เลือก',
    errHuman: 'กรุณายืนยันว่าไม่ใช่โปรแกรมอัตโนมัติก่อน', errName: 'กรุณากรอกชื่อ-นามสกุล', errEmail: 'อีเมลไม่ถูกต้อง (ถ้าไม่มีให้เว้นว่าง)',
    errBusy: 'ผลงานชิ้นที่ {n} ยังอัปโหลดไม่เสร็จ', errImage: 'กรุณาอัปโหลดภาพผลงานชิ้นที่ {n}',
    errTitle: 'กรุณากรอกชื่อผลงานชิ้นที่ {n}', errTechnique: 'กรุณากรอกเทคนิคของผลงานชิ้นที่ {n}',
    errNameEn: 'กรุณากรอกชื่อ-นามสกุลภาษาอังกฤษ', errTitleEn: 'กรุณากรอกชื่อผลงานภาษาอังกฤษของผลงานชิ้นที่ {n}', errTechniqueEn: 'กรุณากรอกเทคนิคภาษาอังกฤษของผลงานชิ้นที่ {n}',
    errConcept: 'กรุณากรอกแนวคิดของผลงานชิ้นที่ {n}', errConceptEn: 'กรุณากรอกแนวคิดภาษาอังกฤษของผลงานชิ้นที่ {n}',
    translationsArtist: 'ประวัติภาษาอังกฤษ และภาษาจีน (ไม่บังคับ)', translationsWork: 'ภาษาจีน (ไม่บังคับ)',
    errCategory: 'กรุณาเลือกกลุ่มงานของผลงานชิ้นที่ {n}', errSubtype: 'กรุณาเลือกประเภทของผลงานชิ้นที่ {n}',
    errVideo: 'กรุณาใส่ลิงก์วิดีโอ (https://…) ของผลงานชิ้นที่ {n}', errWait: 'รอให้อัปโหลดรูปเสร็จก่อน', errConsent: 'กรุณายืนยันการยินยอม',
    errFileType: 'รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP', errFileBig: 'ไฟล์ใหญ่เกิน 80 MB กรุณาลดขนาดก่อนส่ง', errNoFile: 'กรุณาเลือกไฟล์รูป',
    closedReason: 'ขณะนี้ไม่เปิดรับผลงาน',
    // review
    reviewTitle: 'พิจารณาผลงาน', reviewer: 'ผู้ทรงคุณวุฒิ: {name}', onlyTodo: 'แสดงเฉพาะที่ยังไม่พิจารณา', allWorks: 'ผลงานทั้งหมด',
    reviewedCount: 'พิจารณาแล้ว {done} จาก {total} ผลงาน', workOf: 'ผลงานที่ {i} / {n}', conceptOfWork: 'แนวคิดของผลงาน',
    decision: 'ผลการพิจารณา', approve: 'อนุมัติ', reject: 'ไม่อนุมัติ', abstain: 'งดพิจารณา',
    abstainHint: '"งดพิจารณา" ใช้เมื่อมีส่วนได้ส่วนเสีย เช่น เป็นผลงานของลูกศิษย์หรือคนในครอบครัว',
    comment: 'ความเห็น (ไม่บังคับ)', saveComment: 'บันทึกความเห็น', commentSaved: 'บันทึกความเห็นแล้ว', pickFirst: 'กรุณาเลือกผลการพิจารณาก่อนบันทึกความเห็น',
    rule: 'ผลงานที่ได้รับอนุมัติ {k} ใน {n} เสียง จะได้ badge "{badge}"', editUntil: 'แก้ไขผลได้จนถึง <strong>{d}</strong>',
    notOpen: 'ขณะนี้ยังไม่เปิดหรือปิดการพิจารณาแล้ว ดูผลงานได้แต่บันทึกผลไม่ได้', noReviewWorks: 'ยังไม่มีผลงานให้พิจารณา',
    linkBroken: 'เปิดลิงก์ไม่ได้', askCurator: 'กรุณาติดต่อภัณฑารักษ์เพื่อขอลิงก์ใหม่',
    navHow: 'วิธีส่งผลงาน',
    howTitle: 'ส่งผลงานได้ใน 3 ขั้นตอน',
    howLead: 'ไม่ต้องสมัครสมาชิก รูปใหญ่ส่งได้เลย ระบบย่อไฟล์ให้อัตโนมัติ',
    step1t: 'เลือกนิทรรศการที่เปิดรับ',
    step1b: 'อ่านรายละเอียด กลุ่มงาน และวันปิดรับ เลือกภาษาที่ถนัดได้ทั้งไทย อังกฤษ และจีน',
    step2t: 'กรอกข้อมูลและอัปโหลดรูป',
    step2b: 'ข้อมูลศิลปิน สัญชาติ และผลงานตามจำนวนที่นิทรรศการกำหนด วิดีโออาร์ตใส่ลิงก์วิดีโอได้',
    step3t: 'คัดกรองและคัดเลือก',
    step3b: 'ภัณฑารักษ์คัดกรองขึ้นจัดแสดง แล้วผู้ทรงคุณวุฒิพิจารณา ผลงานที่ผ่านเกณฑ์ได้รับ badge',
    archiveLead: 'ชมผลงานย้อนหลังได้ตลอด',
    closesOn: 'ปิดรับ {d}',
    maxPer: 'ส่งได้สูงสุด',
    nCats: '{n} กลุ่ม',
    onView: 'กำลังจัดแสดง',
    viewExhibition: 'ดูนิทรรศการ',
    worksLabel: 'ผลงาน',
    sortBy: 'เรียงลำดับ',
    sortOrder: 'ตามลำดับนิทรรศการ',
    sortArtist: 'ชื่อศิลปิน',
    sortTitle: 'ชื่อผลงาน',
    copyright: 'ภาพผลงานสงวนลิขสิทธิ์โดยศิลปิน',
    figHint: 'แตะภาพเพื่อดูขนาดเต็ม · ใช้ปุ่มลูกศรซ้าย/ขวาเพื่อเลื่อนดูผลงาน',
    figHintTouch: 'แตะภาพเพื่อดูขนาดเต็ม · ใช้ปุ่ม ก่อนหน้า / ถัดไป ด้านล่างเพื่อดูผลงานอื่น',
    exhibitionLabel: 'นิทรรศการ',
    submitTo: 'ส่งผลงานเข้าร่วม',
    stepConfirm: 'ยืนยันและส่ง',
    nOfMax: '{n} จาก {max} ชิ้น',
    addWorkLeft: '+ เพิ่มผลงานอีกชิ้น (ส่งได้อีก {n} ชิ้น)',
    acceptingNow: 'กำลังเปิดรับผลงาน',
    closesLabel: 'ปิดรับ',
    atTime: 'เวลา {time} (เวลาประเทศไทย)',
    rulesTitle: 'กติกาโดยย่อ',
    ruleMax: 'ส่งได้ไม่เกิน {n} ผลงานต่อคน',
    ruleScreen: 'ผลงานขึ้นแสดงหลังภัณฑารักษ์คัดกรอง',
    facultyNote: 'ฟอร์มสำหรับ{group} กรุณากรอกประวัติและส่งผลงานด้วยตนเอง ไม่ต้องผ่านการคัดเลือก ผลงานจะแสดงบนเว็บไซต์เมื่อเปิดนิทรรศการ',
    ruleBadge: 'ผ่านผู้ทรงคุณวุฒิ {k} ใน {n} เสียง ได้รับ "{badge}"',
    subtypeOf: 'ประเภทของ {cat}',
    heroCta: 'ชมนิทรรศการ',
    heroPrev: 'ผลงานก่อนหน้า', heroNext: 'ผลงานถัดไป', heroGoto: 'ไปที่ผลงานที่ {n}', heroFrom: 'จากนิทรรศการ {name}',
    heroPos: 'ผลงานที่ {n} จาก {total}', heroSubmit: 'ส่งผลงาน', enterRoom: 'เข้าชมห้องนี้', navWs: 'เวิร์กช็อป / กิจกรรม', wsLead: 'งานที่คัดเลือกศิลปินเข้าร่วม ผลงานจะขึ้นจัดแสดงเมื่อถึงวันเปิดนิทรรศการ', wsPhase_call: 'เปิดรับสมัคร', wsPhase_selecting: 'กำลังคัดเลือกศิลปิน', wsPhase_signing: 'ศิลปินที่ได้รับคัดเลือกกำลังตอบรับ', wsPhase_during: 'ระหว่างเวิร์กช็อป', wsPhase_after: 'เตรียมจัดแสดงผลงาน', wsDates: 'เวิร์กช็อป {d}', wsApply: 'สมัครเข้าร่วม', wsMore: 'รายละเอียด', wsTag: 'เวิร์กช็อป', posterOf: 'โปสเตอร์ {name}', callsTitle: 'เปิดรับผลงาน {n} รายการ',
    callsLead: 'ส่งได้โดยไม่ต้องสมัครสมาชิก ผลงานขึ้นแสดงหลังภัณฑารักษ์คัดกรอง', daysLeft: 'เหลือ {n} วัน', closesToday: 'ปิดรับวันนี้',
    heroPause: 'หยุดสไลด์ผลงาน', heroPlay: 'เล่นสไลด์ผลงาน', pcStatWorks: 'ผลงานจัดแสดงอยู่', pcStatRooms: 'นิทรรศการ', pcStatCalls: 'งานเปิดรับผลงาน',
    pcSite: 'เว็บไซต์หน่วยงาน', pcHowTitle: 'ผลงานเดินทางจากศิลปินถึงผนังหอศิลป์', pcHow1T: 'ส่งผลงาน', pcHow1: 'ศิลปินกรอกฟอร์มและอัปโหลดภาพ ไม่ต้องสมัครสมาชิก',
    pcHow2T: 'ภัณฑารักษ์คัดกรอง', pcHow2: 'ตรวจข้อมูลและภาพ เลือกผลงานที่ขึ้นแสดง', pcHow3T: 'คณะผู้ทรงคุณวุฒิ', pcHow3: 'ผู้ทรงคุณวุฒิ 3 ใน 5 ท่านเห็นชอบ ผลงานได้รับตราสัญลักษณ์',
    pcHow4T: 'จัดแสดง 3 ภาษา', pcHow4: 'ไทย อังกฤษ จีน พร้อมป้ายผลงานพิมพ์ติดผนังได้',
    callSubmit: 'ส่งผลงานเข้างานนี้', sentSoFar: 'ส่งแล้ว {n} ผลงาน', wallEmpty: 'ผนังนี้ยังว่าง ผลงานแรกจะขึ้นหลังภัณฑารักษ์คัดกรอง',
    footContact: 'ติดต่อ',
    footFollow: 'ติดตาม',
    footExhibitions: 'นิทรรศการ',
    footWebsite: 'เว็บไซต์หน่วยงาน',
    errGeneric: 'เกิดข้อผิดพลาด',
    // Acceptance page (ลงนามตอบรับ)
    acTitle: 'แบบตอบรับเข้าร่วมโครงการ',
    acCode: 'รหัสเข้าหน้าลงนาม',
    acCodeHint: 'กรุณาใส่รหัสที่ได้รับพร้อมจดหมายเชิญ',
    acCodeGo: 'ต่อไป',
    acCodeWrong: 'รหัสไม่ถูกต้อง กรุณาตรวจสอบหรือติดต่อผู้ประสานงาน',
    acFind: 'ค้นหาชื่อของท่าน',
    acFindHint: 'พิมพ์ชื่อของท่านอย่างน้อย 2 ตัวอักษร (ภาษาไทยหรืออังกฤษ)',
    acFindPh: 'ชื่อ',
    acNoMatch: 'ไม่พบชื่อนี้ กรุณาติดต่อผู้ประสานงานของท่าน',
    acSignedTag: 'ตอบรับแล้ว',
    acPick: 'เลือก',
    acReplyBy: 'กรุณาตอบรับภายใน {d}',
    acClosed: 'ปิดรับการตอบรับแล้ว หากต้องการแก้ไขข้อมูล กรุณาติดต่อผู้ประสานงาน',
    acNotOpen: 'ยังไม่เปิดให้ตอบรับ',
    acFor: 'ตอบรับในนามของ',
    acChange: 'เลือกชื่ออื่น',
    acAgain: 'ชื่อนี้ตอบรับแล้วเมื่อ {d} ถ้าส่งอีกครั้ง ข้อมูลใหม่จะแทนที่ของเดิม',
    acPrefill: 'กรุณาตรวจสอบชื่อ (แก้ได้ถ้าสะกดผิด) และกรอกข้อมูลส่วนที่เหลือด้วยตนเอง',
    acPersonal: 'ข้อมูลส่วนตัว',
    acTitleField: 'คำนำหน้า',
    acMr: 'นาย (Mr.)',
    acMiss: 'นางสาว (Miss)',
    acMrs: 'นาง (Mrs.)',
    acNameEn: 'ชื่อ-นามสกุล (ภาษาอังกฤษ)',
    acNameNative: 'ชื่อ-นามสกุล (ภาษาของท่าน)',
    acEducation: 'การศึกษาสูงสุด',
    acInstitution: 'สถาบัน',
    acStudyField: 'สาขาวิชา',
    acDegree: 'วุฒิการศึกษา',
    acContact: 'ข้อมูลติดต่อ',
    acTel: 'โทรศัพท์ / มือถือ',
    acEmail: 'อีเมล',
    acAddress: 'สถานที่ติดต่อ',
    acAddressHint: 'ที่อยู่ที่ติดต่อได้ เช่น ที่ทำงาน หรือมหาวิทยาลัย',
    acAffiliation: 'สังกัด / ที่ทำงาน',
    acPersonalData: 'ข้อมูลบุคคล',
    acNationality: 'สัญชาติ',
    acAge: 'อายุ',
    acExhibitions: 'นิทรรศการเดี่ยว / กลุ่ม ที่สำคัญ',
    acYear: 'ปี',
    acExDetail: 'ชื่อนิทรรศการ สถานที่',
    acAddEx: '+ เพิ่มนิทรรศการ',
    acTypes: 'ประเภทผลงานที่จะสร้างในโครงการ',
    acTypesHint: 'เลือกประเภทที่ท่านตั้งใจจะสร้างระหว่างโครงการ',
    acTypePainting: 'จิตรกรรม',
    acTypeSculpture: 'ประติมากรรม',
    acTypePrint: 'ภาพพิมพ์',
    acTypeThai: 'ศิลปะไทย',
    acTypeCeramics: 'เซรามิก',
    acTypeDigital: 'ดิจิทัลอาร์ต / วิดีโออาร์ต',
    acTypeOther: 'สื่อผสม / เทคนิคอื่นๆ',
    acTypeOtherPh: 'โปรดระบุ (ศิลปินเตรียมวัสดุเอง)',
    acPeer: 'การประเมินผลงานโดยผู้ทรงคุณวุฒิ (Peer review)',
    acYes: 'ต้องการ (YES)',
    acNo: 'ไม่ต้องการ (NO)',
    acFood: 'ข้อจำกัดด้านอาหาร',
    acVeg: 'มังสวิรัติ',
    acHalal: 'อาหารฮาลาล',
    acAllergy: 'แพ้อาหาร (โปรดระบุ)',
    acFoodOther: 'อื่นๆ (โปรดระบุ)',
    acPhoto: 'รูปถ่ายศิลปิน',
    acPhotoHint: 'JPG, PNG หรือ WebP ความละเอียดอย่างน้อย 5 ล้านพิกเซล',
    acPhotoOnFile: 'รูปจากการตอบรับครั้งก่อนจะถูกเก็บไว้ แตะเพื่อเปลี่ยน (ไม่บังคับ)',
    acPhotoSmall: 'รูปนี้มีความละเอียด {mp} ล้านพิกเซล กรุณาใช้รูปที่มีอย่างน้อย 5 ล้านพิกเซล',
    acNotes: 'ข้อควรทราบ',
    acNote1: 'รูปถ่ายทั้งหมดต้องมีความละเอียดอย่างน้อย 5 ล้านพิกเซล',
    acNote2: 'ระบุประเภทผลงานที่จะสร้าง — จิตรกรรม: มีกระดาษและผ้าใบขนาด 80×80, 80×100, 100×120 ซม. และสีอะคริลิกให้เท่านั้น / ภาพพิมพ์ กราฟิก ประติมากรรม: มีวัสดุพื้นฐานให้ หากใช้วัสดุพิเศษกรุณานำมาเอง / เซรามิก: นำผลงาน 1 ชิ้นที่เผาครั้งแรกแล้ว เหมาะกับการเผาราคุ ด้านยาวไม่เกิน 40 ซม. ผลงานที่เผาในโครงการจะมอบให้วิทยาลัยเพาะช่าง',
    acNote3: 'ประวัติและผลงานของศิลปินจะตีพิมพ์ในสูจิบัตร และเผยแพร่บนเว็บไซต์หรือช่องทางออนไลน์อื่น รายละเอียดเพิ่มเติมทีมงานจะแจ้งภายหลัง',
    acNote4: 'เมื่อเดินทางถึงประเทศไทย มทร.รัตนโกสินทร์ ดูแลที่พัก อาหาร และการเดินทาง ระหว่างวันที่ 15–21 กุมภาพันธ์ 2570 ไม่รวมค่าใช้จ่ายส่วนเพิ่มของโรงแรมและค่าตั๋วเครื่องบิน กรณีมาก่อนหรือกลับหลังโครงการ (1 วันก่อนและ 1 วันหลัง) ดูแลที่พักให้แต่ไม่รวมอาหาร และไม่รวมค่าตรวจโควิด-19 การกักตัว หรือค่ารักษาพยาบาล',
    acNote5: 'หากต้องการพาผู้ติดตาม มีค่าใช้จ่ายคนละ 15,000 บาท (450 USD) ชำระให้ มทร.รัตนโกสินทร์ ครอบคลุมที่พัก อาหาร และการเดินทาง ผู้ติดตามต้องพักร่วมห้องกับศิลปิน',
    acNote6: 'ศิลปินที่มาถึงสนามบินสุวรรณภูมิ นัดพบที่ "Meeting Point Gate 3" สนามบินดอนเมือง นัดพบที่ "Gate 6"',
    acNote7: 'ผลงานที่สร้างในโครงการต้องมอบให้วิทยาลัยเพาะช่าง มหาวิทยาลัยขอสงวนสิทธิ์ในการนำผลงานไปใช้เพื่อการศึกษาหรือกิจกรรมที่เป็นประโยชน์ตามที่เห็นสมควร',
    acFollowers: 'จำนวนผู้ติดตามที่จะพามา',
    acFollowersAgree: 'ข้าพเจ้ายินดีชำระค่าใช้จ่ายของผู้ติดตาม คนละ 15,000 บาท (ชำระเมื่อเดินทางถึง)',
    acAgreeNotes: 'ข้าพเจ้าได้อ่านและยอมรับข้อควรทราบข้อ 1–7',
    acSignSection: 'ลงนามตอบรับ',
    acFilledBy: 'ผู้กรอกแบบฟอร์มนี้',
    acBySelf: 'ศิลปินกรอกเอง',
    acByCoord: 'ผู้ประสานงานกรอกให้',
    acByFriend: 'ผู้อื่นกรอกให้',
    acSignName: 'พิมพ์ชื่อ-นามสกุลของศิลปินเพื่อลงนาม',
    acAccept: 'ข้าพเจ้ายินดีเข้าร่วมโครงการ',
    acSend: 'ลงนามและส่ง',
    acDoneTitle: 'ได้รับแบบตอบรับแล้ว ขอบคุณครับ',
    acDoneText: '{name} — แล้วพบกันที่โครงการ',
    acDoneAgain: 'แบบตอบรับของท่านได้รับการปรับปรุงแล้ว',
    acAnother: 'ตอบรับให้ศิลปินท่านอื่น',
    acErrPhoto: 'กรุณาแนบรูปถ่ายศิลปิน',
    acErrTypes: 'กรุณาเลือกประเภทผลงานอย่างน้อย 1 อย่าง',
    acErrTypeOther: 'กรุณาระบุประเภทผลงานอื่นๆ',
    acErrPeer: 'กรุณาตอบเรื่องการประเมินผลงาน (YES / NO)',
    acErrNotes: 'กรุณาติ๊กยอมรับข้อควรทราบ',
    acErrAccept: 'กรุณาติ๊ก "ยินดีเข้าร่วมโครงการ"',
    acErrSign: 'กรุณาพิมพ์ชื่อเพื่อลงนาม',
    acErrEmail: 'กรุณากรอกอีเมล',
    acErrFollowers: 'กรุณายืนยันค่าใช้จ่ายของผู้ติดตาม',
    acErrName: 'กรุณากรอกชื่อภาษาอังกฤษ',
    acErrNat: 'กรุณาเลือกสัญชาติ',
    acOptional: 'ไม่บังคับ',
    acWork: 'ผลงานสำหรับสูจิบัตร',
    acWorkHint: 'ผลงานที่ท่านเคยสร้างสรรค์ 1 ชิ้น จะตีพิมพ์ในสูจิบัตรคู่กับผลงานที่สร้างในโครงการ',
    acWorkTitle: 'ชื่อผลงาน',
    acWorkTechnique: 'เทคนิค / วัสดุ',
    acWorkSize: 'ขนาด',
    acWorkSizePh: 'เช่น 80 × 100 ซม.',
    acWorkYear: 'ปีที่สร้าง',
    acWorkConcept: 'แนวคิดโดยย่อ (ไม่บังคับ)',
    acWorkImage: 'รูปผลงาน',
    acWorkOnFile: 'มีรูปผลงานจากการตอบรับครั้งก่อนแล้ว แตะเพื่อเปลี่ยน (ไม่บังคับ)',
    acErrWork: 'กรุณากรอกชื่อ เทคนิค ขนาด และปีของผลงาน',
    acErrWorkImage: 'กรุณาแนบรูปผลงาน'
  },
  en: {
    siteName: 'Online Art Gallery', skip: 'Skip to content', skipWorks: 'Skip to the works', loading: 'Loading…', language: 'Language',
    navNow: 'On view', navCall: 'Open calls', navPast: 'Past exhibitions', navStaff: 'For organisers', mainMenu: 'Main menu',
    lobbyHeadline: 'Every exhibition, one gallery',
    lobbyLead: 'Visit the exhibitions on view, submit work to an open call, or look back at past shows.',
    nowTitle: 'On view and open for submissions', pastTitle: 'Past exhibitions',
    noNow: 'No exhibitions on view yet.', noPast: 'No past exhibitions yet.',
    openCall: 'Open call', callEnded: 'Submissions closed', callUpcoming: 'Open call from {d}', nWorks: '{n} works', nArtists: '{n} artists', nEndorsed: '{n} selected by the panel',
    exNav: 'Exhibition menu', works: 'Works', submit: 'Submit work', submitCta: 'Submit your work', untilDate: 'Submissions until {d}',
    filters: 'Filter works', show: 'Show', all: 'All', endorsedFilter: 'Selected by the panel',
    category: 'Category', allCategories: 'All categories', allTechniques: 'All techniques', allCountries: 'All countries', noCountry: 'Country not given', country: 'Country', clearFilters: 'Clear filters',
    techniqueDetail: 'Technique details', techniqueDetailEn: 'Technique details (English)', techniqueDetailPh: 'e.g. on canvas, with gold leaf', pickTechnique: '— Choose a technique —', errTechniquePick: 'Please choose the technique of work {n}.',
     search: 'Search titles or artists',
    noMatch: 'No works match your search.', noWorks: 'No works on view yet.', by: '{title} by {artist}',
    notFoundEx: 'Exhibition not found', backGallery: 'Back to the gallery', backGalleryArrow: '← Back to the gallery',
    notFoundWork: 'Work not found', backExhibition: 'Back to the exhibition', zoom: 'Enlarged image',
    artist: 'Artist', technique: 'Technique', size: 'Dimensions', year: 'Year', affiliation: 'Affiliation', concept: 'Concept',
    watchVideo: 'Watch the video', prev: 'Previous', next: 'Next', pager: 'Previous and next works',
    submitTitle: 'Submit work: {title}', backTo: '← {title}', maxWorks: 'Up to <strong>{n}</strong> works per artist', closesAt: 'Closes <strong>{d}</strong>',
    categoriesLine: 'Categories: {list}', fileNote: 'Images in JPG, PNG or WebP. Files over 10 MB are resized automatically while keeping print resolution.',
    artistInfo: 'About the artist', fullName: 'Full name (as it should appear)', nameEn: 'Name in English', nameZh: 'Name in Chinese',
    academicTitle: 'Academic title / prefix', academicPh: 'e.g. Asst. Prof., Dr.', affiliationField: 'Affiliation / institution',
    email: 'Email', emailHint: 'Optional. For contacting you only; never shown publicly.', phone: 'Phone', notPublic: 'Never shown publicly.', nationality: 'Nationality', pickCountry: '— Choose a country —', errNationality: 'Please choose your nationality.',
    bio: 'Short biography', bioEn: 'Short biography (English)', bioZh: 'Short biography (Chinese)',
    translations: 'English and Chinese versions (optional)', avatar: 'Artist photo (optional)', tapPhoto: 'Tap to choose a photo',
    workN: 'Work', image: 'Image of the work', tapImage: 'Tap to choose an image (JPG, PNG or WebP)',
    imageHint: 'Use a high-resolution file for the printed catalogue: at least 3,000 px on the long side.',
    pickCategory: '— Choose a category —', subtype: 'Type', pickSubtype: '— Choose a type —',
    videoUrl: 'Video link', videoHint: 'A YouTube, Vimeo or Google Drive link anyone can view. Upload a still from the video as the image of the work.',
    title: 'Title', titleEn: 'Title in English', titleZh: 'Title in Chinese',
    techniqueReq: 'Technique', techniquePh: 'e.g. oil on canvas', techniqueEn: 'Technique in English', techniqueZh: 'Technique in Chinese',
    sizePh: 'e.g. 80 × 120 cm', yearPh: 'e.g. 2026', conceptEn: 'Concept (English)', conceptZh: 'Concept (Chinese)',
    removeWork: 'Remove this work', addWork: '+ Add another work', consent: 'Consent',
    consentText: 'I confirm that I own this work and allow the organisers to publish its images and details in the online exhibition and the catalogue.',
    send: 'Submit', sending: 'Submitting…', doneTitle: 'Submission received', backToEx: 'Back to the exhibition',
    doneText: 'Thank you, {name}. We received {n} work(s). They will appear in the exhibition once the curators have reviewed them.',
    preparing: 'Preparing the file…', uploading: 'Uploading…', uploadingResized: 'Uploading (resized to {w}×{h} px)…',
    uploaded: 'Uploaded · tap to change', uploadedResized: 'Uploaded (resized to {mb} MB) · tap to change',
    uploadFailed: 'Upload failed. Tap to try again.', progress: 'Progress', chosenImage: 'Chosen image',
    errHuman: 'Please complete the verification first.', errName: 'Please enter your full name.', errEmail: 'This email address is not valid (leave it empty if you have none).',
    errBusy: 'Work {n} is still uploading.', errImage: 'Please upload the image for work {n}.',
    errTitle: 'Please enter the title of work {n}.', errTechnique: 'Please enter the technique of work {n}.',
    errNameEn: 'Please enter your full name in English.', errTitleEn: 'Please enter the English title of work {n}.', errTechniqueEn: 'Please enter the technique of work {n} in English.',
    errConcept: 'Please enter the concept of work {n}.', errConceptEn: 'Please enter the concept of work {n} in English.',
    translationsArtist: 'English biography and Chinese versions (optional)', translationsWork: 'Chinese version (optional)',
    errCategory: 'Please choose a category for work {n}.', errSubtype: 'Please choose a type for work {n}.',
    errVideo: 'Please add a video link (https://…) for work {n}.', errWait: 'Please wait for the uploads to finish.', errConsent: 'Please confirm your consent.',
    errFileType: 'Only JPG, PNG or WebP files are accepted.', errFileBig: 'The file is over 80 MB. Please make it smaller first.', errNoFile: 'Please choose an image file.',
    closedReason: 'This exhibition is not accepting submissions right now.',
    reviewTitle: 'Review works', reviewer: 'Reviewer: {name}', onlyTodo: 'Show only works not yet reviewed', allWorks: 'All works',
    reviewedCount: 'Reviewed {done} of {total} works', workOf: 'Work {i} of {n}', conceptOfWork: 'Concept of the work',
    decision: 'Decision', approve: 'Approve', reject: 'Do not approve', abstain: 'Abstain',
    abstainHint: '"Abstain" is for conflicts of interest, e.g. a work by your student or a family member.',
    comment: 'Comment (optional)', saveComment: 'Save comment', commentSaved: 'Comment saved', pickFirst: 'Please choose a decision before saving a comment.',
    rule: 'Works approved by {k} of {n} reviewers receive the badge "{badge}"', editUntil: 'You can change your decisions until <strong>{d}</strong>',
    notOpen: 'Reviewing is not open (or has closed). You can view the works but not record decisions.', noReviewWorks: 'There are no works to review yet.',
    linkBroken: 'This link cannot be opened', askCurator: 'Please ask the curator for a new link.',
    navHow: 'How to submit',
    howTitle: 'Submit in three steps',
    howLead: 'No account needed. Large photos are fine: they are resized automatically.',
    step1t: 'Choose an open call',
    step1b: 'Read the details, categories and deadline, in Thai, English or Chinese.',
    step2t: 'Fill in the form and upload',
    step2b: 'Your details, nationality and works up to the exhibition limit. Video art takes a video link.',
    step3t: 'Screening and selection',
    step3b: 'Curators select works for display, then an expert panel reviews them; selected works receive a badge.',
    archiveLead: 'Browse past exhibitions any time',
    closesOn: 'Closes {d}',
    maxPer: 'Up to',
    nCats: '{n} categories',
    onView: 'On view',
    viewExhibition: 'View the exhibition',
    worksLabel: 'Works',
    sortBy: 'Sort by',
    sortOrder: 'Exhibition order',
    sortArtist: 'Artist name',
    sortTitle: 'Title',
    copyright: 'Images © the artists',
    figHint: 'Tap the image to enlarge · use the arrow keys to move between works',
    figHintTouch: 'Tap the image to enlarge · use Previous / Next below to see other works',
    exhibitionLabel: 'Exhibition',
    submitTo: 'Submit your work to',
    stepConfirm: 'Confirm and submit',
    nOfMax: '{n} of {max}',
    addWorkLeft: '+ Add another work ({n} left)',
    acceptingNow: 'Accepting submissions',
    closesLabel: 'Deadline',
    atTime: 'at {time} (Thailand time)',
    rulesTitle: 'In short',
    ruleMax: 'Up to {n} works per artist',
    ruleScreen: 'Works appear once the curators have screened them',
    facultyNote: 'This form is for {group}. Please fill in your biography and send your works yourself. No selection is needed; your works will appear on the website when the exhibition opens.',
    ruleBadge: '{k} of {n} panel votes earn "{badge}"',
    subtypeOf: 'Type of {cat}',
    heroCta: 'View the exhibitions',
    heroPrev: 'Previous work', heroNext: 'Next work', heroGoto: 'Go to work {n}', heroFrom: 'From {name}',
    heroPos: 'Work {n} of {total}', heroSubmit: 'Submit work', enterRoom: 'Enter this room', navWs: 'Workshops & events', wsLead: 'Events where artists are selected and invited. Their works go on view when the exhibition opens.', wsPhase_call: 'Applications open', wsPhase_selecting: 'Selecting artists', wsPhase_signing: 'Selected artists are confirming', wsPhase_during: 'Workshop in progress', wsPhase_after: 'Exhibition coming soon', wsDates: 'Workshop {d}', wsApply: 'Apply', wsMore: 'Details', wsTag: 'Workshop', posterOf: 'Poster for {name}', callsTitle: '{n} open calls',
    callsLead: 'No account needed. Works go on view once the curators have screened them.', daysLeft: '{n} days left', closesToday: 'Closes today',
    heroPause: 'Pause the slideshow', heroPlay: 'Play the slideshow', pcStatWorks: 'works on view', pcStatRooms: 'exhibitions', pcStatCalls: 'open calls',
    pcSite: 'Organiser website', pcHowTitle: 'From the artist to the gallery wall', pcHow1T: 'Submit', pcHow1: 'Artists fill in a form and upload images. No account needed.',
    pcHow2T: 'Curators screen', pcHow2: 'Details and images are checked and works chosen for display.', pcHow3T: 'Expert panel', pcHow3: 'When 3 of 5 experts approve, the work receives a badge.',
    pcHow4T: 'Shown in 3 languages', pcHow4: 'Thai, English and Chinese, with wall labels ready to print.',
    callSubmit: 'Submit to this call', sentSoFar: '{n} works sent so far', wallEmpty: 'This wall is still empty. The first works go up once the curators have screened them.',
    footContact: 'Contact',
    footFollow: 'Follow',
    footExhibitions: 'Exhibitions',
    footWebsite: 'Website',
    errGeneric: 'Something went wrong',
    // Acceptance page (ลงนามตอบรับ)
    acTitle: 'Invitation Reply Form',
    acCode: 'Access code',
    acCodeHint: 'Please enter the code given with your invitation.',
    acCodeGo: 'Continue',
    acCodeWrong: 'Incorrect code. Please check it or contact your coordinator.',
    acFind: 'Find your name',
    acFindHint: 'Type at least 2 letters of your name.',
    acFindPh: 'Your name',
    acNoMatch: 'No matching name. Please contact your coordinator.',
    acSignedTag: 'replied',
    acPick: 'This is me',
    acReplyBy: 'Please reply by {d}.',
    acClosed: 'Replies are closed. To change your details, please contact your coordinator.',
    acNotOpen: 'Replies are not open yet.',
    acFor: 'Replying for',
    acChange: 'Choose another name',
    acAgain: 'This name already replied on {d}. Sending again replaces the earlier reply.',
    acPrefill: 'Please check your name (correct it if it is misspelled) and fill in the rest of the form yourself.',
    acPersonal: 'Personal information',
    acTitleField: 'Title',
    acMr: 'Mr.',
    acMiss: 'Miss',
    acMrs: 'Mrs.',
    acNameEn: 'Name (in English)',
    acNameNative: 'Name in your own language',
    acEducation: 'Highest education',
    acInstitution: 'Institution',
    acStudyField: 'Field of study',
    acDegree: 'Degree',
    acContact: 'Contact information',
    acTel: 'Tel. / Mobile No.',
    acEmail: 'Email',
    acAddress: 'Contact address',
    acAddressHint: 'Where we can reach you, e.g. your workplace or university.',
    acAffiliation: 'Workplace / university',
    acPersonalData: 'Personal data',
    acNationality: 'Nationality',
    acAge: 'Age',
    acExhibitions: 'Selected solo / group exhibitions',
    acYear: 'Year',
    acExDetail: 'Exhibition, venue',
    acAddEx: '+ Add an exhibition',
    acTypes: 'Type of your artworks',
    acTypesHint: 'The type you intend to create during the program.',
    acTypePainting: 'Painting',
    acTypeSculpture: 'Sculpture',
    acTypePrint: 'Print Making',
    acTypeThai: 'Thai Art',
    acTypeCeramics: 'Ceramics',
    acTypeDigital: 'Digital Art / Video Art',
    acTypeOther: 'Mixed Media / Technique or Others',
    acTypeOtherPh: 'Please specify (prepare your own materials)',
    acPeer: 'Artwork peer review process',
    acYes: 'YES',
    acNo: 'NO',
    acFood: 'Food restrictions',
    acVeg: 'Vegetarian',
    acHalal: 'Halal food',
    acAllergy: 'Allergic to (please specify)',
    acFoodOther: 'Others (please specify)',
    acPhoto: 'Photo of the artist',
    acPhotoHint: 'JPG, PNG or WebP, at least 5 megapixels.',
    acPhotoOnFile: 'The photo from your earlier reply will be kept. Tap to replace it (optional).',
    acPhotoSmall: 'This photo is {mp} megapixels. Please use one of at least 5 megapixels.',
    acNotes: 'Please note',
    acNote1: 'Please send all photos with a minimum quality of 5 megapixels.',
    acNote2: 'Specify the type of artwork you intend to create. Painting: paper and canvas of 80×80, 80×100 and 100×120 cm are provided, with acrylic colours only. Print making, graphic art and sculpture: only basic materials are prepared; bring any special materials yourself. Ceramics: bring 1 bisque-fired piece suitable for raku, longest side no more than 40 cm; works fired during the workshop will be donated to Poh Chang Academy of Arts.',
    acNote3: 'All artists’ biographies and artworks will be included in the catalogue and made available on the website and/or other online channels. Staff will send further details later.',
    acNote4: 'Upon your arrival in Thailand, RMUTR will handle accommodation, meals and transport from 15 to 21 February 2027. Hotel surcharges and airfares are not covered. Accommodation (not meals) is covered one day before and one day after the program if you arrive earlier or leave later. COVID-19 testing, quarantine and medical fees are not covered.',
    acNote5: 'If you wish to bring followers, there is a fee of 15,000 THB (450 USD) per person payable to RMUTR, covering accommodation, meals and transport. Followers must share accommodation with you.',
    acNote6: 'Artists arriving at Suvarnabhumi Airport gather at "Meeting Point Gate 3"; those arriving at Don Mueang Airport gather at "Gate 6".',
    acNote7: 'Artworks produced during the program must be donated to Poh Chang Academy of Arts. The university reserves the right to use them for educational or other beneficial activities as it sees fit.',
    acFollowers: 'Number of followers I intend to bring',
    acFollowersAgree: 'I agree to cover their expenses at 15,000 THB per person (settled upon arrival).',
    acAgreeNotes: 'I have read and accept notes 1–7.',
    acSignSection: 'Sign and confirm',
    acFilledBy: 'Who is filling in this form?',
    acBySelf: 'The artist',
    acByCoord: 'The coordinator, for the artist',
    acByFriend: 'Someone else, for the artist',
    acSignName: 'Type the artist’s full name to sign',
    acAccept: 'I accept the invitation to join the program.',
    acSend: 'Sign and send',
    acDoneTitle: 'Thank you — your reply has been received',
    acDoneText: '{name} — we look forward to welcoming you.',
    acDoneAgain: 'Your reply has been updated.',
    acAnother: 'Reply for another artist',
    acErrPhoto: 'Please attach a photo of the artist.',
    acErrTypes: 'Please choose at least one type of artwork.',
    acErrTypeOther: 'Please specify the other type of artwork.',
    acErrPeer: 'Please answer the peer review question (YES / NO).',
    acErrNotes: 'Please accept notes 1–7.',
    acErrAccept: 'Please tick “I accept the invitation”.',
    acErrSign: 'Please type the name to sign.',
    acErrEmail: 'Please enter an email address.',
    acErrFollowers: 'Please confirm the followers’ fee.',
    acErrName: 'Please enter your name in English.',
    acErrNat: 'Please choose your nationality.',
    acOptional: 'optional',
    acWork: 'Artwork for the catalogue',
    acWorkHint: 'One artwork you have made before. It will be printed in the catalogue together with the work you create at the workshop.',
    acWorkTitle: 'Title',
    acWorkTechnique: 'Technique / medium',
    acWorkSize: 'Size',
    acWorkSizePh: 'e.g. 80 × 100 cm',
    acWorkYear: 'Year',
    acWorkConcept: 'Short concept (optional)',
    acWorkImage: 'Artwork image',
    acWorkOnFile: 'The image from your earlier reply will be kept. Tap to replace it (optional).',
    acErrWork: 'Please fill in the artwork title, technique, size and year.',
    acErrWorkImage: 'Please attach the artwork image.'
  },
  zh: {
    siteName: '线上美术馆', skip: '跳到正文', skipWorks: '跳到作品', loading: '加载中…', language: '语言',
    navNow: '正在展出', navCall: '作品征集', navPast: '往期展览', navStaff: '主办方入口', mainMenu: '主菜单',
    lobbyHeadline: '所有展览，汇聚一馆',
    lobbyLead: '浏览正在展出的展览，向征集中的展览投稿，或回顾往期展览。',
    nowTitle: '正在展出与作品征集', pastTitle: '往期展览',
    noNow: '目前暂无展览。', noPast: '暂无往期展览。',
    openCall: '征集中', callEnded: '征集已结束', callUpcoming: '{d} 开始征集', nWorks: '{n} 件作品', nArtists: '{n} 位艺术家', nEndorsed: '{n} 件经专家评审入选',
    exNav: '展览菜单', works: '作品', submit: '投稿', submitCta: '提交参展作品', untilDate: '征集截止 {d}',
    filters: '筛选作品', show: '显示', all: '全部', endorsedFilter: '经专家评审入选',
    category: '作品类别', allCategories: '全部类别', allTechniques: '全部媒材', allCountries: '全部国家/地区', noCountry: '未注明国家/地区', country: '国家/地区', clearFilters: '清除筛选',
    techniqueDetail: '媒材说明', techniqueDetailEn: '媒材说明（英文）', techniqueDetailPh: '例如：布面、贴金箔', pickTechnique: '— 选择媒材 —', errTechniquePick: '请选择第 {n} 件作品的媒材。',
     search: '搜索作品名称或艺术家',
    noMatch: '没有符合条件的作品。', noWorks: '暂无展出作品。', by: '{artist}《{title}》',
    notFoundEx: '未找到该展览', backGallery: '返回美术馆', backGalleryArrow: '← 返回美术馆',
    notFoundWork: '未找到该作品', backExhibition: '返回展览', zoom: '放大图片',
    artist: '艺术家', technique: '媒材', size: '尺寸', year: '创作年份', affiliation: '所属单位', concept: '创作理念',
    watchVideo: '观看作品视频', prev: '上一件', next: '下一件', pager: '上一件与下一件作品',
    submitTitle: '投稿：{title}', backTo: '← {title}', maxWorks: '每位艺术家最多提交 <strong>{n}</strong> 件作品', closesAt: '截止时间 <strong>{d}</strong>',
    categoriesLine: '作品类别：{list}', fileNote: '图片格式为 JPG、PNG 或 WebP。超过 10 MB 的文件会自动缩小，并保留印刷所需的清晰度。',
    artistInfo: '艺术家信息', fullName: '姓名（展出时使用）', nameEn: '英文姓名', nameZh: '中文姓名',
    academicTitle: '职称 / 称谓', academicPh: '例如：副教授、讲师', affiliationField: '所属单位 / 院校',
    email: '电子邮箱', emailHint: '选填。仅用于联系，不会公开。', phone: '电话', notPublic: '不会公开。', nationality: '国籍', pickCountry: '— 请选择国籍 —', errNationality: '请选择国籍。',
    bio: '个人简介', bioEn: '个人简介（英文）', bioZh: '个人简介（中文）',
    translations: '英文与中文版本（选填）', avatar: '艺术家照片（选填）', tapPhoto: '点击选择照片',
    workN: '作品', image: '作品图片', tapImage: '点击选择图片（JPG、PNG 或 WebP）',
    imageHint: '请使用适合画册印刷的高清文件，长边至少 3,000 像素。',
    pickCategory: '— 请选择作品类别 —', subtype: '类型', pickSubtype: '— 请选择类型 —',
    videoUrl: '视频链接', videoHint: '请填写所有人可观看的 YouTube、Vimeo 或 Google Drive 链接，并上传一张视频截图作为作品图片。',
    title: '作品名称', titleEn: '作品名称（英文）', titleZh: '作品名称（中文）',
    techniqueReq: '媒材', techniquePh: '例如：布面油画', techniqueEn: '媒材（英文）', techniqueZh: '媒材（中文）',
    sizePh: '例如：80 × 120 厘米', yearPh: '例如：2026', conceptEn: '创作理念（英文）', conceptZh: '创作理念（中文）',
    removeWork: '删除此作品', addWork: '+ 再添加一件作品', consent: '授权声明',
    consentText: '本人确认为该作品的作者，并同意主办方在线上展览及画册中发布作品图片与信息。',
    send: '提交', sending: '提交中…', doneTitle: '投稿成功', backToEx: '返回展览页面',
    doneText: '感谢 {name}！我们已收到 {n} 件作品，经策展人审核后将在展览中展出。',
    preparing: '正在准备文件…', uploading: '上传中…', uploadingResized: '上传中（已缩小为 {w}×{h} 像素）…',
    uploaded: '已上传 · 点击可更换', uploadedResized: '已上传（已缩小为 {mb} MB）· 点击可更换',
    uploadFailed: '上传失败，点击重试', progress: '进度', chosenImage: '已选图片',
    errHuman: '请先完成人机验证。', errName: '请填写姓名。', errEmail: '电子邮箱格式不正确（没有可留空）。',
    errBusy: '第 {n} 件作品仍在上传中。', errImage: '请上传第 {n} 件作品的图片。',
    errTitle: '请填写第 {n} 件作品的名称。', errTechnique: '请填写第 {n} 件作品的媒材。',
    errNameEn: '请填写英文姓名。', errTitleEn: '请填写第 {n} 件作品的英文名称。', errTechniqueEn: '请填写第 {n} 件作品的英文媒材。',
    errConcept: '请填写第 {n} 件作品的创作理念。', errConceptEn: '请填写第 {n} 件作品的英文创作理念。',
    translationsArtist: '英文简介与中文版本（选填）', translationsWork: '中文版本（选填）',
    errCategory: '请为第 {n} 件作品选择类别。', errSubtype: '请为第 {n} 件作品选择类型。',
    errVideo: '请填写第 {n} 件作品的视频链接（https://…）。', errWait: '请等待图片上传完成。', errConsent: '请勾选授权声明。',
    errFileType: '仅支持 JPG、PNG 或 WebP 文件。', errFileBig: '文件超过 80 MB，请先缩小后再上传。', errNoFile: '请选择图片文件。',
    closedReason: '本展览目前不接受投稿。',
    reviewTitle: '作品评审', reviewer: '评审专家：{name}', onlyTodo: '只显示尚未评审的作品', allWorks: '全部作品',
    reviewedCount: '已评审 {done} / {total} 件作品', workOf: '第 {i} / {n} 件', conceptOfWork: '作品创作理念',
    decision: '评审结果', approve: '通过', reject: '不通过', abstain: '回避',
    abstainHint: '"回避"适用于存在利益关系的情况，例如作品作者为您的学生或家人。',
    comment: '评语（选填）', saveComment: '保存评语', commentSaved: '评语已保存', pickFirst: '请先选择评审结果，再保存评语。',
    rule: '获得 {n} 位专家中 {k} 票通过的作品，将获得"{badge}"标识', editUntil: '可修改评审结果至 <strong>{d}</strong>',
    notOpen: '评审尚未开始或已结束，可以浏览作品，但无法记录结果。', noReviewWorks: '暂无需要评审的作品。',
    linkBroken: '无法打开此链接', askCurator: '请联系策展人获取新的链接。',
    navHow: '投稿方式',
    howTitle: '三步完成投稿',
    howLead: '无需注册。大图可直接上传，系统会自动缩小。',
    step1t: '选择征集中的展览',
    step1b: '阅读展览介绍、作品类别与截止日期，可选择泰文、英文或中文。',
    step2t: '填写信息并上传图片',
    step2b: '填写艺术家信息、国籍及作品（不超过展览规定数量），录像艺术可附视频链接。',
    step3t: '筛选与评审',
    step3b: '策展人筛选展出作品，再由专家评审，入选作品获得标识。',
    archiveLead: '随时回顾往期展览',
    closesOn: '截止 {d}',
    maxPer: '每人最多',
    nCats: '{n} 类',
    onView: '正在展出',
    viewExhibition: '参观展览',
    worksLabel: '作品',
    sortBy: '排序',
    sortOrder: '展览顺序',
    sortArtist: '艺术家姓名',
    sortTitle: '作品名称',
    copyright: '作品图片版权归艺术家所有',
    figHint: '点击图片放大 · 使用左右方向键切换作品',
    figHintTouch: '点击图片放大 · 使用下方的“上一件 / 下一件”查看其他作品',
    exhibitionLabel: '展览',
    submitTo: '投稿参展',
    stepConfirm: '确认并提交',
    nOfMax: '第 {n} / {max} 件',
    addWorkLeft: '+ 再添加一件作品（还可提交 {n} 件）',
    acceptingNow: '正在征集作品',
    closesLabel: '截止日期',
    atTime: '{time}（泰国时间）',
    rulesTitle: '投稿须知',
    ruleMax: '每位艺术家最多 {n} 件作品',
    ruleScreen: '作品经策展人筛选后展出',
    facultyNote: '本表格供{group}使用。请自行填写个人简介并提交作品，无需评选；作品将在展览开幕时于网站上展出。',
    ruleBadge: '获得 {n} 位专家中 {k} 票通过，将获"{badge}"标识',
    subtypeOf: '{cat}的类型',
    heroCta: '参观展览',
    heroPrev: '上一件作品', heroNext: '下一件作品', heroGoto: '查看第 {n} 件作品', heroFrom: '来自展览：{name}',
    heroPos: '第 {n} 件，共 {total} 件', heroSubmit: '投稿', enterRoom: '进入展厅', navWs: '工作坊与活动', wsLead: '经遴选并邀请艺术家参加的活动，作品将于展览开幕时展出。', wsPhase_call: '接受报名', wsPhase_selecting: '艺术家遴选中', wsPhase_signing: '入选艺术家确认中', wsPhase_during: '工作坊进行中', wsPhase_after: '作品展即将开幕', wsDates: '工作坊 {d}', wsApply: '报名', wsMore: '详情', wsTag: '工作坊', posterOf: '{name} 海报', callsTitle: '{n} 项作品征集',
    callsLead: '无需注册即可投稿，作品经策展人审核后展出。', daysLeft: '还剩 {n} 天', closesToday: '今天截止',
    heroPause: '暂停轮播', heroPlay: '播放轮播', pcStatWorks: '件作品正在展出', pcStatRooms: '个展览', pcStatCalls: '项作品征集',
    pcSite: '主办机构网站', pcHowTitle: '从艺术家到展墙', pcHow1T: '投稿', pcHow1: '艺术家填写表单并上传图片，无需注册。',
    pcHow2T: '策展人审核', pcHow2: '核对资料与图片，选出展出作品。', pcHow3T: '专家评审', pcHow3: '五位专家中三位认可，作品即获徽章。',
    pcHow4T: '三语展出', pcHow4: '泰文、英文、中文，并可打印作品标签。',
    callSubmit: '向此征集投稿', sentSoFar: '已收到 {n} 件作品', wallEmpty: '这面墙还空着，作品经策展人审核后即会展出。',
    footContact: '联系我们',
    footFollow: '关注我们',
    footExhibitions: '展览',
    footWebsite: '官方网站',
    errGeneric: '出现错误',
    // Acceptance page (ลงนามตอบรับ)
    acTitle: '邀请回复表',
    acCode: '访问码',
    acCodeHint: '请输入随邀请函提供的访问码。',
    acCodeGo: '继续',
    acCodeWrong: '访问码不正确，请核对或联系您的协调人。',
    acFind: '查找您的姓名',
    acFindHint: '请输入至少2个字符的姓名。',
    acFindPh: '姓名',
    acNoMatch: '未找到该姓名，请联系您的协调人。',
    acSignedTag: '已回复',
    acPick: '选择',
    acReplyBy: '请于{d}前回复。',
    acClosed: '回复已截止。如需修改信息，请联系您的协调人。',
    acNotOpen: '尚未开放回复。',
    acFor: '回复人',
    acChange: '选择其他姓名',
    acAgain: '该姓名已于{d}回复。再次提交将替换之前的回复。',
    acPrefill: '请核对您的姓名（如拼写有误可修改），并亲自填写其余内容。',
    acPersonal: '个人信息',
    acTitleField: '称谓',
    acMr: '先生 (Mr.)',
    acMiss: '女士 (Miss)',
    acMrs: '夫人 (Mrs.)',
    acNameEn: '姓名（英文）',
    acNameNative: '姓名（母语）',
    acEducation: '最高学历',
    acInstitution: '院校',
    acStudyField: '专业',
    acDegree: '学位',
    acContact: '联系方式',
    acTel: '电话 / 手机',
    acEmail: '电子邮箱',
    acAddress: '联系地址',
    acAddressHint: '可联系到您的地址，如工作单位或大学。',
    acAffiliation: '工作单位 / 大学',
    acPersonalData: '个人资料',
    acNationality: '国籍',
    acAge: '年龄',
    acExhibitions: '主要个展 / 联展',
    acYear: '年份',
    acExDetail: '展览名称、地点',
    acAddEx: '+ 添加展览',
    acTypes: '作品类型',
    acTypesHint: '您计划在活动期间创作的类型。',
    acTypePainting: '绘画',
    acTypeSculpture: '雕塑',
    acTypePrint: '版画',
    acTypeThai: '泰国艺术',
    acTypeCeramics: '陶艺',
    acTypeDigital: '数字艺术 / 录像艺术',
    acTypeOther: '综合材料 / 其他技法',
    acTypeOtherPh: '请注明（自备材料）',
    acPeer: '作品同行评审',
    acYes: '是 (YES)',
    acNo: '否 (NO)',
    acFood: '饮食限制',
    acVeg: '素食',
    acHalal: '清真食品',
    acAllergy: '食物过敏（请注明）',
    acFoodOther: '其他（请注明）',
    acPhoto: '艺术家照片',
    acPhotoHint: 'JPG、PNG 或 WebP，至少500万像素。',
    acPhotoOnFile: '将保留上次回复的照片，点击可更换（可选）。',
    acPhotoSmall: '该照片为{mp}百万像素，请使用至少500万像素的照片。',
    acNotes: '注意事项',
    acNote1: '所有照片须至少500万像素。',
    acNote2: '请注明计划创作的类型。绘画：提供80×80、80×100、100×120厘米的纸和画布，仅提供丙烯颜料。版画、平面艺术与雕塑：仅提供基础材料，特殊材料请自带。陶艺：请带1件已素烧、适合乐烧、最长边不超过40厘米的作品；活动期间烧制的作品将捐赠给Poh Chang Academy of Arts。',
    acNote3: '所有艺术家的简历和作品将收录于画册，并在网站及/或其他线上渠道发布。详情工作人员将另行通知。',
    acNote4: '抵达泰国后，拉达那哥欣皇家理工大学（RMUTR）负责2027年2月15日至21日的住宿、餐饮及交通。不含酒店附加费和机票。如提前抵达或推迟离开（活动前后各一天），提供住宿但不含餐饮。不承担新冠检测、隔离及医疗费用。',
    acNote5: '如携带随行人员，每人需向RMUTR支付15,000泰铢（450美元），含住宿、餐饮及交通。随行人员须与您同住。',
    acNote6: '抵达素万那普机场的艺术家请在"Meeting Point Gate 3"集合；抵达廊曼机场的请在"Gate 6"集合。',
    acNote7: '活动期间创作的作品须捐赠给Poh Chang Academy of Arts。大学保留将作品用于教育或其他有益活动的权利。',
    acFollowers: '计划携带的随行人数',
    acFollowersAgree: '本人同意按每人15,000泰铢支付随行人员费用（抵达后结算）。',
    acAgreeNotes: '本人已阅读并接受第1–7条注意事项。',
    acSignSection: '签名确认',
    acFilledBy: '填表人',
    acBySelf: '艺术家本人',
    acByCoord: '协调人代填',
    acByFriend: '他人代填',
    acSignName: '请输入艺术家全名以签名',
    acAccept: '本人接受邀请参加本活动。',
    acSend: '签名并提交',
    acDoneTitle: '谢谢，已收到您的回复',
    acDoneText: '{name} —— 期待与您相见。',
    acDoneAgain: '您的回复已更新。',
    acAnother: '为其他艺术家回复',
    acErrPhoto: '请上传艺术家照片。',
    acErrTypes: '请至少选择一种作品类型。',
    acErrTypeOther: '请注明其他作品类型。',
    acErrPeer: '请回答同行评审问题（是 / 否）。',
    acErrNotes: '请勾选接受注意事项。',
    acErrAccept: '请勾选“接受邀请”。',
    acErrSign: '请输入姓名以签名。',
    acErrEmail: '请填写电子邮箱。',
    acErrFollowers: '请确认随行人员费用。',
    acErrName: '请填写英文姓名。',
    acErrNat: '请选择国籍。',
    acOptional: '可选',
    acWork: '画册作品',
    acWorkHint: '一件您以往创作的作品，将与您在工作坊创作的作品一同刊登在画册中。',
    acWorkTitle: '作品名称',
    acWorkTechnique: '技法 / 材料',
    acWorkSize: '尺寸',
    acWorkSizePh: '例如 80 × 100 厘米',
    acWorkYear: '创作年份',
    acWorkConcept: '创作理念简述（可选）',
    acWorkImage: '作品图片',
    acWorkOnFile: '将保留上次回复的图片，点击可更换（可选）。',
    acErrWork: '请填写作品名称、技法、尺寸和年份。',
    acErrWorkImage: '请上传作品图片。'
  }
};

export function t(key, vars = {}) {
  const s = D[lang][key] ?? D.th[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

// Server messages are written in Thai; in another language show a short local lead-in with them.
export function localError(message) {
  if (lang === 'th' || !/[฀-๿]/.test(message || '')) return message;
  return `${t('errGeneric')}: ${message}`;
}

const MONTHS = {
  th: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
};

// Clock time in Bangkok: "09:03 น." / "09:03".
export function fmtTime(value) {
  const d = new Date(value || '');
  if (Number.isNaN(d.getTime())) return '';
  const b = new Date(d.getTime() + 7 * 3600000);
  const hm = `${String(b.getUTCHours()).padStart(2, '0')}:${String(b.getUTCMinutes()).padStart(2, '0')}`;
  return lang === 'th' ? `${hm} น.` : hm;
}

// Date in Bangkok time: "9 พ.ย. 2569", "9 Nov 2026", "2026年11月9日".
export function fmtDate(value, withTime = false) {
  if (!value) return '';
  const d = new Date(value.length === 10 ? `${value}T00:00:00+07:00` : value);
  if (Number.isNaN(d.getTime())) return '';
  const b = new Date(d.getTime() + 7 * 3600000);
  const day = b.getUTCDate(), m = b.getUTCMonth(), y = b.getUTCFullYear();
  const hm = `${String(b.getUTCHours()).padStart(2, '0')}:${String(b.getUTCMinutes()).padStart(2, '0')}`;
  if (lang === 'zh') return `${y}年${m + 1}月${day}日${withTime ? ` ${hm}` : ''}`;
  if (lang === 'en') return `${day} ${MONTHS.en[m]} ${y}${withTime ? `, ${hm}` : ''}`;
  return `${day} ${MONTHS.th[m]} ${y + 543}${withTime ? ` ${hm} น.` : ''}`;
}

// Category labels: works store the first (Thai) label; show the visitor's language when given.
export function catName(cats, name) {
  const c = (cats || []).find((x) => x.name === name);
  if (!c || lang === 'th') return name;
  return c[lang] || c.en || name;
}
export function subName(cats, name, sub) {
  const c = (cats || []).find((x) => x.name === name);
  const l = c && c.subLabels ? c.subLabels[sub] : null;
  if (!l || lang === 'th') return sub;
  return l[lang] || l.en || sub;
}
// Technique groups: same idea, one level.
export function techName(list, name) {
  const x = (list || []).find((y) => y.name === name);
  if (!x || lang === 'th') return name;
  return x[lang] || x.en || name;
}
// "Technique : " came with the old system's data; it is hidden, not removed.
export const cleanTechnique = (s) => String(s || '').replace(/^\s*technique\s*:\s*/i, '').trim();
// What a visitor reads for the technique: the group, plus the artist's own wording when it adds
// something ("สีอะคริลิก · บนผ้าใบ"); old text that already names the group is shown on its own.
// A visitor reading in English or Chinese gets the translated group rather than Thai-only detail.
export function techniqueLabel(list, w) {
  if (!w.technique_group) return cleanTechnique(pick(w, 'technique'));
  const label = techName(list, w.technique_group);
  const own = lang === 'th' ? w.technique_th : (w[`technique_${lang}`] || (lang === 'zh' ? w.technique_en : ''));
  const detail = cleanTechnique(own);
  if (!detail) return label;
  const item = (list || []).find((y) => y.name === w.technique_group) || {};
  const words = [label, w.technique_group, item.en || '', item.zh || ''].flatMap((x) => x.split(/[/()]/)).map((x) => x.trim().toLowerCase()).filter((x) => x.length > 1);
  return words.some((x) => detail.toLowerCase().includes(x)) ? detail : `${label} · ${detail}`;
}
export function catLabel(cats, w) {
  return [w.category ? catName(cats, w.category) : '', w.subcategory ? subName(cats, w.category, w.subcategory) : '']
    .filter(Boolean).join(' · ');
}

// Applies data-i18n (text), data-i18n-html, data-i18n-ph (placeholder) and data-i18n-aria to static markup.
export function applyStatic(root = document) {
  document.documentElement.lang = LANGS.find((l) => l.code === lang).html;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

// Language switcher; switching reloads the page with ?lang= so links stay shareable.
export function mountSwitcher(container) {
  if (!container) return;
  const wrap = document.createElement('div');
  wrap.className = 'lang-switch';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', t('language'));
  wrap.innerHTML = LANGS.map((l) => `<a href="?lang=${l.code}" hreflang="${l.html}" lang="${l.html}" data-lang="${l.code}"
    ${l.code === lang ? 'aria-current="true"' : ''}>${l.label}</a>`).join('');
  wrap.addEventListener('click', (e) => {
    const a = e.target.closest('[data-lang]');
    if (!a) return;
    e.preventDefault();
    try { localStorage.setItem(KEY, a.dataset.lang); } catch { /* ignore */ }
    const u = new URL(location.href);
    u.searchParams.set('lang', a.dataset.lang);
    location.href = u.toString();
  });
  container.appendChild(wrap);
}
