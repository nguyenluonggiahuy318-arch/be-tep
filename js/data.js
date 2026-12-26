/* Dữ liệu trò chơi: loài, giống, gen, thiết bị, thức ăn, cây, nhiệm vụ.
   Giá tính bằng nghìn đồng (k). Thời gian tính bằng "ngày trong bể". */
(function (root) {
  'use strict';
  const G = (root.G = root.G || {});

  /* 1 ngày trong bể = 12 phút thật, nên 1 ngày thật = 120 ngày trong bể */
  G.DAY_MS = 12 * 60 * 1000;
  G.YEAR = 360;
  G.SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'];

  /* Ngưỡng: [chết dưới, lý tưởng từ, lý tưởng đến, chết trên] */
  G.SPECIES = {
    bee: {
      name: 'Tép ong', latin: 'Caridina cantonensis', hard: 'Khó vừa',
      T: [16.5, 21, 24.5, 29], pH: [4.8, 5.6, 6.8, 7.7], gh: [2, 4, 6.5, 10], kh: [-1, 0, 1.6, 5],
      no3: 22, no3max: 75, base: 'soil', eggs: [10, 19],
      note: 'Ưa nước mềm, hơi chua và mát. Hợp với đất nền aqua soil và nước RO.'
    },
    neo: {
      name: 'Tép màu', latin: 'Neocaridina davidi', hard: 'Dễ',
      T: [12, 20.5, 27, 32], pH: [5.7, 6.6, 7.9, 8.8], gh: [2.5, 5.5, 12, 19], kh: [-0.5, 1.2, 8, 13],
      no3: 40, no3max: 120, base: 'gravel', eggs: [13, 24],
      note: 'Khỏe, đẻ nhiều, chịu được nước máy đã khử clo. Nuôi lẫn màu sẽ ra tép hoang.'
    },
    sula: {
      name: 'Tép Sulawesi', latin: 'Caridina dennerli', hard: 'Rất khó',
      T: [23, 26.5, 29.5, 32.5], pH: [6.9, 7.5, 8.5, 9.1], gh: [2.5, 5, 10, 14], kh: [1.5, 3.2, 8, 12],
      no3: 12, no3max: 45, base: 'coral', eggs: [7, 13],
      note: 'Cần nước ấm 27–29°C và kiềm. Hợp với nền san hô vụn.'
    },
    yama: {
      name: 'Tép Yamato', latin: 'Caridina multidentata', hard: 'Dễ',
      T: [14, 20, 27, 31], pH: [5.6, 6.2, 7.8, 8.6], gh: [2, 3.5, 13, 19], kh: [-1, 0, 9, 14],
      no3: 45, no3max: 130, base: 'gravel', eggs: [0, 0],
      note: 'Dọn rêu rất khỏe. Không sinh sản được trong nước ngọt.'
    }
  };

  /* Gen. Mỗi vị trí gen có hai alen; chữ thường là gen lặn. */
  G.LOCI = {
    bee: [
      { k: 'C', name: 'Màu nền', a: { K: 'đen (trội)', r: 'đỏ (lặn)' } },
      { k: 'T', name: 'Taiwan Bee', a: { '+': 'thường', t: 'Taiwan (lặn)' } },
      { k: 'W', name: 'Phủ trắng', a: { '+': 'thường', w: 'phủ trắng (lặn)' } },
      { k: 'P', name: 'Hoa văn', a: { '+': 'thường', p: 'sọc cọp (lặn)' } }
    ],
    neo: [
      { k: 'N', name: 'Màu', a: { r: 'đỏ', y: 'vàng', b: 'xanh dương', k: 'đen', o: 'cam', g: 'xanh ngọc', s: 'trắng', W: 'hoang' } },
      { k: 'L', name: 'Rili', a: { '+': 'thường', l: 'rili (lặn)' } }
    ],
    sula: [{ k: 'S', name: 'Sắc tố', a: { '+': 'đỏ', o: 'trắng (lặn)' } }],
    yama: []
  };
  /* Đột biến: từ alen nào sang alen nào, xác suất mỗi alen mỗi con */
  G.MUTATE = {
    bee: { C: ['K>r', 0.004], T: ['+>t', 0.0022], W: ['+>w', 0.004], P: ['+>p', 0.0022] },
    neo: { N: ['*', 0.0035], L: ['+>l', 0.0035] },
    sula: { S: ['+>o', 0.003] },
    yama: {}
  };

  /* Kiểu hoa văn trong shader: xem shrimp3d.js */
  const P = { BAND: 0, SOLID: 1, RILI: 2, TIGER: 3, PINTO: 4, GALAXY: 5, BOA: 6, BOLT: 7, SNOW: 8, DOTS: 9, GLASS: 10, WILD: 11 };
  G.PAT = P;

  /* Giống. price: giá hạng A. lv: cấp uy tín để mua con giống; buy:false là chỉ có thể tự lai. */
  const S = (id, sp, name, price, lv, pat, a, b, about, x) => Object.assign({ id, sp, name, price, lv, pat, a, b, about }, x);
  G.STRAINS = [
    S('crs', 'bee', 'Ong đỏ (CRS)', 14, 1, P.BAND, '#c0121b', '#fbf6ee', 'Khoang đỏ trắng, giống kinh điển của dân chơi tép.'),
    S('cbs', 'bee', 'Ong đen (CBS)', 16, 1, P.BAND, '#14110f', '#fbf6ee', 'Khoang đen trắng. Gen đen trội hơn gen đỏ.'),
    S('snow', 'bee', 'Snow White', 24, 2, P.SNOW, '#cfc7b8', '#fbf8f1', 'Trắng như tuyết, mang hai gen phủ trắng.'),
    S('gold', 'bee', 'Golden Bee', 26, 2, P.SNOW, '#d99a52', '#f8e6c6', 'Vàng kem ánh cam, họ hàng của ong đỏ.'),
    S('btig', 'bee', 'Cọp đen', 22, 2, P.TIGER, '#1a1512', '#a89a86', 'Sọc cọp mảnh trên thân trong.'),
    S('rtig', 'bee', 'Cọp đỏ', 24, 2, P.TIGER, '#a5251b', '#c4ad96', 'Sọc đỏ dọc thân, nhìn như kẹo que.'),
    S('oebt', 'bee', 'Cọp xanh mắt cam', 95, 3, P.TIGER, '#0a1024', '#27417c', 'Thân xanh thẫm, mắt cam rực.', { eye: '#ff8a1e' }),
    S('tang', 'bee', 'Cọp cam', 45, 3, P.TIGER, '#8f3a10', '#e0801f', 'Cam quýt sọc nâu.'),
    S('kk', 'bee', 'King Kong', 130, 3, P.SOLID, '#0c0b0e', '#a9c4e6', 'Taiwan Bee đen tuyền, viền ánh xanh.', { patch: 1 }),
    S('ruby', 'bee', 'Red Ruby', 135, 3, P.SOLID, '#8d0d14', '#f3dcd4', 'Taiwan Bee đỏ rượu đặc màu.', { patch: 1 }),
    S('panda', 'bee', 'Panda', 190, 4, P.BAND, '#0d0c10', '#eef3fb', 'Hai khoang trắng dày trên nền đen.', { wide: 1 }),
    S('wine', 'bee', 'Wine Red', 200, 4, P.BAND, '#8a0b16', '#fdf3ee', 'Đỏ rượu vang và trắng sứ.', { wide: 1 }),
    S('bolt', 'bee', 'Blue Bolt', 270, 5, P.BOLT, '#1f5fb8', '#d6e8fb', 'Xanh điện đậm ở đầu, nhạt dần về đuôi.'),
    S('rbolt', 'bee', 'Red Bolt', 330, 5, P.BOLT, '#c02a34', '#fbe6e0', 'Đỏ hồng chuyển trắng sứ, hiếm gặp.'),
    S('bpin', 'bee', 'Pinto đen', 640, 6, P.PINTO, '#0e0c0d', '#f7f4ee', 'Đầu đốm, thân sọc ngựa vằn.'),
    S('rpin', 'bee', 'Pinto đỏ', 740, 6, P.PINTO, '#9c0f18', '#fbf4ec', 'Đầu đốm trắng, thân sọc đỏ.'),
    S('bgal', 'bee', 'Galaxy xương cá đen', 1650, 7, P.GALAXY, '#0b0a0d', '#f4f6fa', 'Xương cá trắng chạy dọc thân đen.'),
    S('rgal', 'bee', 'Galaxy xương cá đỏ', 1950, 7, P.GALAXY, '#8f0a15', '#fdf5f0', 'Xương cá trắng trên nền đỏ rượu.'),
    S('bboa', 'bee', 'Boa đen', 5400, 8, P.BOA, '#0c0b10', '#e9f0fb', 'Vân lưới trắng xanh, đỉnh cao của dòng Pinto.'),
    S('rboa', 'bee', 'Boa đỏ', 6600, 8, P.BOA, '#93101a', '#fff3ec', 'Vân lưới trắng đỏ. Mỗi con một hoa văn.'),

    S('rc', 'neo', 'Red Cherry (RC)', 5, 1, P.SOLID, '#c4161a', '#e98f7c', 'Giống dễ nuôi nhất, đẻ khỏe.'),
    S('yel', 'neo', 'Vàng chanh', 7, 1, P.SOLID, '#efb70b', '#fbe384', 'Vàng tươi, nổi bật trên nền tối.'),
    S('blue', 'neo', 'Blue Dream', 13, 2, P.SOLID, '#152f8c', '#5a83d8', 'Xanh dương đậm từ đầu đến đuôi.'),
    S('org', 'neo', 'Cam Sakura', 9, 2, P.SOLID, '#ea6a10', '#f8b57a', 'Cam rực như cà rốt.'),
    S('blk', 'neo', 'Black Rose', 11, 2, P.SOLID, '#17120f', '#5b4a40', 'Đen socola, càng già càng đậm.'),
    S('snb', 'neo', 'Snowball', 9, 2, P.SOLID, '#e9e7e0', '#ffffff', 'Trắng đục, trứng như bông tuyết.'),
    S('jade', 'neo', 'Green Jade', 32, 3, P.SOLID, '#1f6b2c', '#79b35c', 'Xanh ngọc, khó giữ màu.'),
    S('rrc', 'neo', 'Rili đỏ', 11, 2, P.RILI, '#c4161a', '#e7ddd2', 'Đầu và đuôi đỏ, lưng trong.'),
    S('ryel', 'neo', 'Rili vàng', 14, 3, P.RILI, '#efb70b', '#e7ddd2', 'Đầu đuôi vàng, lưng trong.'),
    S('rblue', 'neo', 'Rili xanh', 24, 3, P.RILI, '#1b3da6', '#cfdcec', 'Lưng trong ánh xanh.'),
    S('rorg', 'neo', 'Rili cam', 17, 3, P.RILI, '#ea6a10', '#efe0d0', 'Đầu đuôi cam, lưng trong.'),
    S('rblk', 'neo', 'Rili carbon', 21, 3, P.RILI, '#17120f', '#c9d6e6', 'Đầu đuôi đen, lưng ánh lam.'),
    S('rjade', 'neo', 'Rili ngọc', 55, 4, P.RILI, '#1f6b2c', '#dbe6cf', 'Hiếm, đầu đuôi xanh ngọc.'),
    S('wild', 'neo', 'Tép hoang', 1.5, 1, P.WILD, '#5b4633', '#a99a84', 'Con lai của hai màu khác nhau. Rẻ, nhưng giấu gen màu của bố mẹ.', { buy: false }),

    S('card', 'sula', 'Cardinal', 150, 4, P.DOTS, '#7e0d1c', '#ffffff', 'Đỏ mận chấm trắng, đến từ hồ Matano.'),
    S('orch', 'sula', 'White Orchid', 480, 6, P.DOTS, '#f3efe9', '#8d1f2b', 'Trắng hoa lan, đột biến từ Cardinal.'),

    S('yama', 'yama', 'Tép Yamato', 15, 2, P.GLASS, '#6e3b26', '#b9ad9c', 'Đội dọn rêu. Mỗi con ăn rêu bằng cả chục con tép màu.')
  ];
  G.STRAIN = {};
  G.STRAINS.forEach((s, i) => { s.i = i; G.STRAIN[s.id] = s; });

  G.GRADES = [
    { g: 'C', q: 0, x: 0.45 }, { g: 'B', q: 0.2, x: 0.7 }, { g: 'A', q: 0.36, x: 1 },
    { g: 'S', q: 0.52, x: 1.7 }, { g: 'SS', q: 0.7, x: 3.2 }, { g: 'SSS', q: 0.86, x: 7 }
  ];

  /* Kích thước bể: d = rộng × sâu × cao (cm) */
  G.SIZES = [
    { L: 20, d: [36, 24, 24], cap: 34, cost: 0 },
    { L: 40, d: [46, 29, 29], cap: 60, cost: 280 },
    { L: 65, d: [60, 32, 32], cap: 92, cost: 900 },
    { L: 100, d: [74, 37, 36], cap: 135, cost: 2800 },
    { L: 180, d: [92, 44, 42], cap: 195, cost: 8500 },
    { L: 300, d: [118, 50, 47], cap: 270, cost: 26000 }
  ];
  G.NEW_TANK = [0, 420, 3200, 14000]; /* giá bể thứ 2, 3, 4 */
  G.TANK_LV = [0, 1, 3, 5];

  G.BASES = {
    soil: { name: 'Đất nền aqua soil', short: 'đất nền', cost: 3, note: 'Hút độ cứng KH, giữ pH quanh 6,2. Khả năng đệm cạn dần theo thời gian.' },
    gravel: { name: 'Sỏi trơ', short: 'sỏi trơ', cost: 1.5, note: 'Không đổi chỉ số nước. Hợp tép màu.' },
    coral: { name: 'San hô vụn', short: 'san hô', cost: 2.5, note: 'Nhả khoáng, đẩy KH và pH lên cao. Dành cho Sulawesi.' }
  };

  /* Thiết bị theo bể. w: công suất (W) */
  G.EQUIP = {
    filter: {
      name: 'Lọc', desc: 'Nơi vi sinh sống, xử lý NH3 và NO2.',
      lv: [
        { n: 'Lọc bio mini', bio: 6, flow: 1, w: 3, cost: 0 },
        { n: 'Lọc bio đôi', bio: 13, flow: 1.5, w: 4, cost: 90, need: 1 },
        { n: 'Lọc thác và bio', bio: 28, flow: 2.3, w: 8, cost: 340, need: 2 },
        { n: 'Lọc thùng', bio: 62, flow: 3, w: 15, cost: 1400, need: 3 },
        { n: 'Lọc thùng đèn UV', bio: 130, flow: 3.6, w: 26, cost: 5600, need: 5, uv: 1 }
      ]
    },
    heater: {
      name: 'Sưởi', desc: 'Kéo nhiệt độ nước lên trên nhiệt độ phòng.',
      lv: [
        { n: 'Sưởi mini 25W', up: 5, w: 25, cost: 0 },
        { n: 'Sưởi inox 100W', up: 10, w: 60, cost: 130, need: 1 },
        { n: 'Sưởi inverter', up: 18, w: 75, cost: 520, need: 3 }
      ]
    },
    cooler: {
      name: 'Làm mát', desc: 'Kéo nhiệt độ nước xuống dưới nhiệt độ phòng.',
      lv: [
        { n: 'Quạt USB', dn: 2.5, w: 3, cost: 0, fan: 1 },
        { n: 'Quạt 4 cánh', dn: 5, w: 8, cost: 110, need: 1, fan: 1 },
        { n: 'Chiller mini', dn: 9, w: 70, cost: 1500, need: 3 },
        { n: 'Chiller inverter', dn: 16, w: 110, cost: 6200, need: 5 }
      ]
    },
    light: {
      name: 'Đèn', desc: 'Nuôi cây và màng sinh học. Quá sáng thì rêu hại bùng.',
      lv: [
        { n: 'LED kẹp', lum: 0.55, w: 6, cost: 0 },
        { n: 'LED thủy sinh', lum: 0.8, w: 14, cost: 170, need: 1 },
        { n: 'LED WRGB', lum: 1, w: 28, cost: 950, need: 3, color: 0.08 }
      ]
    }
  };

  /* Tự động hóa theo bể */
  G.AUTO = {
    lid: { n: 'Nắp kính', cost: 60, need: 1, d: 'Giảm 65% nước bay hơi.' },
    feeder: { n: 'Máy cho ăn tự động', cost: 160, need: 1, d: 'Tự thả thức ăn khi tép đói, kể cả lúc bạn tắt máy. Trừ tiền theo từng lần thả.' },
    ato: { n: 'Phao bù nước tự động', cost: 140, need: 2, d: 'Luôn giữ mực nước đầy.' },
    doser: { n: 'Bơm châm khoáng', cost: 480, need: 3, d: 'Giữ GH và KH ở mức hợp với loài trong bể.' },
    awc: { n: 'Thay nước nhỏ giọt', cost: 780, need: 3, d: 'Tự thay nước từng chút mỗi ngày khi NO3 cao, không gây sốc.' }
  };
  /* Nâng cấp chung cho cả trại */
  G.FARM = {
    contract: { n: 'Hợp đồng với tiệm cá', cost: 180, need: 1, d: 'Tự bán tép dư khi bể chật, kể cả lúc bạn tắt máy. Tiệm trả 80% giá chợ.' },
    ro: { n: 'Máy lọc RO', cost: 320, need: 2, d: 'Nước RO rẻ hơn 85%.' },
    gene: { n: 'Kính hiển vi và kit gen', cost: 450, need: 2, d: 'Xem được gen ẩn của từng con để chọn cặp lai.' },
    ups: { n: 'Bộ lưu điện', cost: 380, need: 2, d: 'Lọc và sủi vẫn chạy khi mất điện.' },
    online: { n: 'Gian hàng online', cost: 1300, need: 3, d: 'Thêm một chỗ nhận đơn, giá bán tăng 12%.' },
    ac: { n: 'Điều hòa phòng tép', cost: 7800, need: 5, d: 'Giữ phòng 22–25°C quanh năm cho mọi bể.' },
    cert: { n: 'Chứng nhận trại giống', cost: 21000, need: 6, d: 'Giá bán tăng thêm 25%.' }
  };

  /* Thức ăn. u: khẩu phần (1 = một tép lớn ăn một ngày), rot: tốc độ thối mỗi ngày */
  G.FOODS = {
    pellet: { n: 'Viên thức ăn', cost: 1, u: 40, hold: 2, rot: 0.5, lv: 1, d: 'Ăn nhanh no. Thừa quá hai ngày sẽ bẩn nước.' },
    leaf: { n: 'Lá dâu', cost: 3, u: 110, hold: 12, rot: 0.05, lv: 1, d: 'Tép gặm dần cả chục ngày, ít bẩn nước.' },
    almond: { n: 'Lá bàng khô', cost: 4, u: 70, hold: 25, rot: 0.03, lv: 1, tan: 0.16, d: 'Nhả tannin: hạ nhẹ pH, kháng khuẩn, nuôi màng sinh học.' },
    powder: { n: 'Bột cho tép con', cost: 4, u: 16, hold: 1, rot: 0.8, lv: 1, baby: 12, d: 'Tép con sống sót nhiều hơn trong 12 ngày.' },
    spinach: { n: 'Rau chân vịt', cost: 2, u: 70, hold: 3, rot: 0.35, lv: 1, d: 'Rẻ, bổ sung khoáng, nhưng mau rữa.' },
    snow: { n: 'Snowflake', cost: 6, u: 170, hold: 18, rot: 0.02, lv: 2, d: 'Vỏ đậu nành lên men, gần như không bẩn nước.' },
    color: { n: 'Viên lên màu', cost: 9, u: 45, hold: 2, rot: 0.5, lv: 3, tint: 15, d: 'Tép đậm màu, giá bán tăng 10% trong 15 ngày.' }
  };

  /* Cây và trang trí. film: màng sinh học, hide: chỗ trốn, no3: mg hút mỗi ngày, r: bán kính (cm) */
  G.DECOR = {
    moss: { n: 'Rêu Java', cost: 15, film: 14, hide: 0.07, no3: 4, r: 3.4, plant: 1, lv: 1, d: 'Nhà trẻ của tép con.' },
    hornwort: { n: 'Rong đuôi chồn', cost: 12, film: 6, hide: 0.05, no3: 14, r: 2.4, plant: 1, lv: 1, d: 'Hút NO3 mạnh nhất trong các loại rẻ.' },
    fern: { n: 'Dương xỉ Java', cost: 28, film: 9, hide: 0.05, no3: 6, r: 3.2, plant: 1, lv: 1, d: 'Lá dài, dễ sống.' },
    stem: { n: 'Cắt cắm lá xanh', cost: 22, film: 8, hide: 0.06, no3: 12, r: 3, plant: 1, lv: 1, d: 'Mọc nhanh, hút NO3 tốt, hợp hậu cảnh.' },
    bush: { n: 'Bụi trung cảnh', cost: 18, film: 7, hide: 0.05, no3: 5, r: 2.4, plant: 1, lv: 1, d: 'Bụi thấp rậm lá, tép thích leo lên hái màng.' },
    carpet: { n: 'Trân châu trải nền', cost: 20, film: 7, hide: 0.04, no3: 4, r: 4.2, plant: 1, lv: 1, d: 'Thảm lá nhỏ xanh non ở tiền cảnh.' },
    val: { n: 'Hẹ nước', cost: 16, film: 5, hide: 0.04, no3: 8, r: 2, plant: 1, lv: 1, d: 'Lá dài mềm, đung đưa theo dòng nước.' },
    stone: { n: 'Đá xám vân trắng', cost: 35, film: 10, hide: 0.04, no3: 0, r: 4.6, lv: 1, d: 'Điểm nhấn của bể thủy sinh, tép hay đứng gặm rêu trên đá.' },
    wood: { n: 'Lũa', cost: 45, film: 18, hide: 0.05, no3: 0, r: 5.5, tan: 0.0022, lv: 1, d: 'Tép thích bám và gặm màng trên gỗ.' },
    marimo: { n: 'Cầu rêu', cost: 18, film: 10, hide: 0.02, no3: 3, r: 2, plant: 1, lv: 1, d: 'Quả cầu xanh, tép hay đậu lên.' },
    tube: { n: 'Ống gốm', cost: 20, film: 5, hide: 0.1, no3: 0, r: 2.8, lv: 1, d: 'Chỗ trốn cho tép ôm trứng và tép vừa lột vỏ.' },
    lava: { n: 'Đá nham thạch', cost: 30, film: 11, hide: 0.03, no3: 0, r: 3.6, lv: 1, d: 'Xốp, vi sinh bám nhiều.' },
    dish: { n: 'Đĩa ăn thủy tinh', cost: 14, film: 0, hide: 0, no3: 0, r: 2.6, max: 1, lv: 1, d: 'Gom thức ăn một chỗ, thức ăn thừa ít bẩn nước hơn 40%.' },
    anubias: { n: 'Ráy nana', cost: 36, film: 9, hide: 0.04, no3: 4, r: 2.8, plant: 1, lv: 2, d: 'Lá dày, chịu bóng.' },
    floater: { n: 'Bèo', cost: 10, film: 3, hide: 0.02, no3: 18, r: 3.5, plant: 1, top: 1, lv: 2, d: 'Nổi trên mặt, hút NO3 rất mạnh và che bớt nắng cho rêu hại.' },
    ludwigia: { n: 'Cắt cắm lá đỏ', cost: 38, film: 6, hide: 0.05, no3: 9, r: 3, plant: 1, lv: 2, d: 'Đỏ rượu, làm nổi mảng xanh.' },
    bucep: { n: 'Bucephalandra', cost: 70, film: 7, hide: 0.03, no3: 3, r: 2.5, plant: 1, lv: 3, d: 'Lá nhỏ ánh tím, lớn chậm mà đẹp.' }
  };

  /* Phông sau bể: màu trên, giữa, dưới. k: độ sáng của phông */
  G.BACKS = {
    sky: { n: 'Phim xanh ban mai', cost: 0, c: ['#c9e6ee', '#7db7c9', '#2a5f76'], k: 1 },
    white: { n: 'Phim trắng sữa', cost: 25, c: ['#f3f6f5', '#c6d3d5', '#7b9095'], k: 1.08 },
    black: { n: 'Giấy đen mờ', cost: 15, c: ['#26313a', '#111820', '#06090c'], k: 0.6 },
    deep: { n: 'Xanh biển sâu', cost: 20, c: ['#5fb4e6', '#1c5fa6', '#0a2350'], k: 0.9 },
    forest: { n: 'Xanh rừng', cost: 20, c: ['#d9efbd', '#6fa46a', '#1f4a36'], k: 0.92 },
    amber: { n: 'Hổ phách', cost: 40, c: ['#fff0c9', '#eeb062', '#8a4320'], k: 1 },
    rose: { n: 'Hoàng hôn hồng', cost: 60, c: ['#ffe6d6', '#ee9f9b', '#6a4a7e'], k: 1 }
  };
  G.TONES = [['Tự nhiên', '#fffaf0'], ['Ấm', '#ffe2b8'], ['Trắng xanh', '#e2f0ff']];

  /* Uy tín */
  G.LEVELS = [0, 40, 130, 340, 800, 1700, 3400, 6500, 12000];
  G.LEVEL_NAMES = ['Người mới', 'Biết chơi', 'Có tay nuôi', 'Dân chơi tép', 'Chủ trại nhỏ', 'Nhà lai tạo', 'Nghệ nhân', 'Bậc thầy', 'Huyền thoại tép cảnh'];

  G.BUYERS = ['Anh Khoa', 'Chị Vy', 'Tiệm Cá Cảnh Góc Phố', 'Quán cà phê Rêu', 'Bác Tư hồ cá', 'Bé Na', 'Shop Tép Nhà Lá', 'Anh Lộc thủy sinh', 'Cô giáo Hạnh', 'Hội tép cảnh Sài Gòn', 'Anh Dũng Đà Lạt', 'Chị Mai văn phòng'];

  /* Nhiệm vụ: need(S) trả về [đã đạt, cần đạt] */
  const st = (k, n) => S => [S.stats[k] || 0, n];
  G.QUESTS = [
    { id: 'feed1', t: 'Cho tép ăn lần đầu', h: 'Bấm Cho ăn, chọn món rồi chạm vào nền bể.', need: st('fed', 1), k: 20, r: 5 },
    { id: 'temp1', t: 'Đưa nhiệt độ nước về 22–24°C', h: 'Bấm Chăm sóc rồi kéo thanh Nhiệt độ.', need: S => [S.tanks[0].w.T >= 21.95 && S.tanks[0].w.T <= 24.05 && S.stats.tset > 0 ? 1 : 0, 1], k: 20, r: 5 },
    { id: 'wc1', t: 'Thay nước một lần', h: 'Bấm Chăm sóc rồi chọn Thay nước. Mỗi lần chỉ 10–30%.', need: st('wc', 1), k: 20, r: 5 },
    { id: 'birth1', t: 'Đón lứa tép con đầu tiên', h: 'Tép mẹ đang ôm trứng. Giữ nước ổn định là trứng sẽ nở.', need: st('births', 1), k: 30, r: 8 },
    { id: 'sell3', t: 'Bán 3 con tép', h: 'Bấm Tép, chạm một con rồi chọn Bán.', need: st('sold', 3), k: 40, r: 8 },
    { id: 'plant2', t: 'Đặt thêm 2 món cây hoặc trang trí', h: 'Có trong Cửa hàng, mục Cây và trang trí.', need: st('decor', 2), k: 40, r: 8 },
    { id: 'order1', t: 'Giao xong 1 đơn hàng', h: 'Đơn nằm trong Chợ, giá cao hơn bán lẻ.', need: st('orders', 1), k: 60, r: 12 },
    { id: 'pop20', t: 'Nuôi được 20 con trong trại', h: 'Tép đủ lớn sẽ tự sinh sản nếu nước tốt.', need: S => [G.countAll(S), 20], k: 60, r: 12 },
    { id: 'auto1', t: 'Lắp một thiết bị tự động', h: 'Máy cho ăn giúp bể sống khỏe khi bạn tắt máy.', need: S => [S.tanks.reduce((n, t) => n + Object.keys(t.auto).length, 0), 1], k: 80, r: 15 },
    { id: 'gradeS', t: 'Có một con hạng S', h: 'Giữ lại những con đẹp nhất để lai tiếp.', need: st('bestS', 1), k: 80, r: 15 },
    { id: 'size1', t: 'Nâng lên bể 40 lít', h: 'Bấm Bể rồi chọn Nâng kích thước.', need: S => [Math.max(...S.tanks.map(t => t.size)), 1], k: 100, r: 20 },
    { id: 'sell50', t: 'Bán 50 con tép', h: 'Hợp đồng với tiệm cá sẽ tự bán giúp bạn.', need: st('sold', 50), k: 150, r: 25 },
    { id: 'tank2', t: 'Mở bể thứ hai', h: 'Tách riêng từng giống để không lai lẫn.', need: S => [S.tanks.length, 2], k: 150, r: 25 },
    { id: 'col6', t: 'Sưu tầm 6 giống', h: 'Xem trong Tép, mục Bộ sưu tập.', need: S => [Object.keys(S.dex).length, 6], k: 250, r: 40 },
    { id: 'gradeSS', t: 'Lai ra một con hạng SS', h: 'Chọn bố mẹ hạng S và loại dần con xấu.', need: st('bestSS', 1), k: 300, r: 45 },
    { id: 'order10', t: 'Giao 10 đơn hàng', h: 'Đơn khó trả giá cao hơn hẳn.', need: st('orders', 10), k: 400, r: 60 },
    { id: 'tb1', t: 'Lai ra một con Taiwan Bee', h: 'Con của Sấm đều mang gen ẩn. Để chúng lớn và sinh sản với nhau.', need: S => [['kk', 'ruby', 'panda', 'wine', 'bolt', 'rbolt'].some(i => S.dex[i] && S.dex[i].b) ? 1 : 0, 1], k: 500, r: 70 },
    { id: 'gradeSSS', t: 'Lai ra một con hạng SSS', h: 'Cần nhiều thế hệ chọn lọc.', need: st('bestSSS', 1), k: 1200, r: 120 },
    { id: 'earn10m', t: 'Kiếm tổng cộng 10 triệu', h: 'Giống hiếm bán được giá hơn nhiều.', need: S => [Math.floor(S.stats.earned / 1000), 10], k: 1000, r: 120 },
    { id: 'pinto1', t: 'Có một con Pinto', h: 'Lai Taiwan Bee với tép cọp rồi cho con cháu giao phối.', need: S => [['bpin', 'rpin', 'bgal', 'rgal', 'bboa', 'rboa'].some(i => S.dex[i]) ? 1 : 0, 1], k: 3000, r: 200 },
    { id: 'col15', t: 'Sưu tầm 15 giống', h: 'Đừng quên tép màu và Sulawesi.', need: S => [Object.keys(S.dex).length, 15], k: 4000, r: 260 },
    { id: 'win1', t: 'Đoạt giải nhất hội thi tép', h: 'Hội thi mở mỗi mùa trong Chợ.', need: st('gold', 1), k: 5000, r: 300 },
    { id: 'boa1', t: 'Lai ra một con Boa', h: 'Cần đủ gen Taiwan, phủ trắng và sọc cọp ở thể lặn.', need: S => [['bboa', 'rboa'].some(i => S.dex[i] && S.dex[i].b) ? 1 : 0, 1], k: 15000, r: 600 },
    { id: 'col30', t: 'Sưu tầm 30 giống', h: 'Chỉ dành cho người kiên nhẫn.', need: S => [Object.keys(S.dex).length, 30], k: 40000, r: 1500 }
  ];
  G.DAILY = [15, 20, 30, 45, 60, 80, 150];

  if (typeof module !== 'undefined' && module.exports) module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
