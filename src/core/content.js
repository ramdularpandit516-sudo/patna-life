// Curated game content for Patna Life. Coordinates are local metres derived from real OSM points
// (origin: 25.6125 N, 85.1500 E; +x east, +z south). See tools/process_osm.py.

export const WORLD = { lat0: 25.6125, lon0: 85.1500, mLat: 110850, mLon: 100450, spawn: [-610, -365], spawnHeading: Math.PI * 0.92 };

export const COLORS = {
  skin: ['#8d5a3b', '#a86e48', '#c58f67', '#d8a985', '#6f4630'],
  outfit: ['#e07a3f', '#2f8f83', '#c8483f', '#3d6fb4', '#7b4fa0', '#d7a630', '#e8e1d2', '#32414b', '#d65a8a', '#4f8a4f'],
  hair: ['#15120f', '#241812', '#3b2a20', '#5a4030', '#1c1c22'],
};

export const ITEMS = {
  // street food & drinks
  chai: { en: 'Chai', hi: 'चाय', price: 15, kind: 'drink', energy: 14, icon: '🫖' },
  samosa: { en: 'Samosa', hi: 'समोसा', price: 20, kind: 'food', energy: 18, icon: '🥟' },
  litti: { en: 'Sattu Litti', hi: 'सत्तू लिट्टी', price: 30, kind: 'food', energy: 28, icon: '🍘' },
  water: { en: 'Water Bottle', hi: 'पानी की बोतल', price: 20, kind: 'drink', energy: 15, icon: '💧' },
  litti_chokha: { en: 'Litti Chokha', hi: 'लिट्टी चोखा', price: 60, kind: 'food', energy: 46, icon: '🍛' },
  sattu_paratha: { en: 'Sattu Paratha', hi: 'सत्तू पराठा', price: 45, kind: 'food', energy: 36, icon: '🫓' },
  thali: { en: 'Bihar Thali', hi: 'बिहारी थाली', price: 120, kind: 'food', energy: 62, icon: '🍽️' },
  lassi: { en: 'Lassi', hi: 'लस्सी', price: 40, kind: 'drink', energy: 26, icon: '🥛' },
  jalebi: { en: 'Jalebi', hi: 'जलेबी', price: 30, kind: 'food', energy: 22, icon: '🍥' },
  kachori: { en: 'Kachori', hi: 'कचौरी', price: 20, kind: 'food', energy: 20, icon: '🥯' },
  // grocery
  atta: { en: 'Wheat Atta (1kg)', hi: 'गेहूं का आटा (1kg)', price: 55, kind: 'grocery', icon: '🌾' },
  chawal: { en: 'Rice (1kg)', hi: 'चावल (1kg)', price: 70, kind: 'grocery', icon: '🍚' },
  dal: { en: 'Dal (500g)', hi: 'दाल (500g)', price: 90, kind: 'grocery', icon: '🫘' },
  chini: { en: 'Sugar (500g)', hi: 'चीनी (500g)', price: 45, kind: 'grocery', icon: '🧂' },
  chai_patti: { en: 'Chai Patti', hi: 'चाय पत्ती', price: 120, kind: 'grocery', icon: '🍃' },
  biscuit: { en: 'Biscuit Pack', hi: 'बिस्किट', price: 20, kind: 'food', energy: 10, icon: '🍪' },
  milk: { en: 'Milk (500ml)', hi: 'दूध (500ml)', price: 30, kind: 'drink', energy: 16, icon: '🥛' },
  oil: { en: 'Mustard Oil (1L)', hi: 'सरसों तेल (1L)', price: 140, kind: 'grocery', icon: '🧴' },
  salt: { en: 'Salt', hi: 'नमक', price: 20, kind: 'grocery', icon: '🧂' },
  maggi: { en: 'Maggi Noodles', hi: 'मैगी', price: 25, kind: 'food', energy: 30, icon: '🍜' },
  // medical
  paracetamol: { en: 'Paracetamol', hi: 'पैरासिटामोल', price: 25, kind: 'medicine', health: 20, icon: '💊' },
  ors: { en: 'ORS Sachet', hi: 'ओआरएस', price: 20, kind: 'medicine', health: 18, icon: '🧪' },
  bandage: { en: 'Bandage', hi: 'पट्टी', price: 35, kind: 'medicine', health: 15, icon: '🩹' },
  cough_syrup: { en: 'Cough Syrup', hi: 'खांसी की दवा', price: 85, kind: 'medicine', health: 30, icon: '🧴' },
  // clothing
  kurta: { en: 'Cotton Kurta', hi: 'सूती कुर्ता', price: 650, kind: 'clothing', icon: '👕' },
  saree: { en: 'Tussar Saree', hi: 'टसर साड़ी', price: 1200, kind: 'clothing', icon: '🥻' },
  gamcha: { en: 'Bihari Gamcha', hi: 'बिहारी गमछा', price: 120, kind: 'clothing', icon: '🧣' },
  tshirt: { en: 'Patna T-Shirt', hi: 'पटना टी-शर्ट', price: 350, kind: 'clothing', icon: '👚' },
  // electronics
  earbuds: { en: 'Earbuds', hi: 'ईयरबड्स', price: 799, kind: 'electronics', icon: '🎧' },
  phone_cover: { en: 'Phone Cover', hi: 'फोन कवर', price: 199, kind: 'electronics', icon: '📱' },
  table_fan: { en: 'Table Fan', hi: 'टेबल फैन', price: 1499, kind: 'electronics', icon: '🌀' },
  cooler: { en: 'Air Cooler', hi: 'एयर कूलर', price: 6999, kind: 'electronics', icon: '❄️' },
  // vehicles (showroom; delivered to you, not kept in bag)
  cycle: { en: 'Bihar Cycle', hi: 'बिहारी साइकिल', price: 3500, kind: 'vehicle', vtype: 'cycle', icon: '🚲', max: 1 },
  scooter: { en: 'Activa Scooter', hi: 'स्कूटर', price: 38000, kind: 'vehicle', vtype: 'scooter', icon: '🛵', max: 1 },
  auto_vehicle: { en: 'Patna Auto', hi: 'पटना ऑटो', price: 115000, kind: 'vehicle', vtype: 'auto', icon: '🛺', max: 1 },
  sedan_vehicle: { en: 'Family Sedan', hi: 'सेडान कार', price: 320000, kind: 'vehicle', vtype: 'sedan', icon: '🚗', max: 1 },
};

export const VEHICLE_SPECS = {
  auto: { en: 'Patna Auto', hi: 'पटना ऑटो', maxSpeed: 14.5, accel: 5.0, turn: 1.9, fuelCap: 100, fuelUse: 0.030, halfW: 0.72, halfL: 1.25, seatH: 0.95, horn: 'auto' },
  taxi_auto: { en: 'Taxi Auto', hi: 'टैक्सी ऑटो', maxSpeed: 15.0, accel: 5.2, turn: 1.9, fuelCap: 100, fuelUse: 0.030, halfW: 0.72, halfL: 1.25, seatH: 0.95, horn: 'auto' },
  erickshaw: { en: 'Delivery E-Rickshaw', hi: 'डिलीवरी ई-रिक्शा', maxSpeed: 13.5, accel: 4.6, turn: 1.8, fuelCap: 100, fuelUse: 0.018, halfW: 0.78, halfL: 1.35, seatH: 1.0, horn: 'auto' },
  sedan: { en: 'White Sedan', hi: 'सफेद सेडान', maxSpeed: 24, accel: 7.2, turn: 1.55, fuelCap: 100, fuelUse: 0.050, halfW: 0.9, halfL: 2.15, seatH: 0.72, horn: 'car' },
  scooter: { en: 'Scooter', hi: 'स्कूटर', maxSpeed: 18, accel: 6.0, turn: 2.1, fuelCap: 100, fuelUse: 0.028, halfW: 0.42, halfL: 0.9, seatH: 0.78, horn: 'bike' },
  bike: { en: 'Motorcycle', hi: 'मोटरसाइकिल', maxSpeed: 21, accel: 7.4, turn: 1.85, fuelCap: 100, fuelUse: 0.036, halfW: 0.38, halfL: 0.95, seatH: 0.8, horn: 'bike' },
  cycle: { en: 'Bihar Cycle', hi: 'बिहारी साइकिल', maxSpeed: 6.5, accel: 2.1, turn: 2.4, fuelCap: 0, fuelUse: 0, halfW: 0.32, halfL: 0.85, seatH: 0.9, horn: 'cycle' },
  bus: { en: 'Patna City Bus', hi: 'पटना सिटी बस', maxSpeed: 13, accel: 3.4, turn: 1.1, fuelCap: 100, fuelUse: 0.07, halfW: 1.25, halfL: 5.2, seatH: 1.2, horn: 'bus' },
  truck: { en: 'Truck', hi: 'ट्रक', maxSpeed: 12, accel: 3.0, turn: 1.0, fuelCap: 100, fuelUse: 0.08, halfW: 1.3, halfL: 4.2, seatH: 1.4, horn: 'bus' },
};

// ---------------------------------------------------------------------------
// Real places, curated game spots
// ---------------------------------------------------------------------------
export const SHOPS = {
  chai: {
    id: 'chai', kind: 'stall', pos: [-590, -300], heading: Math.PI * 0.84, icon: '☕', color: '#f2a33a',
    name: { en: 'Ramu Chai Stall', hi: 'रामू चाय स्टॉल' }, npcId: 'ramu', hours: [6, 23],
    sells: ['chai', 'samosa', 'litti', 'water'], buys: [],
    blurb: { en: 'Kulhad chai, garam samosa and Patna gossip since 1998.', hi: '1998 से कुल्हड़ चाय, गरम समोसा और पटना की गपशप।' },
  },
  litti: {
    id: 'litti', kind: 'restaurant', pos: [-610, -154], heading: Math.PI * 0.2, icon: '🍛', color: '#d2603a',
    name: { en: 'Litti Chokha Rasoi', hi: 'लिट्टी चोखा रसोई' }, npcId: 'litti_bhaiya', hours: [8, 23],
    sells: ['litti_chokha', 'sattu_paratha', 'thali', 'lassi', 'jalebi', 'kachori', 'litti'],
    buys: ['litti', 'kachori'],
    blurb: { en: 'Sattu-koota litti roasted on cow-dung cakes, with desi ghee chokha.', hi: 'देसी घी चोखा के साथ उपले पर सिंकी लिट्टी।' },
  },
  grocery: {
    id: 'grocery', kind: 'shop', pos: [-1278, 615], heading: Math.PI * 0.15, icon: '🛒', color: '#3f8f5c',
    name: { en: 'Fraser Road Grocery', hi: 'फ्रेजर रोड किराना' }, npcId: 'grocery_bhai', hours: [7, 22],
    sells: ['atta', 'chawal', 'dal', 'chini', 'chai_patti', 'biscuit', 'milk', 'oil', 'salt', 'maggi', 'water', 'chai', 'samosa'],
    buys: ['atta', 'chawal', 'dal', 'chini', 'chai_patti', 'biscuit', 'milk', 'oil', 'salt', 'maggi', 'water'],
    blurb: { en: 'Your neighbourhood kirana store near Patna Junction.', hi: 'पटना जंक्शन के पास आपकी मोहल्ले की किराना दुकान।' },
  },
  medical: {
    id: 'medical', kind: 'shop', pos: [454, -781], heading: Math.PI * 0.5, icon: '💊', color: '#2d8fb3',
    name: { en: 'Patna Medical Store', hi: 'पटना मेडिकल स्टोर' }, npcId: 'medical_didi', hours: [0, 24],
    sells: ['paracetamol', 'ors', 'bandage', 'cough_syrup'], buys: ['paracetamol', 'ors', 'bandage', 'cough_syrup'],
    blurb: { en: '24-hour chemist near PMCH. Generic medicines, quick advice.', hi: 'पीएमसीएच के पास 24 घंटे की केमिस्ट दुकान।' },
  },
  clothing: {
    id: 'clothing', kind: 'shop', pos: [-1240, 560], heading: Math.PI * 0.15, icon: '👕', color: '#a94b86',
    name: { en: 'Fraser Market Kapde', hi: 'फ्रेजर मार्केट कपड़े' }, npcId: 'fashion_didi', hours: [9, 21],
    sells: ['kurta', 'saree', 'gamcha', 'tshirt'], buys: ['kurta', 'saree', 'gamcha', 'tshirt'],
    blurb: { en: 'Cotton kurtas, tussar silk sarees and colourful gamchas.', hi: 'सूती कुर्ते, टसर साड़ियां और रंग-बिरंगे गमछे।' },
  },
  electronics: {
    id: 'electronics', kind: 'shop', pos: [-3607, -474], heading: Math.PI * 0.25, icon: '📱', color: '#5a63c9',
    name: { en: 'Boring Road Electronics', hi: 'बोरिंग रोड इलेक्ट्रॉनिक्स' }, npcId: 'electronics_bhaiya', hours: [9, 21],
    sells: ['earbuds', 'phone_cover', 'table_fan', 'cooler'], buys: ['earbuds', 'phone_cover', 'table_fan', 'cooler'],
    blurb: { en: 'Phones, earbuds and coolers at the Boring Road crossing.', hi: 'बोरिंग रोड क्रॉसिंग पर फोन, ईयरबड्स और कूलर।' },
  },
  showroom: {
    id: 'showroom', kind: 'showroom', pos: [-2235, 862], heading: Math.PI * 0.5, icon: '🛺', color: '#d3a02f',
    name: { en: 'Bailey Road Auto Hub', hi: 'बेली रोड ऑटो हब' }, npcId: 'showroom_ji', hours: [9, 20],
    sells: ['cycle', 'scooter', 'auto_vehicle', 'sedan_vehicle'], buys: [],
    blurb: { en: 'Buy a cycle, scooter, auto or sedan — delivered outside the showroom.', hi: 'साइकिल, स्कूटर, ऑटो या सेडान खरीदें — शोरूम के बाहर मिलेगी।' },
  },
  property_office: {
    id: 'property_office', kind: 'property', pos: [-1434, 493], heading: Math.PI * 0.5, icon: '🏠', color: '#b7823e',
    name: { en: 'Patna Ghar & Zameen', hi: 'पटना घर और ज़मीन' }, npcId: 'property_ji', hours: [9, 20],
    sells: [], buys: [],
    blurb: { en: 'Buy, rent and decorate homes across Patna.', hi: 'पटना भर में घर खरीदें, किराए पर लें और सजाएं।' },
  },
};

export const LANDMARKS = [
  { id: 'gandhi_maidan', pos: [-497, -578], radius: 430, map: true, prio: 1, name: { en: 'Gandhi Maidan', hi: 'गांधी मैदान' }, desc: { en: 'The 1.2 km-long historic ground where Patna gathers for rallies, cricket and evening walks.', hi: '1.2 किमी लंबा ऐतिहासिक मैदान, जहाँ पटना रैलियों, क्रिकेट और शाम की सैर के लिए जमा होता है।' } },
  { id: 'golghar', pos: [-1102, -829], radius: 150, map: true, prio: 1, name: { en: 'Golghar', hi: 'गोलघर' }, desc: { en: 'The 1786 beehive-shaped granary built by Captain John Garstin, with 145 spiral steps and a Ganga view.', hi: 'कैप्टन जॉन गार्स्टिन द्वारा 1786 में बनवाया गया मधुमक्खी के छत्ते जैसा अन्न भंडार, 145 घुमावदार सीढ़ियां और गंगा का नज़ारा।' } },
  { id: 'patna_junction', pos: [-1270, 1105], radius: 160, map: true, prio: 1, name: { en: 'Patna Junction', hi: 'पटना जंक्शन' }, desc: { en: 'The busy East Central Railway hub — howrah, Delhi and Patna Sahib trains all pass through here.', hi: 'व्यस्त पूर्व मध्य रेलवे स्टेशन — हावड़ा, दिल्ली और पटना साहिब की गाड़ियां यहीं से गुजरती हैं।' } },
  { id: 'fraser_road', pos: [-1275, 754], radius: 170, map: true, prio: 2, name: { en: 'Fraser Road', hi: 'फ्रेजर रोड' }, desc: { en: 'Patna’s commercial spine connecting Patna Junction with Gandhi Maidan.', hi: 'पटना जंक्शन को गांधी मैदान से जोड़ने वाली शहर की व्यापारिक रीढ़।' } },
  { id: 'boring_road', pos: [-3637, -443], radius: 300, map: true, prio: 1, name: { en: 'Boring Road Crossing', hi: 'बोरिंग रोड क्रॉसिंग' }, desc: { en: 'The heart of north-west Patna: coaching centres, cafés, clinics and the Boring Canal.', hi: 'उत्तर-पश्चिम पटना का दिल: कोचिंग, कैफे, क्लिनिक और बोरिंग नहर।' } },
  { id: 'kankarbagh', pos: [291, 1626], radius: 380, map: true, prio: 1, name: { en: 'Kankarbagh', hi: 'कंकड़बाग' }, desc: { en: 'One of Asia’s largest residential colonies — markets, hospitals, parks and lanes full of life.', hi: 'एशिया की सबसे बड़ी आवासीय कॉलोनियों में से एक — बाज़ार, अस्पताल, पार्क और जान से भरी गलियां।' } },
  { id: 'rajendra_nagar', pos: [1340, 1010], radius: 270, map: true, prio: 2, name: { en: 'Rajendra Nagar', hi: 'राजेंद्र नगर' }, desc: { en: 'Planned colony around Rajendra Nagar Terminal, known for schools and quiet tree-lined roads.', hi: 'राजेंद्र नगर टर्मिनल के आसपास बसी व्यवस्थित कॉलोनी, स्कूलों और पेड़ों वाली सड़कों के लिए मशहूर।' } },
  { id: 'bailey_road', pos: [-2235, 862], radius: 230, map: true, prio: 2, name: { en: 'Bailey Road', hi: 'बेली रोड' }, desc: { en: 'Wide arterial road running west from the city centre towards Danapur and the airport.', hi: 'शहर के बीच से दानापुर और हवाई अड्डे की ओर जाने वाली चौड़ी मुख्य सड़क।' } },
  { id: 'ashok_rajpath', pos: [505, -669], radius: 230, map: true, prio: 2, name: { en: 'Ashok Rajpath · Patna College', hi: 'अशोक राजपथ · पटना कॉलेज' }, desc: { en: 'The historic riverside education road — Patna College, Patna Science College and Patna University.', hi: 'नदी किनारे की ऐतिहासिक शिक्षा सड़क — पटना कॉलेज, पटना साइंस कॉलेज और पटना विश्वविद्यालय।' } },
  { id: 'patna_sahib', pos: [8020, 1822], radius: 240, map: true, prio: 1, name: { en: 'Takht Sri Patna Sahib', hi: 'तख्त श्री पटना साहिब' }, desc: { en: 'Birthplace of Guru Gobind Singh ji, the tenth Sikh Guru. The golden dome is visible across Patna City.', hi: 'दसवें सिख गुरु, श्री गुरु गोबिंद सिंह जी की जन्मस्थली। सुनहरा गुंबद पूरे पटना सिटी से दिखता है।' } },
  { id: 'ganga_riverfront', pos: [3304, -784], radius: 190, map: true, prio: 2, name: { en: 'Ganga Riverfront', hi: 'गंगा तट' }, desc: { en: 'Ghats, evening aarti and cool river breeze along the Patna riverfront.', hi: 'पटना तट पर घाट, शाम की आरती और गंगा की ठंडी हवा।' } },
  { id: 'marine_drive', pos: [804, -1132], radius: 230, map: true, prio: 2, name: { en: 'Patna Marine Drive', hi: 'पटना मरीन ड्राइव' }, desc: { en: 'The JP Ganga Path expressway sweeping along the Ganga — Patna’s favourite long drive.', hi: 'गंगा के किनारे दौड़ता जेपी गंगा पथ — पटना की पसंदीदा लॉन्ग ड्राइव।' } },
  { id: 'eco_park', pos: [-3648, 1545], radius: 280, map: true, prio: 3, name: { en: 'Eco Park', hi: 'इको पार्क' }, desc: { en: 'A green lung in west Patna for morning walks and family picnics.', hi: 'पश्चिमी पटना का हरा-भरा पार्क, सुबह की सैर और पिकनिक के लिए।' } },
  { id: 'gandhi_setu', pos: [5730, -960], radius: 330, map: true, prio: 2, name: { en: 'Mahatma Gandhi Setu', hi: 'महात्मा गांधी सेतु' }, desc: { en: 'One of India’s longest river bridges, carrying NH-22 across the Ganga to Hajipur.', hi: 'गंगा पर हाजीपुर तक जाने वाला भारत के सबसे लंबे नदी पुलों में से एक, एनएच-22।' } },
  { id: 'pmch', pos: [1018, -870], radius: 140, map: true, prio: 3, name: { en: 'Patna Medical College & Hospital', hi: 'पटना मेडिकल कॉलेज अस्पताल' }, desc: { en: 'One of eastern India’s oldest and busiest government hospitals, founded in 1925.', hi: 'पूर्वी भारत के सबसे पुराने और व्यस्त सरकारी अस्पतालों में से एक, 1925 में स्थापित।' } },
  { id: 'kumhrar', pos: [3500, 1480], radius: 260, map: true, prio: 3, name: { en: 'Kumhrar Excavation Park', hi: 'कुम्हरार उत्खनन पार्क' }, desc: { en: 'Archaeological remains of ancient Pataliputra, including the Mauryan pillared hall.', hi: 'प्राचीन पाटलिपुत्र के पुरातात्विक अवशेष, मौर्यकालीन स्तंभों वाला सभागार।' } },
];

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));

// ---------------------------------------------------------------------------
// Properties & interiors
// ---------------------------------------------------------------------------
export const PROPERTIES = [
  {
    id: 'fraser_room', pos: [-900, -150], icon: '🏠', price: 0, rent: 120, deposit: 0, rentOnly: true, startingRented: true,
    name: { en: 'Fraser Road Kiraya Kamra', hi: 'फ्रेजर रोड किराया कमरा' },
    blurb: { en: 'Your modest rented room near Exhibition Road. A bed, a fan, a TV and a chulha — a Patna beginning.', hi: 'एग्जीबिशन रोड के पास आपका छोटा किराए का कमरा। बिस्तर, पंखा, टीवी और चूल्हा — पटना की शुरुआत।' },
    theme: { wall: '#e6d6bb', wall2: '#c9a77f', floor: '#8a5a3a', trim: '#5b3a28', accent: '#d67a35' },
  },
  {
    id: 'kankarbagh_niwas', pos: [474, 1940], icon: '🏡', price: 38000, rent: 220, deposit: 2500, rentOnly: false,
    name: { en: 'Kankarbagh Niwas', hi: 'कंकड़बाग निवास' },
    blurb: { en: 'A compact independent house in Kankarbagh with a courtyard feel and a rooftop water tank.', hi: 'कंकड़बाग में छोटा आंगन जैसा इंडिपेंडेंट घर, छत पर पानी की टंकी।' },
    theme: { wall: '#d9e2d2', wall2: '#a9bfa0', floor: '#b8a890', trim: '#4c5a48', accent: '#3f8f6a' },
  },
  {
    id: 'boring_flat', pos: [-3450, -635], icon: '🏢', price: 95000, rent: 420, deposit: 8000, rentOnly: false,
    name: { en: 'Boring Road Apartment', hi: 'बोरिंग रोड फ्लैट' },
    blurb: { en: 'A bright 2BHK-style flat steps from Boring Road crossing, coaching hubs and cafés.', hi: 'बोरिंग रोड क्रॉसिंग, कोचिंग और कैफे के पास रोशनी से भरा फ्लैट।' },
    theme: { wall: '#e4e1ef', wall2: '#b9b3d6', floor: '#9b8c7a', trim: '#4a4262', accent: '#7a5bc7' },
  },
  {
    id: 'rajendra_sadan', pos: [1349, 942], icon: '🏘️', price: 65000, rent: 320, deposit: 5000, rentOnly: false,
    name: { en: 'Rajendra Nagar Sadan', hi: 'राजेंद्र नगर सदन' },
    blurb: { en: 'A quiet family home near Rajendra Nagar Terminal with a study corner and cool tiled floor.', hi: 'राजेंद्र नगर टर्मिनल के पास शांत पारिवारिक घर, पढ़ाई का कोना और ठंडा टाइल फर्श।' },
    theme: { wall: '#f0dfc8', wall2: '#d4b38c', floor: '#9d6c4c', trim: '#5c3e2c', accent: '#c46d3b' },
  },
  {
    id: 'sahib_haveli', pos: [7892, 1780], icon: '🕌', price: 145000, rent: 600, deposit: 10000, rentOnly: false,
    name: { en: 'Patna Sahib Haveli', hi: 'पटना साहिब हवेली' },
    blurb: { en: 'A heritage-style haveli in Patna City with arched niches, warm terracotta and a golden-hour glow.', hi: 'पटना सिटी में विरासत जैसी हवेली, मेहराबें, गर्म टेराकोटा और सुनहरी शाम।' },
    theme: { wall: '#f2d7b4', wall2: '#d99a6c', floor: '#7f5239', trim: '#5b2e1c', accent: '#d99b2b' },
  },
];

export const PROPERTY_BY_ID = Object.fromEntries(PROPERTIES.map((p) => [p.id, p]));

export const DECOR = {
  plant: { en: 'Money plant', hi: 'मनी प्लांट', price: 250, icon: '🪴' },
  sofa: { en: 'Sofa set', hi: 'सोफा सेट', price: 3500, icon: '🛋️' },
  shelf: { en: 'Bookshelf', hi: 'किताबों की अलमारी', price: 2200, icon: '📚' },
  cooler: { en: 'Air cooler', hi: 'कूलर', price: 5500, icon: '❄️' },
  charpai: { en: 'Charpai', hi: 'चारपाई', price: 1800, icon: '🛏️' },
  art: { en: 'Madhubani wall art', hi: 'मधुबनी पेंटिंग', price: 650, icon: '🖼️' },
};

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------
export const JOBS = [
  {
    id: 'chai_helper', pos: [-590, -300], npcId: 'ramu', icon: '☕', profession: { en: 'Chai Stall Helper', hi: 'चाय स्टॉल सहायक' },
    title: { en: 'Chai Stall Helper', hi: 'चाय स्टॉल सहायक' }, site: { en: 'Ramu Chai Stall, Gandhi Maidan', hi: 'रामू चाय स्टॉल, गांधी मैदान' },
    type: 'local', verb: { en: 'Brew & serve chai', hi: 'चाय बनाओ और परोसो' }, taskSec: 2.2, steps: 3, pay: 240, hours: [6, 23], energy: 2,
    blurb: { en: 'Boil milk, toss in patti and adrak, and serve three steaming kullhads.', hi: 'दूध उबालो, पत्ती-अदरक डालो और तीन गरम कुल्हड़ परोसो।' },
  },
  {
    id: 'waiter', pos: [-610, -154], npcId: 'litti_bhaiya', icon: '🍛', profession: { en: 'Restaurant Helper', hi: 'रेस्टोरेंट सहायक' },
    title: { en: 'Restaurant Helper', hi: 'रेस्टोरेंट सहायक' }, site: { en: 'Litti Chokha Rasoi', hi: 'लिट्टी चोखा रसोई' },
    type: 'local', verb: { en: 'Serve a hot litti plate', hi: 'गरम लिट्टी की प्लेट परोसो' }, taskSec: 2.0, steps: 3, pay: 260, hours: [8, 23], energy: 2,
    blurb: { en: 'Carry sizzling plates from the chulha to hungry customers.', hi: 'चूल्हे से गरम प्लेटें भूखे ग्राहकों तक पहुँचाओ।' },
  },
  {
    id: 'shop_assistant', pos: [-1278, 615], npcId: 'grocery_bhai', icon: '🛒', profession: { en: 'Shop Assistant', hi: 'दुकान सहायक' },
    title: { en: 'Shop Assistant', hi: 'दुकान सहायक' }, site: { en: 'Fraser Road Grocery', hi: 'फ्रेजर रोड किराना' },
    type: 'local', verb: { en: 'Pack & bill a customer', hi: 'ग्राहक का सामान पैक करो' }, taskSec: 2.4, steps: 3, pay: 300, hours: [7, 22], energy: 2,
    blurb: { en: 'Weigh atta, pack dal, make the bill and hand over the change.', hi: 'आटा तोलो, दाल पैक करो, बिल बनाओ और खुले पैसे लौटाओ।' },
  },
  {
    id: 'delivery', pos: [-1278, 615], npcId: 'grocery_bhai', icon: '📦', profession: { en: 'Delivery Partner', hi: 'डिलीवरी पार्टनर' },
    title: { en: 'Delivery Partner', hi: 'डिलीवरी पार्टनर' }, site: { en: 'Fraser Road Grocery', hi: 'फ्रेजर रोड किराना' },
    type: 'waypoints', verb: { en: 'Pick up parcels', hi: 'पार्सल उठाओ' }, pickVerb: { en: 'Pick up parcel', hi: 'पार्सल उठाओ' }, dropVerb: { en: 'Deliver parcel', hi: 'पार्सल पहुँचाओ' },
    stops: [{ pos: [-1215, 1120], name: { en: 'Patna Junction', hi: 'पटना जंक्शन' } }, { pos: [291, 1626], name: { en: 'Kankarbagh Mor', hi: 'कंकड़बाग मोड़' } }, { pos: [1340, 950], name: { en: 'Rajendra Nagar', hi: 'राजेंद्र नगर' } }],
    stopRadius: 13, taskSec: 1.6, steps: 4, pay: 620, hours: [7, 21], energy: 3, workVehicle: 'erickshaw',
    blurb: { en: 'Take the company e-rickshaw and deliver three parcels across central Patna.', hi: 'कंपनी की ई-रिक्शा लेकर मध्य पटना में तीन पार्सल पहुँचाओ।' },
  },
  {
    id: 'taxi_driver', pos: [-1215, 1146], npcId: 'auto_bhai', icon: '🛺', profession: { en: 'Auto Driver', hi: 'ऑटो ड्राइवर' },
    title: { en: 'Auto Driver', hi: 'ऑटो ड्राइवर' }, site: { en: 'Patna Junction Auto Stand', hi: 'पटना जंक्शन ऑटो स्टैंड' },
    type: 'waypoints', verb: { en: 'Pick up the first fare', hi: 'पहली सवारी बिठाओ' }, pickVerb: { en: 'Pick up passenger', hi: 'सवारी बिठाओ' }, dropVerb: { en: 'Drop passenger', hi: 'सवारी उतारो' },
    stops: [{ pos: [-600, -365], name: { en: 'Gandhi Maidan', hi: 'गांधी मैदान' } }, { pos: [950, -790], name: { en: 'PMCH', hi: 'पीएमसीएच' } }, { pos: [1340, 950], name: { en: 'Rajendra Nagar', hi: 'राजेंद्र नगर' } }],
    stopRadius: 13, taskSec: 1.5, steps: 4, pay: 780, hours: [6, 22], energy: 3, workVehicle: 'taxi_auto',
    blurb: { en: 'Pick up three fares from Patna Junction and drop them across the city in your auto.', hi: 'पटना जंक्शन से तीन सवारियां लेकर शहर में छोड़ो।' },
  },
  {
    id: 'student', pos: [505, -669], npcId: 'professor', icon: '📚', profession: { en: 'Student', hi: 'विद्यार्थी' },
    title: { en: 'College Student', hi: 'कॉलेज विद्यार्थी' }, site: { en: 'Patna College, Ashok Rajpath', hi: 'पटना कॉलेज, अशोक राजपथ' },
    type: 'local', verb: { en: 'Study a unit & take notes', hi: 'एक अध्याय पढ़ो और नोट्स बनाओ' }, taskSec: 2.8, steps: 3, pay: 200, hours: [7, 21], energy: 1,
    blurb: { en: 'Revise three units in the college library for a small scholarship.', hi: 'कॉलेज लाइब्रेरी में तीन अध्याय दोहराओ और छोटी छात्रवृत्ति पाओ।' },
  },
  {
    id: 'mechanic', pos: [-1779, 1316], npcId: 'mechanic_bhai', icon: '🔧', profession: { en: 'Mechanic', hi: 'मैकेनिक' },
    title: { en: 'Auto Mechanic', hi: 'ऑटो मैकेनिक' }, site: { en: 'Patna Auto Works', hi: 'पटना ऑटो वर्क्स' },
    type: 'local', verb: { en: 'Fix an engine / puncture', hi: 'इंजन / पंचर ठीक करो' }, taskSec: 2.5, steps: 3, pay: 380, hours: [8, 20], energy: 3,
    blurb: { en: 'Open the toolbox, fix three jobs and earn your daily hafta.', hi: 'टूलबॉक्स खोलो, तीन काम ठीक करो और दिन की कमाई लो।' },
  },
  {
    id: 'doctor', pos: [940, -786], npcId: 'doctor_madam', icon: '🩺', profession: { en: 'Doctor', hi: 'डॉक्टर' },
    title: { en: 'Doctor', hi: 'डॉक्टर' }, site: { en: 'PMCH OPD, Patna Medical College', hi: 'पीएमसीएच ओपीडी, पटना मेडिकल कॉलेज' },
    type: 'local', verb: { en: 'Check & advise a patient', hi: 'मरीज़ की जांच करो' }, taskSec: 2.6, steps: 3, pay: 560, hours: [8, 20], energy: 2,
    blurb: { en: 'Three OPD check-ups at Patna Medical College Hospital.', hi: 'पटना मेडिकल कॉलेज अस्पताल की ओपीडी में तीन मरीज़ों की जांच।' },
  },
  {
    id: 'teacher', pos: [1023, 1518], npcId: 'teacher_madam', icon: '🏫', profession: { en: 'Teacher', hi: 'शिक्षक' },
    title: { en: 'Teacher', hi: 'शिक्षक' }, site: { en: 'Kendriya Vidyalaya, Kankarbagh', hi: 'केंद्रीय विद्यालय, कंकड़बाग' },
    type: 'local', verb: { en: 'Teach a class lesson', hi: 'कक्षा में पाठ पढ़ाओ' }, taskSec: 2.8, steps: 3, pay: 420, hours: [7, 16], energy: 2,
    blurb: { en: 'Take three lessons at the Kankarbagh school and inspire the next Patna.', hi: 'कंकड़बाग के स्कूल में तीन कक्षाएं लो और अगली पीढ़ी को प्रेरित करो।' },
  },
  {
    id: 'police', pos: [-179, -346], npcId: 'thana_incharge', icon: '🚨', profession: { en: 'Police Mitra', hi: 'पुलिस मित्र' },
    title: { en: 'Police Mitra (Patrol)', hi: 'पुलिस मित्र (गश्त)' }, site: { en: 'Gandhi Maidan Police Station', hi: 'गांधी मैदान थाना' },
    type: 'waypoints', verb: { en: 'Begin the patrol', hi: 'गश्त शुरू करो' }, pickVerb: { en: 'Check patrol point', hi: 'गश्त बिंदु जांचो' }, dropVerb: { en: 'Check patrol point', hi: 'गश्त बिंदु जांचो' },
    stops: [{ pos: [-600, -365], name: { en: 'South Gandhi Maidan', hi: 'दक्षिण गांधी मैदान' } }, { pos: [-590, -300], name: { en: 'Chai stall corner', hi: 'चाय स्टॉल कोना' } }, { pos: [-179, -346], name: { en: 'Gandhi Maidan Thana', hi: 'गांधी मैदान थाना' } }],
    stopRadius: 12, taskSec: 1.5, steps: 4, pay: 420, hours: [0, 24], energy: 2,
    blurb: { en: 'Walk the beat around Gandhi Maidan and check three patrol points.', hi: 'गांधी मैदान के आसपास गश्त लगाओ और तीन बिंदु जांचो।' },
  },
];

JOBS.push({
  id: 'office_associate', pos: [-3592, -452], npcId: 'hr_neha', icon: '💼', profession: { en: 'Company Associate', hi: '\u0915\u0902\u092a\u0928\u0940 \u090f\u0938\u094b\u0938\u093f\u090f\u091f' },
  title: { en: 'Company Associate', hi: '\u0915\u0902\u092a\u0928\u0940 \u090f\u0938\u094b\u0938\u093f\u090f\u091f' }, site: { en: 'Patna Techworks, Boring Road', hi: '\u092a\u091f\u0928\u093e \u091f\u0947\u0915\u0935\u0930\u094d\u0915\u094d\u0938, \u092c\u094b\u0930\u093f\u0902\u0917 \u0930\u094b\u0921' },
  type: 'local', verb: { en: 'Finish reports & client calls', hi: '\u0930\u093f\u092a\u094b\u0930\u094d\u091f \u0914\u0930 \u0915\u094d\u0932\u093e\u0907\u0902\u091f \u0915\u0949\u0932 \u0928\u093f\u092a\u091f\u093e\u0913' },
  taskSec: 2.2, steps: 3, pay: 850, hours: [9, 19], energy: 3, requiresInterview: true,
  blurb: { en: 'Office shift at Patna Techworks after clearing the HR interview.', hi: '\u0907\u0902\u091f\u0930\u0935\u094d\u092f\u0942 \u092a\u093e\u0938 \u0915\u0930\u0928\u0947 \u0915\u0947 \u092c\u093e\u0926 \u092a\u091f\u0928\u093e \u091f\u0947\u0915\u0935\u0930\u094d\u0915\u094d\u0938 \u092e\u0947\u0902 \u0911\u092b\u093f\u0938 \u0936\u093f\u092b\u094d\u091f\u0964' },
});
export const JOB_BY_ID = Object.fromEntries(JOBS.map((j) => [j.id, j]));

// ---------------------------------------------------------------------------
// Named NPCs
// ---------------------------------------------------------------------------
export const NPCS = [
  { id: 'ramu', name: { en: 'Ramu Chaiwala', hi: 'रामू चायवाला' }, role: { en: 'Chai stall owner', hi: 'चाय स्टॉल मालिक' }, shop: 'chai', job: 'chai_helper', pos: [-588.5, -299], heading: 0.4, hours: [6, 23], outfit: '#e7dcc8', turban: '#c44b2e', gender: 'm', age: 46,
    greet: { en: 'Arre aa gaye! Ek cutting chai bol do, thanda mat hone do.', hi: 'अरे आ गए! एक कटिंग चाय बोल दो, ठंडी मत होने दो।' }, lore: { en: 'Gandhi Maidan ki subah chai aur adda se hi shuru hoti hai. Yahan se Golghar paanch minute ka rasta hai.', hi: 'गांधी मैदान की सुबह चाय और अड्डे से ही शुरू होती है। यहाँ से गोलघर पाँच मिनट का रास्ता है।' } },
  { id: 'litti_bhaiya', name: { en: 'Litti Bhaiya', hi: 'लिट्टी भैया' }, role: { en: 'Litti Chokha cook', hi: 'लिट्टी चोखा रसोइया' }, shop: 'litti', job: 'waiter', pos: [-609, -152.5], heading: 2.4, hours: [8, 23], outfit: '#d8a45e', gender: 'm', age: 38,
    greet: { en: 'Litti garam hai, chokha mein desi ghee daala hai. Bolo kitne plate?', hi: 'लिट्टी गरम है, चोखा में देसी घी डाला है। बोलो कितनी प्लेट?' }, lore: { en: 'Asli litti uple ki aag par sinki jati hai. Electric oven wala swaad alag hi hota hai.', hi: 'असली लिट्टी उपले की आग पर सिंकी जाती है। इलेक्ट्रिक ओवन वाला स्वाद अलग ही होता है।' } },
  { id: 'grocery_bhai', name: { en: 'Mohan Kirana', hi: 'मोहन किराना' }, role: { en: 'Grocery shopkeeper', hi: 'किराना दुकानदार' }, shop: 'grocery', job: 'shop_assistant', secondJob: 'delivery', pos: [-1276.5, 616.5], heading: 0.2, hours: [7, 22], outfit: '#4f7d63', gender: 'm', age: 44,
    greet: { en: 'Namaste ji! Atta-chawal sab taaza hai. Kya dena hai?', hi: 'नमस्ते जी! आटा-चावल सब ताज़ा है। क्या देना है?' }, lore: { en: 'Fraser Road se Patna Junction paanch minute hai. Shaam ko yahan bahut bheed lagti hai.', hi: 'फ्रेजर रोड से पटना जंक्शन पाँच मिनट है। शाम को यहाँ बहुत भीड़ लगती है।' } },
  { id: 'medical_didi', name: { en: 'Dr. Nisha Verma', hi: 'डॉ. निशा वर्मा' }, role: { en: 'Pharmacist', hi: 'फार्मासिस्ट' }, shop: 'medical', pos: [455.5, -780], heading: 1.6, hours: [0, 24], outfit: '#e9f1f4', gender: 'f', age: 33,
    greet: { en: 'Namaste. Sehat theek hai? Dawa chahiye ya sirf ORS?', hi: 'नमस्ते। सेहत ठीक है? दवा चाहिए या सिर्फ ओआरएस?' }, lore: { en: 'PMCH ke paas 24 ghante dawa milti hai. Baarish mein bukhar ke mareez badh jaate hain.', hi: 'पीएमसीएच के पास 24 घंटे दवा मिलती है। बारिश में बुखार के मरीज़ बढ़ जाते हैं।' } },
  { id: 'fashion_didi', name: { en: 'Poonam Devi', hi: 'पूनम देवी' }, role: { en: 'Cloth merchant', hi: 'कपड़े की दुकानदार' }, shop: 'clothing', pos: [-1238.5, 561.5], heading: 0.2, hours: [9, 21], outfit: '#b44a78', gender: 'f', age: 41,
    greet: { en: 'Aaiye! Tussar saree nayi aayi hai, Bihar ki shaan hai.', hi: 'आइए! टसर साड़ी नई आई है, बिहार की शान है।' }, lore: { en: 'Bihar mein tussar silk Bhagalpur se aata hai, aur yahan Fraser Market mein sasta milta hai.', hi: 'बिहार में टसर सिल्क भागलपुर से आता है, और यहाँ फ्रेजर मार्केट में सस्ता मिलता है।' } },
  { id: 'electronics_bhaiya', name: { en: 'Vikash Gupta', hi: 'विकाश गुप्ता' }, role: { en: 'Electronics dealer', hi: 'इलेक्ट्रॉनिक्स दुकानदार' }, shop: 'electronics', pos: [-3605.5, -472.5], heading: 0.3, hours: [9, 21], outfit: '#555fbf', gender: 'm', age: 35,
    greet: { en: 'Boring Road ki sabse bharosemand dukaan. Kya chahiye — earbuds ya cooler?', hi: 'बोरिंग रोड की सबसे भरोसेमंद दुकान। क्या चाहिए — ईयरबड्स या कूलर?' }, lore: { en: 'Boring Road ka naam angrez officer Bailey ke boring se nahi, Boring Canal se pada.', hi: 'बोरिंग रोड का नाम बोरिंग नहर से पड़ा है, किसी अंग्रेज़ अफसर से नहीं।' } },
  { id: 'showroom_ji', name: { en: 'Rakesh Ji', hi: 'राकेश जी' }, role: { en: 'Auto showroom manager', hi: 'ऑटो शोरूम मैनेजर' }, shop: 'showroom', pos: [-2233.5, 861], heading: 1.4, hours: [9, 20], outfit: '#d9c7a4', gender: 'm', age: 49,
    greet: { en: 'Gaadi lene aaye hain? Cycle se sedan tak, sab finance ke saath.', hi: 'गाड़ी लेने आए हैं? साइकिल से सेडान तक, सब फाइनेंस के साथ।' }, lore: { en: 'Patna mein auto aur scooter sabse zyada bikte hain — galiyon mein wahi sabse aaramdeh hain.', hi: 'पटना में ऑटो और स्कूटर सबसे ज़्यादा बिकते हैं — गलियों में वही सबसे आरामदेह हैं।' } },
  { id: 'property_ji', name: { en: 'S. N. Sinha', hi: 'एस. एन. सिन्हा' }, role: { en: 'Property dealer', hi: 'प्रॉपर्टी डीलर' }, shop: 'property_office', pos: [-1432.5, 494], heading: 1.4, hours: [9, 20], outfit: '#efe6d4', gender: 'm', age: 55,
    greet: { en: 'Ghar lena hai ya kiraye par? Fraser se Patna Sahib tak, sab paper clear.', hi: 'घर लेना है या किराए पर? फ्रेजर से पटना साहिब तक, सब कागज़ साफ।' }, lore: { en: 'Kankarbagh mein ghar investment ke liye achha hai, Boring Road mein rental demand zyada.', hi: 'कंकड़बाग में घर निवेश के लिए अच्छा है, बोरिंग रोड में किराए की मांग ज़्यादा।' } },
  { id: 'auto_bhai', name: { en: 'Sultan Auto Wale', hi: 'सुल्तान ऑटो वाले' }, role: { en: 'Auto driver', hi: 'ऑटो ड्राइवर' }, job: 'taxi_driver', pos: [-1213.5, 1146.5], heading: 1.5, hours: [6, 22], outfit: '#d6a12c', gender: 'm', age: 39,
    greet: { en: 'Station aa gaye! Kahan chhodna hai — Maidan, PMCH ya Rajendra Nagar?', hi: 'स्टेशन आ गए! कहाँ छोड़ना है — मैदान, पीएमसीएच या राजेंद्र नगर?' }, lore: { en: 'Station se Maidan ki sawari tees rupaye mein ho jaati hai, metro banne tak auto hi sahara hai.', hi: 'स्टेशन से मैदान की सवारी तीस रुपये में हो जाती है, मेट्रो बनने तक ऑटो ही सहारा है।' } },
  { id: 'mechanic_bhai', name: { en: 'Chotu Mechanic', hi: 'छोटू मैकेनिक' }, role: { en: 'Auto mechanic', hi: 'ऑटो मैकेनिक' }, job: 'mechanic', pos: [-1777.5, 1317], heading: 0.9, hours: [8, 20], outfit: '#4e5a66', gender: 'm', age: 28,
    greet: { en: 'Puncture, engine, wiring — jo bolo. Haath saaf rakhte hain.', hi: 'पंचर, इंजन, वायरिंग — जो बोलो। हाथ साफ रखते हैं।' }, lore: { en: 'Patna ki garmi mein auto ka radiator zyada garam hota hai, paani check karte rehna.', hi: 'पटना की गर्मी में ऑटो का रेडिएटर ज़्यादा गरम होता है, पानी चेक करते रहना।' } },
  { id: 'doctor_madam', name: { en: 'Dr. Anjali Singh', hi: 'डॉ. अंजलि सिंह' }, role: { en: 'Doctor, PMCH', hi: 'डॉक्टर, पीएमसीएच' }, job: 'doctor', pos: [941.5, -785.5], heading: 1.2, hours: [8, 20], outfit: '#f4f4f0', gender: 'f', age: 37, coat: true,
    greet: { en: 'Namaste. OPD shuru hai — line mein lagna padega.', hi: 'नमस्ते। ओपीडी शुरू है — लाइन में लगना पड़ेगा।' }, lore: { en: 'PMCH 1925 se Patna ki seva kar raha hai. Yahan har din sau se zyada naye mareez aate hain.', hi: 'पीएमसीएच 1925 से पटना की सेवा कर रहा है। यहाँ हर दिन सौ से ज़्यादा नए मरीज़ आते हैं।' } },
  { id: 'professor', name: { en: 'Prof. Rajeshwar', hi: 'प्रो. राजेश्वर' }, role: { en: 'Professor, Patna College', hi: 'प्रोफेसर, पटना कॉलेज' }, job: 'student', pos: [506.5, -668], heading: 1.6, hours: [7, 21], outfit: '#b9a27c', gender: 'm', age: 58,
    greet: { en: 'Aao beta. Library mein shaanti hai, padhne baitho.', hi: 'आओ बेटा। लाइब्रेरी में शांति है, पढ़ने बैठो।' }, lore: { en: 'Patna College 1863 mein bana, Bihar ka sabse purana college. Ashok Rajpath ki shaan hai.', hi: 'पटना कॉलेज 1863 में बना, बिहार का सबसे पुराना कॉलेज। अशोक राजपथ की शान है।' } },
  { id: 'teacher_madam', name: { en: 'Mrs. Kumari', hi: 'श्रीमती कुमारी' }, role: { en: 'School teacher', hi: 'स्कूल शिक्षिका' }, job: 'teacher', pos: [1024.5, 1518.5], heading: 1.3, hours: [7, 16], outfit: '#4f8f8a', gender: 'f', age: 45,
    greet: { en: 'Good morning! Class 8 mein aaj Patna ka itihaas padhana hai.', hi: 'गुड मॉर्निंग! कक्षा 8 में आज पटना का इतिहास पढ़ाना है।' }, lore: { en: 'Pataliputra duniya ke sabse purane zinda shehron mein se ek hai — 2500 saal se zyada.', hi: 'पाटलिपुत्र दुनिया के सबसे पुराने जीवित शहरों में से एक है — 2500 साल से ज़्यादा।' } },
  { id: 'thana_incharge', name: { en: 'Inspector Yadav', hi: 'इंस्पेक्टर यादव' }, role: { en: 'Police officer', hi: 'पुलिस अफसर' }, job: 'police', pos: [-177.5, -345], heading: 0.5, hours: [0, 24], outfit: '#4c5d3c', gender: 'm', age: 47, uniform: true,
    greet: { en: 'Namaste. Gandhi Maidan ke aas-paas shanti bani rahe — sahyog ke liye dhanyavaad.', hi: 'नमस्ते। गांधी मैदान के आस-पास शांति बनी रहे — सहयोग के लिए धन्यवाद।' }, lore: { en: 'Shaam ko Maidan mein hazaaron log hote hain. Patrol ke liye sabse zaroori ilaaka yahi hai.', hi: 'शाम को मैदान में हज़ारों लोग होते हैं। गश्त के लिए सबसे ज़रूरी इलाका यही है।' } },
  { id: 'baba', name: { en: 'Ghat Baba', hi: 'घाट बाबा' }, role: { en: 'Riverfront caretaker', hi: 'गंगा तट रखवाले' }, pos: [3302, -785], heading: 0.1, hours: [5, 20], outfit: '#e58b3c', gender: 'm', age: 66, turban: '#e58b3c', noService: true,
    greet: { en: 'Ganga ji ki jai! Shaam ki aarti ke waqt yahan diye tairte hain.', hi: 'गंगा जी की जय! शाम की आरती के वक़्त यहाँ दिये तैरते हैं।' }, lore: { en: 'Ganga Patna ke uttar mein behti hai. Yahan se suryast dekho, poora sheher sunehra ho jaata hai.', hi: 'गंगा पटना के उत्तर में बहती है। यहाँ से सूर्यास्त देखो, पूरा शहर सुनहरा हो जाता है।' } },
  { id: 'sardar', name: { en: 'Sardar Harpreet Singh', hi: 'सरदार हरप्रीत सिंह' }, role: { en: 'Sewadar, Patna Sahib', hi: 'सेवादार, पटना साहिब' }, pos: [7994, 1807], heading: 4.6, hours: [5, 22], outfit: '#e7a53a', gender: 'm', age: 52, turban: '#2b5ea8', noService: true,
    greet: { en: 'Waheguru ji ka Khalsa, Waheguru ji ki Fateh! Langar mein saath chalo.', hi: 'वाहेगुरु जी का खालसा, वाहेगुरु जी की फतेह! लंगर में साथ चलो।' }, lore: { en: 'Sri Patna Sahib wahi sthaan hai jahan Guru Gobind Singh ji ka janm hua. Sangat har din aati hai.', hi: 'श्री पटना साहिब वही स्थान है जहाँ गुरु गोबिंद सिंह जी का जन्म हुआ। संगत हर दिन आती है।' } },
  { id: 'hr_neha', name: { en: 'Neha Sharma', hi: 'नेहा शर्मा' }, role: { en: 'HR Manager, Patna Techworks', hi: 'एचआर मैनेजर, पटना टेकवर्क्स' }, pos: [-3594.0, -455.5], heading: 0.9, hours: [9, 19], outfit: '#3f4f7a', gender: 'f', age: 29, noService: true,
    greet: { en: 'Namaste! Patna Techworks mein swagat hai. HR interview ke liye office ke andar aaiye.', hi: 'नमस्ते! पटना टेकवर्क्स में स्वागत है। एचआर इंटरव्यू के लिए ऑफिस के अंदर आइए।' }, lore: { en: 'Boring Road ke is office mein har mahine naye associates aate hain. Interview ke liye comms skill zaroor kaam aati hai.', hi: 'बोरिंग रोड के इस ऑफिस में हर महीने नए एसोसिएट आते हैं। इंटरव्यू के लिए कम्युनिकेशन स्किल ज़रूर काम आती है।' } },
];

export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));

// Where ambient Patna residents hang out through the day (validated open spots).
export const AMBIENT_ANCHORS = [
  { id: 'maidan', pos: [-640, -335], radius: 55, count: 7, hours: [5, 23], roles: ['Student', 'Cricket coach', 'Evening walker', 'Chai lover', 'Retired teacher', 'Photographer', 'Street kid'] },
  { id: 'maidan_e', pos: [-250, -500], radius: 75, count: 4, hours: [6, 22], roles: ['Jogger', 'Newspaper reader', 'Tourist', 'Yoga teacher'] },
  { id: 'fraser', pos: [-1260, 620], radius: 65, count: 6, hours: [7, 23], roles: ['Shop worker', 'Bank clerk', 'Auto mechanic', 'Shopper', 'Delivery rider', 'College student'] },
  { id: 'boring', pos: [-3590, -450], radius: 55, count: 5, hours: [7, 22], roles: ['Coaching student', 'Café barista', 'Doctor', 'Shopper', 'School kid'] },
  { id: 'kankarbagh', pos: [300, 1600], radius: 65, count: 5, hours: [6, 22], roles: ['Resident', 'Sabzi seller', 'School kid', 'Nurse', 'Retired uncle'] },
  { id: 'pmch', pos: [950, -805], radius: 35, count: 3, hours: [6, 23], roles: ['Attendant', 'Nurse', 'Medical rep'] },
  { id: 'sahib', pos: [7970, 1800], radius: 50, count: 5, hours: [5, 22], roles: ['Pilgrim', 'Sewadar', 'Shopkeeper', 'Visitor', 'Volunteer'] },
  { id: 'ghat', pos: [3300, -790], radius: 30, count: 4, hours: [5, 21], roles: ['Evening walker', 'Boatman', 'Photographer', 'Devotee'] },
  { id: 'college', pos: [495, -690], radius: 40, count: 4, hours: [7, 21], roles: ['Student', 'Research scholar', 'Library assistant', 'Student'] },
];

export const AMBIENT_NAMES = [
  ['Aman Kumar', 'अमन कुमार'], ['Priya Sharma', 'प्रिया शर्मा'], ['Ravi Paswan', 'रवि पासवान'], ['Sunita Devi', 'सुनीता देवी'],
  ['Md. Imran', 'मो. इमरान'], ['Khushi Kumari', 'खुशी कुमारी'], ['Deepak Yadav', 'दीपक यादव'], ['Ananya Mishra', 'अनन्या मिश्रा'],
  ['Suraj Raj', 'सूरज राज'], ['Neha Gupta', 'नेहा गुप्ता'], ['Vikram Singh', 'विक्रम सिंह'], ['Pooja Kumari', 'पूजा कुमारी'],
  ['Rahul Ranjan', 'राहुल रंजन'], ['Sneha Jha', 'स्नेहा झा'], ['Arjun Prasad', 'अर्जुन प्रसाद'], ['Gudiya Khatoon', 'गुड़िया खातून'],
  ['Nitin Verma', 'नितिन वर्मा'], ['Ritu Sinha', 'रितु सिन्हा'], ['Shyam Bihari', 'श्याम बिहारी'], ['Kajal Kumari', 'कजल कुमारी'],
];

export const AMBIENT_LINES = [
  { en: 'Gandhi Maidan ki shaam kuch aur hi hoti hai. Aap bhi ghoomne aaye hain?', hi: 'गांधी मैदान की शाम कुछ और ही होती है। आप भी घूमने आए हैं?' },
  { en: 'Litti chokha khaya karo, bahar ka khana sehat ke liye theek nahi.', hi: 'लिट्टी चोखा खाया करो, बाहर का खाना सेहत के लिए ठीक नहीं।' },
  { en: 'Boring Road ki traffic se bachna ho to subah jaldi niklo.', hi: 'बोरिंग रोड की ट्रैफिक से बचना हो तो सुबह जल्दी निकलो।' },
  { en: 'Patna mein baarish aayi to galiyon mein paani bhar jaata hai, par mausam suhana ho jaata hai.', hi: 'पटना में बारिश आई तो गलियों में पानी भर जाता है, पर मौसम सुहाना हो जाता है।' },
  { en: 'Aap naye lagte hain. Kaam-dhandha shuru kiya? Phone mein rozgar dekho.', hi: 'आप नए लगते हैं। काम-धंधा शुरू किया? फ़ोन में रोज़गार देखो।' },
  { en: 'Patna Sahib jaana ho to Patna City side se jao, wahan ka prasad alag hi hai.', hi: 'पटना साहिब जाना हो तो पटना सिटी की ओर से जाओ, वहाँ का प्रसाद अलग ही है।' },
  { en: 'Golghar ke upar se poori Patna dikhti hai. Ek baar zaroor chadhna.', hi: 'गोलघर के ऊपर से पूरी पटना दिखती है। एक बार ज़रूर चढ़ना।' },
  { en: 'PMCH ke paas hamesha bheed rehti hai, par doctor log bahut mehnat karte hain.', hi: 'पीएमसीएच के पास हमेशा भीड़ रहती है, पर डॉक्टर लोग बहुत मेहनत करते हैं।' },
  { en: 'Chai ke saath samosa, aur baat Patna ki — isse behtar plan kya hoga?', hi: 'चाय के साथ समोसा, और बात पटना की — इससे बेहतर प्लान क्या होगा?' },
  { en: 'Bank se paise nikalke ghar ka kiraya time par dena, yehi samajhdari hai.', hi: 'बैंक से पैसे निकालकर घर का किराया समय पर देना, यही समझदारी है।' },
];

export const DIALOGUE_ABOUT = [
  { en: 'Patna is ancient Pataliputra — ruled by the Mauryas, Guptas and Mughals, and the stage of the 1857 revolt near Danapur.', hi: 'पटना प्राचीन पाटलिपुत्र है — मौर्य, गुप्त और मुगलों का शासन रहा, और दानापुर के पास 1857 की क्रांति की भूमि भी।' },
];
