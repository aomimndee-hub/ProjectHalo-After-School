// กฎของเล่มเสริม Outside the Kivotos (ตัวละครไร้ Halo) ตัวเลขทั้งหมดยังเป็นข้อเสนอ O-01 ถึง O-11
// แก้ตัวเลขที่นี่ที่เดียว หน้าเว็บคำนวณตามให้เอง

const ORIGINS = [
  { id: 'student', n: 'นักเรียน', e: 'มี Halo ใช้กฎจาก Core Rulebook ทั้งหมด' },
  { id: 'citizen', n: 'ชาว Kivotos', e: 'คนสัตว์หรือหุ่นยนต์ ประชากรทั่วไปของเมือง ไม่มี Halo' },
  { id: 'outsider', n: 'Outsider', e: 'มนุษย์ผู้ใหญ่จากโลกภายนอก ไม่มี Halo' },
];
const KINDS = [
  { id: 'beast', n: 'คนสัตว์', trait: 'Keen Senses', e: 'Recon +10% และ Specialty ตามสายพันธุ์หนึ่งรายการ' },
  { id: 'robot', n: 'หุ่นยนต์', trait: 'Chassis และ Hardware', e: 'Body +5 ซ่อมด้วย Mechanics แทน Medical และ Duct Tape ฟื้น Body 1d6' },
];
const PERSPECTIVE = "ได้ Specialty เพิ่มหนึ่งรายการ และหนึ่งครั้งต่อ Scene ให้คำแนะนำเพื่อนในฉาก เพื่อนคนนั้นได้ +10% กับ Test";
const REAR_LINE = 'ถ้าอยู่ห่างจาก Front Line มากกว่าเพื่อนที่มี Halo อย่างน้อยหนึ่งคน การโจมตีใส่คุณได้ −2';

const BODY = { base: 15, perTen: 2, robot: 5, hard: 3, hardMax: 15 };
const BODY_WOUNDS = [
  { n: 'ปกติ', e: 'Body มากกว่า 0' },
  { n: 'Hurt', e: 'ทุก Test −10% และ Attack −2 โดนอีกครั้งเลื่อนขั้น' },
  { n: 'Injured', e: 'โจมตีและใช้ Technique ไม่ได้ เพื่อนทุกคนเสีย Momentum −1' },
  { n: 'Incapacitated', e: 'หมดสติ เพื่อนทุกคนเสีย Momentum −2 ทีมได้ Cost +2' },
  { n: 'Dying', e: 'ตายถ้าไม่ได้รับการรักษาก่อนจบรอบถัดไป' },
];

// skill สี่รายการ, Specialty, ของติดตัว, Credit เริ่มต้น, รายได้ต่อ Episode
const BACKGROUNDS = [
  { id: 'business', n: 'Business Owner', bonus: [['Speech', 15], ['Social', 15], ['Formal', 10], ['Streetwise', 10]], spec: ['Social', 'Business'], item: 'Business Card', start: 60000, income: 25000, e: 'หนึ่งครั้งต่อ Episode โทรหาผู้ติดต่อ ซื้อของลด 20% หรือขอข้อมูลในวงการ' },
  { id: 'shop', n: 'Shopkeeper', bonus: [['Social', 15], ['Streetwise', 15], ['Speech', 10], ['Natural', 10]], spec: ['Social', 'ลูกค้าประจำ'], item: 'กุญแจร้าน', start: 30000, income: 10000, e: 'ร้านของคุณเป็นที่หลบภัย พักที่ร้านถือว่าพักจริง' },
  { id: 'mechanic', n: 'Mechanic', bonus: [['Mechanics', 15], ['Driving', 15], ['Computers', 10], ['Athletics', 10]], spec: ['Mechanics', 'ยานพาหนะ'], item: 'Duct Tape', start: 30000, income: 12000, e: 'เติม Duct Tape ฟรีทุกครั้งที่กลับถึงอู่' },
  { id: 'doctor', n: 'Doctor', bonus: [['Medical', 15], ['Natural', 15], ['Formal', 10], ['Social', 10]], spec: ['Medical', 'Trauma'], item: 'First Aid Kit', start: 30000, income: 18000, e: 'เริ่มพร้อม First Aid Kit' },
  { id: 'corporate', n: 'Corporate', bonus: [['Speech', 15], ['Social', 15], ['Computers', 10], ['Streetwise', 10]], spec: ['Speech', 'Negotiation'], item: 'บัตรบริษัท', start: 30000, income: 20000, e: 'จ่ายค่าใช้จ่ายเรื่องงานด้วยเงินบริษัท แล้วบริษัทจะถามว่าเอาไปทำอะไร' },
  { id: 'schale', n: 'Schale Staff', bonus: [['Tactics', 15], ['Social', 15], ['History', 10], ['Speech', 10]], spec: ['Social', 'Schale'], item: 'Schale ID Card', start: 30000, income: 15000, e: 'ผ่านด่านของสภานักเรียนกลางได้ และ +10% กับ Social เมื่ออ้างชื่อ Schale' },
  { id: 'researcher', n: 'Researcher', bonus: [['Supernal', 15], ['Lore', 15], ['Formal', 10], ['Medical', 10]], spec: ['Lore', 'Halo Studies'], item: 'ชุดเครื่องมือภาคสนาม', start: 30000, income: 15000, e: '+10% กับ Test วิเคราะห์ของหรือตัวอย่างในพื้นที่' },
  { id: 'pmc', n: 'PMC Trooper', bonus: [['Marksmanship', 15], ['Endurance', 15], ['Tactics', 10], ['Self-Defense', 10]], spec: ['Tactics', 'Fireteam'], item: 'Frag Grenade', start: 30000, income: 15000, e: 'เริ่มพร้อม Frag Grenade' },
  { id: 'merc', n: 'Contractor', bonus: [['Marksmanship', 15], ['Recon', 15], ['Tactics', 10], ['Endurance', 10]], spec: ['Tactics', 'Security'], item: 'Light Armor มือสอง', start: 30000, income: 15000, e: 'ใส่ Light Armor ได้ทุก Class' },
  { id: 'officer', n: 'District Officer', bonus: [['Self-Defense', 15], ['Streetwise', 15], ['Driving', 10], ['Formal', 10]], spec: ['Streetwise', 'กฎของเขต'], item: 'Flashbang', start: 30000, income: 12000, e: 'เริ่มพร้อม Flashbang' },
  { id: 'broker', n: 'Black Market Broker', bonus: [['Streetwise', 15], ['Speech', 15], ['Recon', 10], ['Computers', 10]], spec: ['Streetwise', 'Black Market'], item: 'Smoke Grenade', start: 30000, income: 15000, e: 'หนึ่งครั้งต่อ Episode ซื้อของผิดกฎหมายหนึ่งชิ้นโดยไม่ต้องทอยหาแหล่ง' },
  { id: 'journalist', n: 'Journalist', bonus: [['Recon', 15], ['Speech', 15], ['Computers', 10], ['Social', 10]], spec: ['Recon', 'Investigation'], item: 'กล้องและเครื่องอัดเสียง', start: 30000, income: 10000, e: 'หลักฐานที่บันทึกได้ใช้กดดันในฉาก Social ได้ +20% หนึ่งครั้งต่อชิ้น' },
  { id: 'courier', n: 'Courier', bonus: [['Driving', 15], ['Athletics', 15], ['Streetwise', 10], ['Agility', 10]], spec: ['Driving', 'ทางลัดในเมือง'], item: 'Energy Drink', start: 30000, income: 10000, e: 'แลกช่อง Utility เป็นยานพาหนะแล้วได้ Vehicle Mod ฟรีหนึ่งอย่าง' },
  { id: 'visitor', n: 'Visitor', only: 'outsider', bonus: [['Survival', 15], ['Natural', 15], ['Formal', 10], ['Agility', 10]], spec: ['Survival', 'โลกภายนอก'], item: 'ของจากโลกเดิม', start: 20000, income: 5000, e: 'หนึ่งครั้งต่อ Episode ใช้ของชิ้นนั้นแก้ปัญหาได้หนึ่งครั้ง' },
  { id: 'nameless', n: 'Nameless', only: 'outsider', bonus: [['Recon', 15], ['Lore', 15], ['Survival', 10], ['Self-Defense', 10]], spec: ['Lore', 'ความทรงจำที่หายไป'], item: '', start: 0, income: 0, e: 'ไม่มีของติดตัว เริ่มด้วย Adult Edge เพิ่มหนึ่งอย่าง' },
];

const ADULT_EDGES = [
  { n: 'Command Voice', e: 'หนึ่งครั้งต่อรอบ เพื่อนที่ได้ยินคุณได้ +4 กับ Reposition' },
  { n: 'Signature Authority', e: 'หนึ่งครั้งต่อ Episode ลงชื่อรับผิดชอบแทนนักเรียน โทษทางเรื่องราวตกที่คุณแทน' },
  { n: 'Wallet', e: 'รายได้ต่อ Episode ×2 และจ่าย Call in Assistance ด้วย 5,000 Credit แทน Momentum ได้' },
  { n: 'Grit', e: 'หนึ่งครั้งต่อการรบ เมื่อจะได้รับ Body Wound ทอย Endurance (Average) ถ้าผ่าน ไม่ได้รับ' },
  { n: "Outsider's Eye", only: 'outsider', e: '+20% กับ Recon และ Lore เมื่อเรื่องเกี่ยวกับสิ่งผิดปกติของโลก' },
  { n: "Everyone's Grown-up", e: 'นักเรียน NPC ที่ยังไม่เป็นศัตรู เริ่มด้วยท่าทีต่อคุณดีขึ้นหนึ่งขั้น' },
];

const STUDENT_START = 10000;
UTILITIES.push(['First Aid Kit', 'ฟื้น Body 1d6+2 หรือลบ Damaged ช่วยคน Dying ได้โดยไม่ต้องทอย (หุ่นยนต์ได้ผลครึ่งเดียว)', 1500]);
const SHOP_EXTRA = [['Backup Core', 'หุ่นยนต์เท่านั้น: ถ้าตาย ได้ร่างใหม่ใน Episode ถัดไป ใช้ได้ครั้งเดียว', 20000]];
PROPOSALS.push(['กฎตัวละครไร้ Halo ทั้งหมด (O-01 ถึง O-11)', 'Body, Origin, Background, สังกัด, Adult Edge และเงินเริ่มต้น มาจากเล่ม Outside the Kivotos ยังไม่ผ่านการทดสอบเล่น']);

// ตัวละครตัวอย่างจากบทที่ 2 ของเล่ม Outside the Kivotos
const SAMPLE_RICHTER = {
  name: 'Richter', origin: 'outsider', bg: 'business', affil: 'millennium', club: 'บริษัทอะไหล่เครื่องจักร',
  concept: 'เจ้าของบริษัทขายอะไหล่เครื่องจักรที่รวยมาก', teamRole: 'อยู่หลังสุด ให้ Gearbox ขวางกระสุน',
  subj: { civics: 8, drill: 3, physical: 4, sciences: 7, technical: 8 },
  sp: { Speech: 25, Streetwise: 20, History: 15, Lore: 20, Tactics: 15, Marksmanship: 15, Endurance: 20, Athletics: 10, Agility: 10, Social: 30, Formal: 25, Natural: 15, Mechanics: 40, Computers: 20, Driving: 20 },
  pSpec: { skill: 'Mechanics', name: 'Machine Parts' }, originSpec: { skill: 'Speech', name: 'Negotiation' },
  cls: 'Support', sub: 'Engineer', techs: ['Quick Fix', 'Field Fortification'], edges: ['Wallet'],
  weapon: { type: 'HG', name: '' }, armor: 'Formal Wear', utils: ['First Aid Kit', 'Flashbang', 'Duct Tape'],
  free: { type: '', name: 'Gearbox', mods: [] }, momotalk: 'ใบส่งของอยู่ในแฟ้ม เซ็นด้วย',
  credit: 60000, ledger: [{ id: 'start', amt: 60000, note: 'เงินเริ่มต้น', when: '' }],
};
