'use strict';
// NAKSU-authored editable recipe starting points, not measured restaurant meals.
// Each pair is [USDA FDC ID, edible grams in the stated preparation]. No AI-generated nutrient totals.
const NAKSURecipes=(()=>{
 const rice=['168878',180], oil=['171411',10], fish=['174531',8], oyster=['174529',10], garlic=['169230',5], chili=['170106',4], basil=['172232',8], egg=['173423',50], sugar=['169655',6], soy=['172473',10], broth=['174536',250], noodle=['168914',180], pork=['167903',100], chicken=['171117',100], breast=['171478',100], shrimp=['171971',100], cucumber=['168409',50], lime=['168156',15];
 const kaprao=[rice,oil,fish,oyster,garlic,chili,basil], friedRice=[rice,oil,garlic,soy,['171287',50],['170000',20],['170005',8]], soup=[broth,garlic,fish,['170005',8],['169997',5]], padThai=[noodle,oil,['171287',50],['175258',15],['169957',50],['167763',12],sugar,fish], padSee=[noodle,oil,soy,oyster,garlic,['171287',50],['169976',70]], garlicRice=[rice,oil,garlic,soy,oyster,cucumber];
 return [
 ['kaprao-pork','ข้าวกะเพราหมูสับ','Basil minced pork with rice','rice',[pork,...kaprao],'กะเพราหมูสับ|ข้าวกระเพราหมูสับ|ผัดกะเพราหมูสับ','ใช้ basil ทั่วไปเทียบใบกะเพรา'],
 ['kaprao-chicken','ข้าวกะเพราไก่','Basil chicken with rice','rice',[chicken,...kaprao],'กะเพราไก่|ข้าวกระเพราไก่|ผัดกะเพราไก่','ใช้ basil ทั่วไปเทียบใบกะเพรา'],
 ['kaprao-beef','ข้าวกะเพราเนื้อ','Basil beef with rice','rice',[['174034',100],...kaprao],'กะเพราเนื้อ','ใช้ basil ทั่วไปเทียบใบกะเพรา'],
 ['kaprao-egg','ข้าวกะเพราหมูสับไข่ดาว','Basil pork rice with fried egg','rice',[pork,...kaprao,egg],'กะเพราหมูไข่ดาว|กะเพราหมูสับไข่ดาว','ไข่ดาวรวมไขมันจากการทอดแล้ว; ใช้ basil ทั่วไปเทียบใบกะเพรา'],
 ['garlic-pork','ข้าวหมูกระเทียม','Garlic pork with rice','rice',[['167841',100],...garlicRice],'หมูกระเทียม|ข้าวหมูทอดกระเทียม',''],
 ['garlic-chicken','ข้าวไก่กระเทียม','Garlic chicken with rice','rice',[breast,...garlicRice],'ไก่กระเทียม',''],
 ['fried-rice-pork','ข้าวผัดหมู','Pork fried rice','rice',[pork,...friedRice],'','ไข่ใช้น้ำหนักก่อนปรุง'],
 ['fried-rice-chicken','ข้าวผัดไก่','Chicken fried rice','rice',[chicken,...friedRice],'','ไข่ใช้น้ำหนักก่อนปรุง'],
 ['fried-rice-shrimp','ข้าวผัดกุ้ง','Shrimp fried rice','rice',[shrimp,...friedRice],'','ไข่ใช้น้ำหนักก่อนปรุง'],
 ['fried-rice-crab','ข้าวผัดปู','Crab fried rice','rice',[['174205',80],...friedRice],'','ใช้ปูบลูแครบอ้างอิง; ไข่ใช้น้ำหนักก่อนปรุง'],
 ['omelette-rice','ข้าวไข่เจียว','Omelette with rice','rice',[rice,['171287',100],['171411',15],fish],'ไข่เจียวราดข้าว','ไข่ใช้น้ำหนักก่อนปรุง; ปรับน้ำมันที่ติดอาหารจริง'],
 ['chicken-rice','ข้าวมันไก่ต้ม','Hainanese chicken rice','rice',[rice,['171051',100],['171411',8],['169231',8],garlic,soy,sugar,cucumber,['174536',100]],'ข้าวมันไก่','ข้าวสวย + น้ำมันเป็นสูตรตั้งต้น ไม่ใช่ค่าข้าวมันจากร้าน'],
 ['fried-chicken-rice','ข้าวมันไก่ทอด','Fried chicken rice','rice',[rice,['173624',100],['171411',8],soy,sugar,cucumber],'','น้ำมัน 8 กรัมใช้กับข้าว ไม่ใช่ส่วนไก่ทอด'],
 ['duck-rice','ข้าวหน้าเป็ด','Roast duck rice','rice',[rice,['172409',100],soy,sugar,cucumber],'ข้าวเป็ด',''],
 ['roast-pork-rice','ข้าวหมูแดง','Roast pork rice','rice',[rice,['167841',100],soy,sugar,['174536',30],cucumber],'','หมูย่างและซอสเป็นสูตรประมาณแทนหมูแดง'],
 ['grilled-chicken','ข้าวไก่ย่าง','Grilled chicken with rice','rice',[rice,['172388',120],fish,sugar,garlic],'','ไก่อบความร้อนแห้งเป็นตัวเทียบไก่ย่าง'],
 ['pad-see-ew-pork','ผัดซีอิ๊วหมู','Pork pad see ew','noodle',[pork,...padSee],'ผัดซีอิ๊ว','ใช้เส้นข้าวทั่วไปแทนเส้นใหญ่; ปรับตามชนิดเส้นจริง'],
 ['pad-see-ew-chicken','ผัดซีอิ๊วไก่','Chicken pad see ew','noodle',[chicken,...padSee],'','ใช้เส้นข้าวทั่วไปแทนเส้นใหญ่'],
 ['pad-thai-shrimp','ผัดไทยกุ้ง','Shrimp pad Thai','noodle',[shrimp,...padThai],'ผัดไทยกุ้งสด|ผัดไทย','เส้นข้าวทั่วไป; เนื้อมะขามไม่ใช่น้ำมะขามเจือจาง'],
 ['pad-thai-tofu','ผัดไทยเต้าหู้','Tofu pad Thai','noodle',[['172475',80],...padThai],'','เส้นข้าวทั่วไป; เนื้อมะขามไม่ใช่น้ำมะขามเจือจาง'],
 ['rad-na-pork','ราดหน้าหมู','Pork gravy noodles','noodle',[noodle,['167841',90],oil,soy,oyster,['169976',70],['174536',150],['169714',12]],'ราดหน้า','ใช้เส้นข้าวทั่วไปและแป้งข้าวเจ้าเป็นตัวเทียบแป้งข้น'],
 ['pork-noodle-soup','ก๋วยเตี๋ยวหมูน้ำ','Pork rice noodle soup','noodle',[noodle,pork,...soup,['169137',50]],'ก๋วยเตี๋ยวหมู|เส้นเล็กน้ำหมู',''],
 ['chicken-noodle-soup','ก๋วยเตี๋ยวไก่น้ำ','Chicken rice noodle soup','noodle',[noodle,breast,...soup,['169137',50]],'ก๋วยเตี๋ยวไก่',''],
 ['duck-egg-noodles','บะหมี่เป็ดน้ำ','Duck egg noodle soup','noodle',[['168919',160],['172409',80],...soup,['170391',60]],'บะหมี่เป็ด',''],
 ['pork-congee','โจ๊กหมู','Pork congee','soup',[['168878',130],pork,broth,['169231',6],['170005',8],fish],'โจ๊ก','ปรับน้ำหนักข้าวและน้ำซุปตามจริง'],
 ['shrimp-rice-soup','ข้าวต้มกุ้ง','Shrimp rice soup','soup',[['168878',130],shrimp,...soup],'',''],
 ['pork-rice-soup','ข้าวต้มหมู','Pork rice soup','soup',[['168878',130],pork,...soup],'',''],
 ['kaolao-pork','เกาเหลาหมู','Pork soup without noodles','soup',[pork,...soup,['169137',60],['170391',60]],'เกาเหลา',''],
 ['tom-yum-shrimp','ต้มยำกุ้งน้ำใส','Clear tom yum shrimp','soup',[shrimp,broth,['169252',80],lime,fish,chili,['169997',5]],'ต้มยำกุ้ง','ไม่รวมสมุนไพรที่ไม่ได้กิน; น้ำข้นต้องเพิ่มนม/กะทิตามจริง'],
 ['tom-kha-chicken','ต้มข่าไก่ (สูตรตั้งต้น)','Coconut chicken soup','soup',[breast,['170173',100],broth,['169252',60],lime,fish,chili],'ต้มข่าไก่','ไม่รวมสมุนไพรที่ไม่ได้กิน; ปรับกะทิและน้ำซุปจริง'],
 ['morning-glory','ผัดผักบุ้ง','Stir-fried water spinach','veg',[['169302',150],oil,garlic,oyster,soy,chili],'ผัดผักบุ้งไฟแดง','ผักบุ้งต้มเป็นตัวเทียบผักสุก; เพิ่มน้ำมันผัดตามจริง'],
 ['mixed-veg','ผัดผักรวม','Mixed stir-fried vegetables','veg',[['169976',60],['169339',40],['169967',50],['169141',40],oil,garlic,oyster],'ผัดผัก',''],
 ['pork-larb','ลาบหมู','Pork larb starting recipe','veg',[pork,['170499',20],lime,fish,chili,['169997',8],['169714',8]],'','แป้งข้าวเจ้าเป็นตัวเทียบข้าวคั่ว'],
 ['yam-woon-sen','ยำวุ้นเส้นหมูสับกุ้ง','Glass noodle salad with pork and shrimp','veg',[['174258',40],['167903',60],['171971',60],['170000',40],['170457',50],lime,fish,sugar,chili],'ยำวุ้นเส้น','วุ้นเส้นใช้น้ำหนักแห้งก่อนแช่'],
 ['tam-taeng','ตำแตง','Cucumber Thai salad','veg',[['168409',160],['169222',30],['170457',50],lime,fish,sugar,chili,['175258',12]],'ส้มตำแตง','ไม่ใช่ส้มตำมะละกอ; ถ้าใส่ปลาร้าหรือส่วนผสมอื่นให้กรอกตามสูตรจริง'],
 ['sticky-chicken','ข้าวเหนียวไก่ย่าง','Sticky rice with grilled chicken','rice',[['168883',65],['173625',120],garlic,fish,sugar],'ไก่ย่างข้าวเหนียว','ข้าวเหนียวใช้น้ำหนักดิบก่อนหุง; ไก่อบเป็นตัวเทียบไก่ย่าง'],
 ['mango-sticky-rice','ข้าวเหนียวมะม่วง','Mango sticky rice','snack',[['168883',50],['169910',100],['170173',50],['169655',20]],'','ข้าวเหนียวใช้น้ำหนักดิบก่อนหุง'],
 ['iced-thai-tea','ชาไทยนม','Thai milk tea','drink',[['173227',160],['171275',35],['172217',50],['169655',10]],'ชาเย็น|ชานมไทย|ชาไทย','ไม่รวมน้ำแข็ง; ปรับความหวานจริง'],
 ['iced-coffee','กาแฟเย็นนมข้น','Thai iced coffee with condensed milk','drink',[['171890',150],['171275',35],['172217',50],['169655',8]],'กาแฟเย็น','ไม่รวมน้ำแข็ง'],
 ['latte','ลาเต้','Latte','drink',[['171891',35],['172217',180]],'กาแฟลาเต้','สูตรไม่เติมน้ำตาล'],
 ['soy-drink','น้ำเต้าหู้หวาน','Sweet soy milk','drink',[['175215',250],['169655',15]],'น้ำเต้าหู้','ใช้นมถั่วเหลืองไม่หวานเสริมวิตามินเป็นตัวเทียบ'],
 ['oats-banana','โอ๊ตกล้วยนมถั่วเหลือง','Oats banana soy milk','snack',[['173904',50],['173944',100],['175215',200]],'ข้าวโอ๊ตกล้วย','ข้าวโอ๊ตใช้น้ำหนักแห้ง'],
 ['tuna-sandwich','แซนด์วิชทูน่า','Tuna sandwich','snack',[['172688',70],['173709',80],['171009',12],['169249',20]],'แซนวิชทูน่า',''],
 ['egg-sandwich','แซนด์วิชไข่','Egg sandwich','snack',[['172688',70],['173424',100],['171009',12],['169249',20]],'แซนวิชไข่',''],
 ['yogurt-fruit','โยเกิร์ตผลไม้','Yogurt and fruit','snack',[['170894',150],['173944',80],['169910',80]],'กรีกโยเกิร์ตผลไม้',''],
 ['instant-noodle-egg','บะหมี่กึ่งสำเร็จรูปใส่ไข่','Instant noodles with egg','noodle',[['171177',60],['173424',50],['170391',50]],'มาม่าใส่ไข่','น้ำหนักบะหมี่แห้งรวมเครื่องปรุง; ใช้ฉลากจริงหากมี']
 ];
})();
const NAKSUReferences = [
 // Nutrition signage examples published by Thailand Department of Health, 2567 (2024).
 // Values are for the serving in the source, NOT a generic restaurant dish or per 100 g.
 ['doh-kaprao-chicken','ข้าวกะเพราไก่ (ตัวอย่างกรมอนามัย)','Basil chicken rice (DOH example)','1 จาน / plate',[254,13.4,40.6,4.3]],
 ['doh-larb-catfish','ลาบปลาดุก (ตัวอย่างกรมอนามัย)','Catfish larb (DOH example)','1 จาน / plate',[151,11.2,3.8,9.7]],
 ['doh-kaolao-pork','เกาเหลาหมูตุ๋น (ตัวอย่างกรมอนามัย)','Stewed pork soup (DOH example)','1 ชาม / bowl',[174,18.1,10.7,6.4]],
 ['doh-kaolao-beef','เกาเหลาเนื้อตุ๋น (ตัวอย่างกรมอนามัย)','Stewed beef soup (DOH example)','1 ชาม / bowl',[183.5,17.5,10.3,7.6]],
 ['doh-yentafo','เกาเหลาเย็นตาโฟ (ตัวอย่างกรมอนามัย)','Yentafo soup (DOH example)','1 ชาม / bowl',[227,18,14.9,10.8]],
 ['doh-noodle','เส้นเล็กน้ำ (ตัวอย่างกรมอนามัย)','Rice noodle soup (DOH example)','1 ชาม / bowl',[318,17.5,37.4,10.9]],
 ['doh-radna','ราดหน้าหมูนิ่ม (ตัวอย่างกรมอนามัย)','Pork gravy noodles (DOH example)','1 จาน / plate',[508,28.6,64.9,9.9]],
 ['doh-pork-blood','ต้มเลือดหมู (ตัวอย่างกรมอนามัย)','Pork blood soup (DOH example)','1 ชาม / bowl',[275,32.2,6.2,9.5]],
 ['doh-sticky-banana','ข้าวเหนียวปิ้งไส้กล้วย (ตัวอย่างกรมอนามัย)','Grilled sticky rice banana (DOH example)','1 ชิ้น / piece',[170,1.4,36.1,2.2]],
 ['doh-sticky-taro','ข้าวเหนียวปิ้งไส้เผือก (ตัวอย่างกรมอนามัย)','Grilled sticky rice taro (DOH example)','1 ชิ้น / piece',[177,1.6,37.1,2.7]],
 ['doh-babin','บ้าบิ่น (ตัวอย่างกรมอนามัย)','Coconut pancake (DOH example)','1 ชิ้น / piece',[65,.4,15,.6]]
];
